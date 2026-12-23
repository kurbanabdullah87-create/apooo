import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(process.cwd(), "src");
const intentionalNavigation = new Set([
  "components/app/DeviceLock.tsx",
  "routes/_authenticated/route.tsx",
  "routes/auth.tsx",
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
  it("uses the router for application links", () => {
    const hardNavigation = /<a\s+href=["']\/(?!\/)|location\.assign\(\s*["']\/(?!\/)/g;
    const violations = sourceFiles(sourceRoot).flatMap((path) => {
      const content = readFileSync(path, "utf8");
      return [...content.matchAll(hardNavigation)].map((match) => {
        const line = content.slice(0, match.index).split("\n").length;
        return `${relative(sourceRoot, path)}:${line}`;
      });
    });
    expect(violations).toEqual([]);
  });
});
