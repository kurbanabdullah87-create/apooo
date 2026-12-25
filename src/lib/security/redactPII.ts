const patterns: Array<[RegExp, string]> = [
  [/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, "[TOKEN]"],
  [new RegExp("\\bTR\\d{2}(?:[ -]?\\d){22}\\b", "gi"), "[ACCOUNT]"],
  [/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[EMAIL]"],
  [/(^|[^\d])(?:\d[ -]?){12,18}\d(?!\d)/g, "$1[NUMBER]"],
  [/(^|[^\d])\+?\d(?:[ ()-]?\d){8,14}(?!\d)/g, "$1[PHONE]"],
  [/\b(password|passcode|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|authorization|cvv|cvc|pin)\s*[:=]\s*[^\s,;]+/gi, "$1=[REDACTED]"],
];

export function redactPII(value: string) {
  return patterns.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), value).slice(0, 8000);
}
