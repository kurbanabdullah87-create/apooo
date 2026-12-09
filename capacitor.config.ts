import type { CapacitorConfig } from "@capacitor/cli";
import { APP_NAME } from "./src/config/app";

const config: CapacitorConfig = {
  appId: "com.sahav2.app",
  appName: APP_NAME,
  webDir: ".native-dist",
  server: { androidScheme: "https" },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorHttp: { enabled: true },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#080d0d",
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: "#0c1d20",
      style: "LIGHT",
    },
    NativePurchases: {
      autoFinishTransactions: false,
    },
  },
};

export default config;
