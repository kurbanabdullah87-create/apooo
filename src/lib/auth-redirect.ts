import { Capacitor } from "@capacitor/core";

const NATIVE_AUTH_SCHEME = "com.sahav2.app";
type AuthRoute = "/auth/callback" | "/auth/reset-password";

export function authRedirectTo(path: AuthRoute) {
  if (!Capacitor.isNativePlatform()) return new URL(path, window.location.origin).toString();
  if (path === "/auth/callback") return `${NATIVE_AUTH_SCHEME}://auth-callback`;
  const nativePath = path.replace(/^\/auth/, "");
  return `${NATIVE_AUTH_SCHEME}://auth${nativePath}`;
}
