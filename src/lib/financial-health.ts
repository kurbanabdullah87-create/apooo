export interface HealthInputs {
  reserveDays: number;
  debtToIncomePercent: number;
  overduePercent: number;
  expenseStabilityPercent: number;
  savingsPercent: number;
}

export function financialHealthScore(input: HealthInputs) {
  const clamp = (value: number) => Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const components = {
    reserve: clamp((input.reserveDays / 30) * 100),
    debt: clamp(100 - input.debtToIncomePercent * 2),
    collection: clamp(100 - input.overduePercent),
    stability: clamp(input.expenseStabilityPercent),
    savings: clamp((input.savingsPercent / 20) * 100),
  };
  const score = Math.round(
    components.reserve * 0.25 +
      components.debt * 0.2 +
      components.collection * 0.25 +
      components.stability * 0.15 +
      components.savings * 0.15,
  );
  const advice = [
    ...(components.collection < 60 ? ["Vadesi geçen alacakları sırayla hatırlatın."] : []),
    ...(components.reserve < 50
      ? ["Nakit rezervini en az 15 günlük gider seviyesine çıkarın."]
      : []),
    ...(components.savings < 50 ? ["Bu hafta isteğe bağlı giderleri gözden geçirin."] : []),
    ...(components.stability < 55
      ? ["Değişken giderlerde bu ay için bir üst sınır belirleyin."]
      : []),
  ].slice(0, 3);
  return { score, components, advice };
}
