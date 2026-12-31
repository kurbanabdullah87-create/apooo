export const APP_NAME = "Yevmiyelerim";
export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "abdullahkurban670@gmail.com";
const supportWhatsApp = String(import.meta.env.VITE_SUPPORT_WHATSAPP || "905540246132").replace(/[\s()+-]/g, "");
export const SUPPORT_WHATSAPP = /^[1-9]\d{7,14}$/.test(supportWhatsApp) ? supportWhatsApp : "";
export const APP_VERSION = "1.0.14";
export const PRIVACY_NOTICE_VERSION = "2026-12-29-3";
export const TERMS_VERSION = "2026-12-29-3";
