const digitRuns = (value: string) => Array.from(
  value.matchAll(/(^|[^\d])((?:\d[ -]?){12,18}\d)(?!\d)/g),
  (match) => match[2] ?? "",
);

function passesLuhn(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

export function findSensitiveText(value: string) {
  const findings: string[] = [];
  if (digitRuns(value).some(passesLuhn)) findings.push("kredi kartı numarası");
  if (/\b(?:cvv|cvc|güvenlik kodu|security code)\b\s*[:=]?\s*\d{3,4}\b/i.test(value)) findings.push("kart güvenlik kodu");
  if (/\b(?:şifrem|parolam|password|passcode|otp|doğrulama kodum)\b\s*[:=]\s*\S+/i.test(value)) findings.push("şifre veya doğrulama kodu");
  return findings;
}
