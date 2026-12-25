import type { CapacitorConfig } from "@capacitor/cli";
const APP_NAME = "Yevmiyelerim";

const config: CapacitorConfig = {
  appId: "com.sahav2.app",
  appName: APP_NAME,
  webDir: ".native-dist",
  server: { androidScheme: "https" },
  android: {
    backgroundColor: "#070b14",
    allowMixedContent: false,
  },
  plugins: {
    CapacitorHttp: { enabled: true },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#070b14",
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: "#070b14",
      style: "LIGHT",
    },
  },
};

export default config;
