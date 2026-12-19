import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: process.env.CAPACITOR_APP_ID || 'com.nutrimm.app',
  appName: 'NutriM&M',
  webDir: 'out',
  server: {
    androidScheme: 'https',
  },
};

export default config;
