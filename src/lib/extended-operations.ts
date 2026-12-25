export type MonthlyFlow = { month: string; income: number; expense: number };

export function sixMonthForecast(rows: MonthlyFlow[]) {
  if (!rows.length) return null;
  const selected = rows.slice(-6);
  const income = selected.reduce((n,r) => n+r.income,0) / selected.length;
  const expense = selected.reduce((n,r) => n+r.expense,0) / selected.length;
  return { income, expense, net: income-expense, months: selected.length };
}

export function taxReserve(collectedVat: number, deductibleVat: number, taxableProfit: number, rate: number) {
  if ([collectedVat,deductibleVat,taxableProfit,rate].some(n => !Number.isFinite(n) || n<0) || rate>100) return null;
  const vat = Math.max(0,collectedVat-deductibleVat);
  const income = Math.round(taxableProfit*rate)/100;
  return { vat, income, total: Math.round((vat+income)*100)/100 };
}

export function unusualExpense(amount: number, previous: number[]) {
  const valid = previous.filter(n => Number.isFinite(n) && n>0).sort((a,b)=>a-b);
  if (valid.length<5 || amount<=0) return false;
  const median = valid.length%2 ? valid[(valid.length-1)/2]! : (valid[valid.length/2-1]!+valid[valid.length/2]!)/2;
  return amount > median*2 && amount-median > 100;
}

export function suggestedJobPrice(rows: { price: number; cost: number }[], cost: number) {
  const valid=rows.filter(r=>r.price>0 && r.cost>0 && Number.isFinite(r.price/r.cost));
  if (valid.length<3 || cost<=0) return null;
  const ratios=valid.map(r=>r.price/r.cost).sort((a,b)=>a-b);
  const ratio=ratios.length%2 ? ratios[(ratios.length-1)/2]! : (ratios[ratios.length/2-1]!+ratios[ratios.length/2]!)/2;
  return Math.round(cost*ratio*100)/100;
}

export function scheduleOverlaps(a: {start:number;end:number}, b:{start:number;end:number}) {
  return a.start<b.end && b.start<a.end;
}

export function currencyTotals(rows: {currency:string;amount:number;direction:string}[]) {
  const totals: Record<string,number> = {};
  for (const r of rows) {
    if (!r.currency || !Number.isFinite(r.amount)) continue;
    totals[r.currency]=(totals[r.currency]||0)+(r.direction==="asset"?r.amount:-r.amount);
  }
  return totals;
}

export function fillMessage(template:string, values:Record<string,string>) {
  return template.replace(/\{(\w+)\}/g,(match,key:string)=>values[key]??match);
}
