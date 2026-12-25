import { useCustomers, useExpenses, useTransactions } from "@/lib/data";
import { useRecords } from "@/lib/work";
import { formatTL } from "@/lib/finance";

export function CustomerProfitSummary({month}:{month:string}) {
  const customers=useCustomers(), jobs=useRecords("job"), tx=useTransactions(), expenses=useExpenses();
  if([customers,jobs,tx,expenses].some(q=>q.isLoading))return <p>Мüşteri kârlılığı yükleniyor.</p>;
  if([customers,jobs,tx,expenses].some(q=>q.isError))return <p role="alert">Müşteri kârlılığı hesaplanamadı.</p>;
  const rows=(customers.data||[]).map(c=>{
    const linked=(jobs.data||[]).filter(j=>j.payload.customer_id===c.id);
    const ids=new Set(linked.map(j=>j.id));
    const income=(tx.data||[]).filter(r=>r.customer_id===c.id&&r.kind==="payment"&&r.occurred_on.startsWith(month)).reduce((n,r)=>n+r.amount,0);
    const material=linked.filter(j=>String(j.payload.date||j.created_at).startsWith(month)).reduce((n,j)=>n+Number(j.payload.material_cost||0),0);
    const cost=(expenses.data||[]).filter(r=>r.job_record_id&&ids.has(r.job_record_id)&&r.occurred_on.startsWith(month)).reduce((n,r)=>n+r.amount,0);
    return {id:c.id,name:c.name,income,cost:cost+material,net:income-cost-material};
  }).filter(r=>r.income||r.cost).sort((a,b)=>b.net-a.net);
  return <details className="rounded-2xl border bg-card p-4"><summary className="cursor-pointer font-semibold">Müşteri bazlı kârlılık</summary>
    <p className="my-2 text-xs text-muted-foreground">Seçili ayın tahsilatı, işe bağlı giderleri ve malzeme maliyetleri. Bağlanmamış giderler dahil değildir.</p>
    {rows.map(r=><div key={r.id} className="flex flex-wrap justify-between gap-2 border-t py-2 text-sm"><strong>{r.name}</strong><span>{formatTL(r.income)} − {formatTL(r.cost)} = {formatTL(r.net)}</span></div>)}
    {!rows.length&&<p className="text-sm">Bu ay bağlı kayıt yok.</p>}
  </details>;
}
