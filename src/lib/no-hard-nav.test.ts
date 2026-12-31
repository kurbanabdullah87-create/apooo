import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(process.cwd(), "src");
const intentionalNavigation = new Set([
  "components/app/DeviceLock.tsx",
  "routes/_authenticated/route.tsx",
  "routes/auth.tsx",
  "lib/error-page.ts",
  "gemini-admin-entry.tsx", // Standalone admin entry navigates to the app document.
  "lib/public-site-content.ts", // Server-rendered public HTML uses normal links.
]);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    const name = relative(sourceRoot, path).split(sep).join("/");
    if (entry.isDirectory()) {
      if (name === "lib/security" || name === "integrations/supabase") return [];
      return sourceFiles(path);
    }
    if (!/\.tsx?$/.test(name) || /(?:\.gen\.ts|\.test\.tsx?|\.spec\.tsx?|database\.types\.ts|supabase\.ts)$/.test(name) || /auth|security|guard|password|DeviceLock/i.test(entry.name)) return [];
    return intentionalNavigation.has(name) ? [] : [path];
  });
}

describe("internal navigation", () => {
  it("does not use dynamic anchors for application navigation", () => {
    const dynamicAnchor = /<a\s[^>]*?\bhref\s*=\s*\{/g;
    const external = new Map<string, RegExp>([
      ["components/app/AppShell.tsx", /^`#/], // In-page sections.
      ["components/app/SettingsIndex.tsx", /^`#/], // In-page settings sections.
      ["components/app/MessageSheet.tsx", /^smsLink\(/],
      ["components/app/RouteButtons.tsx", /^(?:google|yandex)\}/],
      ["routes/_authenticated/giderler.tsx", /^url\}/],
      ["routes/_authenticated/ayarlar.tsx", /^href\}/], // Static in-page fragments.
    ]);
    const violations = sourceFiles(sourceRoot).flatMap((path) => {
      const content = readFileSync(path, "utf8");
      const name = relative(sourceRoot, path).split(sep).join("/");
      return [...content.matchAll(dynamicAnchor)].flatMap((match) => {
        const expression = content.slice(match.index + match[0].length);
        if (/^(?:\x60(?:https?:\/\/|mailto:|tel:|sms:)|["'](?:mailto|tel|sms):)/.test(expression) ||
            external.get(name)?.test(expression)) return [];
        return [`${name}:${content.slice(0, match.index).split("\n").length}`];
      });
    });
    expect(violations).toEqual([]);
  });
  it("uses the router for application links", () => {
    const hardNavigation = /<a\b[^>]*\bhref\s*=\s*(?:["']\/(?!\/)|\{\s*(?:["']\/(?!\/)|(?:item|n)\.to\b))|location\.(?:assign|replace)\(\s*["']\/(?!\/)|location\.href\s*=\s*["']\/(?!\/)|window\.open\(\s*["']\/(?!\/)/g;
    const violations = sourceFiles(sourceRoot).flatMap((path) => {
      const content = readFileSync(path, "utf8");
      return [...content.matchAll(hardNavigation)].filter((match) => {
        // These guides are separate server-rendered documents, not app routes.
        if (relative(sourceRoot, path).split(sep).join("/") !== "routes/index.tsx") return true;
        return !/^(?:yevmiye-programi|cari-takip|cirak-odeme-takibi|yevmiye-hesaplama)\//.test(content.slice(match.index + match[0].length));
      }).map((match) => {
        const line = content.slice(0, match.index).split("\n").length;
        return `${relative(sourceRoot, path)}:${line}`;
      });
    });
    expect(violations).toEqual([]);
  });
});
