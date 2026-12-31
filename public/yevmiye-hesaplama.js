export function calculateWage({ daily, days, extra, advance, paid }) {
  const values = [daily, days, extra, advance, paid];
  if (values.some((value) => !Number.isFinite(value) || value < 0) || days > 366) return null;
  const cents = (value) => Math.round(value * 100);
  const gross = Math.round(cents(daily) * days) + cents(extra);
  return { gross: gross / 100, remaining: (gross - cents(advance) - cents(paid)) / 100 };
}

if (typeof document !== "undefined") {
  const form = document.getElementById("wage-calculator");
  const output = document.getElementById("wage-result");
  const button = document.getElementById("wage-calculate");
  const money = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
  if (form instanceof HTMLFormElement && output && button) {
    const calculate = () => {
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const result = calculateWage(Object.fromEntries(
        ["daily", "days", "extra", "advance", "paid"].map((name) => [name, Number(data.get(name))]),
      ));
      output.textContent = result
        ? `Hak ediş: ${money.format(result.gross)} · ${result.remaining < 0 ? "Fazla ödeme" : "Kalan"}: ${money.format(Math.abs(result.remaining))}`
        : "Girilen değerleri kontrol edin.";
    };
    button.addEventListener("click", calculate);
    form.addEventListener("submit", (event) => { event.preventDefault(); calculate(); });
  }
}
