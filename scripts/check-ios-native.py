# DOC-DEPS: docs/SEEDAY_A_CODE_AUDIT.md -> docs/SEEDAY_DEV_SPEC.md
"""Check device Mach-O files for the specific Capacitor selectors under review."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZipFile

MAGIC = {bytes.fromhex(s) for s in (
    "cffaedfe", "feedfacf", "cefaedfe", "feedface",
    "cafebabe", "bebafeca", "cafebabf", "bfbafeca",
)}
MARKERS = (
    b"_elementDidFocus:userIsInteracting:blurPreviousNode:activityStateChanges:userObject:",
    b"handleTapAction:",
    b"_swizzleKeyboardMethods",
)


def candidates(path):
    if path.is_dir():
        for item in path.rglob("*"):
            if item.is_file() and not item.is_symlink():
                yield item.relative_to(path).as_posix(), item.open("rb")
    elif path.suffix.lower() in {".zip", ".ipa"}:
        with ZipFile(path) as package:
            for name in package.namelist():
                if not name.endswith("/"):
                    yield name, package.open(name)
    else:
        yield path.name, path.open("rb")


def inspect(path):
    count = hits = 0
    for name, stream in candidates(path):
        with stream:
            if "simulator/" in name or ".dSYM/" in name or name.startswith("SwiftSupport/"):
                continue
            if path.suffix == ".xcarchive" and not name.startswith("Products/Applications/"):
                continue
            if stream.read(4) not in MAGIC:
                continue
            data = stream.read()
        count += 1
        flags = [marker.decode() for marker in MARKERS if marker in data]
        hits += bool(flags)
        print(name, ", ".join(flags) or "no listed markers")
    print(f"{count} Mach-O files checked, {hits} flagged for review")
    return 2 if not count else int(bool(hits))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path, help="XCFramework ZIP, .xcarchive, .app, .ipa or Mach-O")
    parser.add_argument("--sha256", help="Expected digest from the pinned Swift package")
    args = parser.parse_args()
    if args.sha256 and hashlib.sha256(args.path.read_bytes()).hexdigest() != args.sha256.lower():
        parser.error("Checksum mismatch")
    raise SystemExit(inspect(args.path))
