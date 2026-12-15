import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'io.molpocket.pymol',
  appName: 'MolPocket',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  },
  android: {
    backgroundColor: '#0b101b'
  },
  ios: {
    backgroundColor: '#0b101b',
    contentInset: 'automatic'
  }
};

export default config;
