import { useState } from "react";
import { useExpenses, useTransactions } from "@/lib/data";
import { formatTL, todayISO } from "@/lib/finance";
import { sixMonthForecast, taxReserve, unusualExpense } from "@/lib/extended-operations";
import { useLanguage } from "@/lib/language";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function FinancialTools() {
  const { t }=useLanguage();
  const tx=useTransactions(), expenses=useExpenses();
  const [months]=useState(()=>Array.from({length:6},(_,i)=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-6+i);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");}));
  const [tax,setTax]=useState({collected:"",deductible:"",profit:"",rate:""});
  const [year,setYear]=useState(todayISO().slice(0,4));
  const flows=months.map(month=>({month,income:(tx.data||[]).filter(r=>r.kind==="payment"&&r.occurred_on.startsWith(month)).reduce((a,r)=>a+r.amount,0),
    expense:(expenses.data||[]).filter(r=>r.occurred_on.startsWith(month)).reduce((a,r)=>a+r.amount,0)}));
  const hasHistory=flows.some(r=>r.income||r.expense), forecast=hasHistory?sixMonthForecast(flows):null;
  const reserve=Object.values(tax).every(v=>v.trim()!=="")?taxReserve(Number(tax.collected),Number(tax.deductible),Number(tax.profit),Number(tax.rate)):null;
  const annual=Array.from({length:12},(_,i)=>{const month=year+"-"+String(i+1).padStart(2,"0");return {month,
    income:(tx.data||[]).filter(r=>r.kind==="payment"&&r.occurred_on.startsWith(month)).reduce((a,r)=>a+r.amount,0),
    expense:(expenses.data||[]).filter(r=>r.occurred_on.startsWith(month)).reduce((a,r)=>a+r.amount,0)};});
  const income=annual.reduce((a,r)=>a+r.income,0), expense=annual.reduce((a,r)=>a+r.expense,0);
  const current=todayISO().slice(0,7), monthly=annual.find(r=>r.month===current);
  const shareMonth=async()=>{
    const lines=[t("Dönem")+": "+year,...annual.filter(r=>r.income||r.expense).map(r=>r.month+" · "+formatTL(r.income)+" / "+formatTL(r.expense)),
      t("Gelir")+": "+formatTL(income),t("Gider")+": "+formatTL(expense),t("Net")+": "+formatTL(income-expense)];
    try {const {exportFeaturePdf}=await import("@/lib/feature-pdf");await exportFeaturePdf(t("Yıllık finans özeti"),lines,"yillik-ozet-"+year+".pdf",true);} catch {toast.error(t("PDF paylaşılamadı."));}
  };
  return <section className="space-y-3">
    <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">{t("Aylık gelir-gider tahmini")}</summary>
      {tx.isLoading||expenses.isLoading?<p>{t("Yükleniyor")}</p>:tx.isError||expenses.isError?<p role="alert">{t("Finans verileri yüklenemedi.")}</p>:forecast?
      <div className="mt-3 space-y-2"><p className="text-sm">{t("Son altı tamamlanmış ayın ortalaması. Kayıt olmayan aylar sıfır kabul edilir.")}</p>
        <p>{t("Gelir")} {formatTL(forecast.income)} · {t("Gider")} {formatTL(forecast.expense)}</p><strong>{t("Tahmini net")} {formatTL(forecast.net)}</strong></div>:<p>{t("Tahmin için geçmiş kayıt gerekli.")}</p>}
    </details>
    <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">{t("Vergi ve KDV rezervi hesaplayıcı")}</summary>
      <p className="my-2 text-xs text-muted-foreground">{t("Oranları ve matrahı kendiniz girin. Sonuç muhasebe beyanı değildir.")}</p>
      <div className="grid gap-2 sm:grid-cols-2">{([["collected","Hesaplanan KDV"],["deductible","İndirilecek KDV"],["profit","Vergiye tabi tutar"],["rate","Vergi oranı (%)"]] as const).map(([k,l])=>
        <label key={k} className="grid gap-1 text-sm">{t(l)}<Input type="number" min="0" max={k==="rate"?100:undefined} step="any" value={tax[k]} onChange={e=>setTax({...tax,[k]:e.target.value})}/></label>)}</div>
      {reserve&&<p className="mt-3 font-semibold">{t("Ayrılması önerilen tutar")} · {formatTL(reserve.total)} ({t("KDV")} {formatTL(reserve.vat)} + {t("Vergi")} {formatTL(reserve.income)})</p>}
    </details>
    <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">{t("Yıl özeti")}</summary>
      <div className="mt-3 flex flex-wrap gap-2"><Input aria-label={t("Yıl")} type="number" min="2000" max="2100" value={year} onChange={e=>setYear(e.target.value)} className="w-24"/>
      <Button variant="outline" disabled={tx.isError||expenses.isError||tx.isLoading||expenses.isLoading} onClick={()=>void shareMonth()}>{t("Yıllık özeti paylaş")}</Button></div>
      {tx.isError||expenses.isError?<p role="alert">{t("Veriler yüklenemedi.")}</p>:<><p className="my-3 font-semibold">{t("Gelir")} {formatTL(income)} · {t("Gider")} {formatTL(expense)} · {t("Net")} {formatTL(income-expense)}</p>
      <div className="space-y-1">{annual.map(r=><div key={r.month} className="flex justify-between text-sm"><span>{r.month}</span><span>{formatTL(r.income-r.expense)}</span></div>)}</div></>}
    </details>
    {monthly&&<p className="text-xs text-muted-foreground">{t("Bu ay kayıtlı net nakit")} · {formatTL(monthly.income-monthly.expense)}</p>}
  </section>;
}

export function ExpenseAnomalyWarning({ category, amount, open }: {category:string;amount:string;open:boolean}) {
  const {t}=useLanguage();
  const expenses=useExpenses(open);
  const value=Number(amount.replace(",","."));
  const prior=(expenses.data||[]).filter(r=>r.category===category).map(r=>r.amount);
  if(!open||!unusualExpense(value,prior)) return null;
  return <p role="status" className="rounded-xl border border-warning/50 p-3 text-sm">{t("Bu tutar aynı kategorideki önceki giderlerin belirgin üzerinde. Kaydetmeden önce kontrol edin.")}</p>;
}
