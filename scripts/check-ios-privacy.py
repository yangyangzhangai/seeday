# DOC-DEPS: docs/COMPLIANCE_AND_REVIEW_PLAN.md -> ios/App/App/PrivacyInfo.xcprivacy
"""Check the Seeday app manifest and optionally compare an Xcode archive."""
import argparse
from pathlib import Path
import plistlib
import re

IOS = Path(__file__).resolve().parents[1] / 'ios' / 'App'
MANIFEST = IOS / 'App' / 'PrivacyInfo.xcprivacy'
TYPE = 'NSPrivacyCollectedDataType'
PURPOSE = TYPE + 'Purpose'
USES = {'F': 'AppFunctionality', 'P': 'ProductPersonalization', 'A': 'Analytics'}
EXPECTED = {
    'Name': 'FP', 'EmailAddress': 'FA', 'UserID': 'FPA', 'CoarseLocation': 'FP',
    'Health': 'FP', 'Fitness': 'FP', 'PhotosorVideos': 'F', 'OtherUserContent': 'FP',
    'CustomerSupport': 'F', 'PurchaseHistory': 'FA', 'ProductInteraction': 'FA',
    'OtherUsageData': 'A', 'OtherDiagnosticData': 'FA', 'OtherDataTypes': 'FP',
}


def require(condition, issue):
    if not condition:
        raise SystemExit(issue)


def check_data(entries):
    seen = set()
    for item in entries:
        name = item[TYPE].removeprefix(TYPE)
        require(item[TYPE] == TYPE + name and name in EXPECTED, f'Unexpected type: {name}')
        require(name not in seen, f'Duplicate: {name}')
        seen.add(name)
        require(item[TYPE + 'Linked'] is True, f'Review account linkage: {name}')
        require(item[TYPE + 'Tracking'] is False, f'Review tracking: {name}')
        purposes = item[TYPE + 'Purposes']
        expected = [PURPOSE + USES[key] for key in EXPECTED[name]]
        require(sorted(purposes) == sorted(expected), f'Review purposes: {name}')
    require(seen == EXPECTED.keys(), f'Missing types: {EXPECTED.keys() - seen}')


def check_project():
    project = (IOS / 'App.xcodeproj/project.pbxproj').read_text(encoding='utf-8')
    resources = re.findall(r'isa = PBXResourcesBuildPhase;.*?files = \((.*?)\);', project, re.S)
    require(any('PrivacyInfo.xcprivacy in Resources' in phase for phase in resources),
            'Manifest missing from Resources phase')
    manifest = plistlib.loads(MANIFEST.read_bytes())
    require(manifest['NSPrivacyTracking'] is False and manifest['NSPrivacyTrackingDomains'] == [],
            'Review tracking and tracking domains')
    require(manifest['NSPrivacyAccessedAPITypes'] == [{
        'NSPrivacyAccessedAPIType': 'NSPrivacyAccessedAPICategoryUserDefaults',
        'NSPrivacyAccessedAPITypeReasons': ['CA92.1'],
    }], 'Review required reason APIs')
    check_data(manifest[TYPE + 's'])
    return manifest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', nargs='?', type=Path, help='Optional .xcarchive')
    args = parser.parse_args()
    source = check_project()
    print(f'Checked app manifest, {len(EXPECTED)} types, purposes and Xcode Resources')
    if args.archive:
        copies = list(args.archive.glob('Products/Applications/*.app/PrivacyInfo.xcprivacy'))
        require(len(copies) == 1, 'Expected exactly one app manifest in archive')
        require(plistlib.loads(copies[0].read_bytes()) == source, 'Archive differs from source')
        print('Archived app manifest matches source')
