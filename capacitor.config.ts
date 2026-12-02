import type { CapacitorConfig } from "@capacitor/cli";
import { APP_NAME } from "./src/config/app";

const useVercelServer = process.env.CAPACITOR_USE_VERCEL === "true";

const config: CapacitorConfig = {
  appId: "com.sahav2.app",
  appName: APP_NAME,
  webDir: ".native-dist",
  ...(useVercelServer ? { server: { url: "https://sahav2full.vercel.app" } } : {}),
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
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
