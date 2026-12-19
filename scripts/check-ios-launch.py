# DOC-DEPS: docs/SEEDAY_A_CODE_AUDIT.md -> ios/App/App/Info.plist -> ios/App/App/AppDelegate.swift
"""Verify Seeday's single-scene entry point in a local Xcode archive without launching it."""
import argparse
from pathlib import Path
import plistlib


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def check_storyboard(app):
    storyboard = app / 'Base.lproj/Main.storyboardc'
    info = plistlib.loads((storyboard / 'Info.plist').read_bytes())
    entry = info.get('UIStoryboardDesignatedEntryPointIdentifier')
    nib = info.get('UIViewControllerIdentifiersToNibNames', {}).get(entry)
    require(nib, 'Main storyboard has no initial view controller')
    root = (storyboard / f'{nib}.nib').read_bytes()
    require(b'SeedayBridgeViewController' in root, 'Main must start with the Seeday bridge')


def check_launch(app):
    info = plistlib.loads((app / 'Info.plist').read_bytes())
    require(info.get('CFBundleIdentifier') == 'com.seeday.app', 'Unexpected app identifier')
    manifest = info.get('UIApplicationSceneManifest', {})
    configs = manifest.get('UISceneConfigurations', {}).get('UIWindowSceneSessionRoleApplication', [])
    require(len(configs) == 1, 'Expected one application scene configuration (required for iOS 27)')
    require(manifest.get('UIApplicationSupportsMultipleScenes') is False, 'Expected single-window mode')
    require('UIMainStoryboardFile' not in info, 'Remove the legacy main storyboard entry')
    require(configs[0].get('UISceneStoryboardFile') == 'Main', 'Missing Main scene storyboard')
    require(configs[0].get('UISceneDelegateClassName') == 'App.SceneDelegate', 'Wrong scene delegate')
    binary = (app / info['CFBundleExecutable']).read_bytes()
    require(b'_TtC3App13SceneDelegate' in binary, 'Missing App.SceneDelegate in executable')
    check_storyboard(app)
    require((app / 'public/index.html').is_file(), 'Missing Capacitor entry page')
    print(f"Build {info['CFBundleVersion']} ({info['DTSDKName']}): scene and bridge files verified")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, help='Path to the .xcarchive')
    apps = list(parser.parse_args().archive.glob('Products/Applications/*.app'))
    require(len(apps) == 1, 'Expected one archived app')
    check_launch(apps[0])
