import { describe, expect, it } from "vitest";
import { ACCENT_HUES, contrast, oklchLuminance } from "./design-colors";
describe("vurgu kontrastı",()=>{
  it.each(ACCENT_HUES)("ton %i açık ve koyu yüzeylerde AA",h=>{
    const darkAccent=oklchLuminance(.76,.12,h), darkInk=oklchLuminance(.14,.02,h);
    const lightAccent=oklchLuminance(.45,.10,h);
    expect(contrast(darkAccent,darkInk)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkAccent,oklchLuminance(.22,.02,260))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(lightAccent,1)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(lightAccent,oklchLuminance(.94,.01,260))).toBeGreaterThanOrEqual(4.5);
  });
});
