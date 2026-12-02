import type { Language } from "@/lib/language";

export const LANGUAGE_LOCALES: Record<Language, string> = {
  tr: "tr-TR", en: "en-US", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT",
  ar: "ar-SA", ru: "ru-RU", nl: "nl-NL", pt: "pt-BR", zh: "zh-CN",
};

export function getAppLocale(language?: string): string {
  let selected = language;
  if (!selected && typeof localStorage !== "undefined") {
    try { selected = localStorage.getItem("saha-language") ?? undefined; } catch { /* Use Turkish until a preference is available. */ }
  }
  return LANGUAGE_LOCALES[selected as Language] ?? LANGUAGE_LOCALES.tr;
}
