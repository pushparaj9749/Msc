import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ankitwave.app',
  appName: 'AnkitWave 09D',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
    backgroundColor: '#0A0B0E',
  },
  server: { androidScheme: 'https' },
};

export default config;
