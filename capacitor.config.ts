import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.seeday.app',
  appName: 'Seeday',
  webDir: 'dist-ios',
  ios: {
    contentInset: 'never',
    scheme: 'com.seeday.app'
  }
};

export default config;
