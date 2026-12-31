import { SUPPORT_WHATSAPP } from "@/config/app";

export function SupportWhatsApp() {
  if (!SUPPORT_WHATSAPP) return null;
  return <a className="inline-flex min-h-10 items-center rounded-lg border px-3 py-2 text-sm" href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer">WhatsApp destek</a>;
}
