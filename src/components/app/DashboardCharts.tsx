import { Bar, BarChart, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatTL } from "@/lib/finance";

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 };

export function WeeklyChart({ rows }: { rows: { key: string; name: string; count: number; today: boolean }[] }) {
  return <div className="h-40 sm:h-48" role="img" aria-label="Son yedi günün tamamlanan iş grafiği"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{ top: 6, right: 0, bottom: 0, left: -24 }}><XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false}/><YAxis allowDecimals={false} stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false}/><Tooltip cursor={{ fill: "var(--secondary)" }} contentStyle={tooltipStyle} formatter={(value: number) => [`${value} iş tamamlandı`, ""]}/><Bar dataKey="count" radius={[6, 6, 0, 0]} isAnimationActive={false}>{rows.map(row => <Cell key={row.key} fill={row.today ? "var(--primary)" : "var(--muted-foreground)"} opacity={row.today ? 1 : 0.38}/>)}</Bar></BarChart></ResponsiveContainer></div>;
}

type FinanceRow = { name: string; Alacak: number; Tahsilat: number; Gider: number; Yevmiye: number; Avans: number; "Yevmiye ödemesi": number; "Net nakit": number };
export function FinanceChart({ rows }: { rows: FinanceRow[] }) {
  return <div className="h-48" role="img" aria-label="Son altı ayın finans karşılaştırması"><ResponsiveContainer width="100%" height="100%"><BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
    <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false}/><YAxis width={48} stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value: number) => Math.abs(value) >= 1000 ? `${Math.round(value / 1000)} bin` : String(value)}/><Tooltip cursor={{ fill: "var(--secondary)" }} contentStyle={tooltipStyle} formatter={(v: number) => formatTL(v)}/><Legend wrapperStyle={{ fontSize: 10 }}/>
    {([ ["Alacak", "var(--chart-2)"], ["Tahsilat", "var(--chart-1)"], ["Gider", "var(--chart-4)"], ["Yevmiye", "var(--chart-3)"], ["Avans", "var(--chart-5)"], ["Yevmiye ödemesi", "var(--muted-foreground)"], ["Net nakit", "var(--primary)"] ] as const).map(([key, fill]) => <Bar key={key} dataKey={key} fill={fill} radius={[4, 4, 0, 0]} isAnimationActive={false}/>)}
  </BarChart></ResponsiveContainer></div>;
}

export function ExpenseChart({ rows }: { rows: { name: string; value: number }[] }) {
  return <div className="flex flex-wrap items-center gap-4"><div className="size-36 shrink-0" role="img" aria-label="Gider dağılım grafiği"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={rows} dataKey="value" innerRadius={38} outerRadius={64} paddingAngle={2} stroke="none" isAnimationActive={false}>{rows.map((_, i) => <Cell key={i} fill={colors[i % colors.length]}/>)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={(v: number) => formatTL(v)}/></PieChart></ResponsiveContainer></div><ul className="min-w-0 flex-1 space-y-1.5 text-sm">{rows.map((row, i) => <li key={row.name} className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: colors[i % colors.length] }}/>{row.name}<span className="num ml-auto">{formatTL(row.value)}</span></li>)}</ul></div>;
}
