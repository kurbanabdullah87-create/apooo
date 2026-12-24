import { Bar, BarChart, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatTL } from "@/lib/finance";

export function WeeklyChart({ data }: { data: { name: string; key: string; today: boolean; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: -24 }}><XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false}/><YAxis allowDecimals={false} stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false}/><Tooltip cursor={{ fill: "var(--secondary)" }} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} formatter={(value: number) => [`${value} iş tamamlandı`, ""]}/><Bar dataKey="count" radius={[6, 6, 0, 0]}>{data.map((row) => <Cell key={row.key} fill={row.today ? "var(--primary)" : "var(--muted-foreground)"} opacity={row.today ? 1 : 0.38}/>)}</Bar></BarChart></ResponsiveContainer>
  );
}

export function FinanceChart({ data }: { data: ({ name: string } & Record<string, string | number>)[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis width={48} stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value: number) => value >= 1000 ? `${Math.round(value / 1000)} bin` : String(value)} />
                <Tooltip
                  cursor={{ fill: "var(--secondary)" }}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }}
                  formatter={(v: number) => formatTL(v)}
                />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="Alacak" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Tahsilat" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Gider" fill="var(--chart-4)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Yevmiye" fill="var(--chart-3)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Avans" fill="var(--chart-5)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Yevmiye ödemesi" fill="var(--muted-foreground)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Net nakit" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
  );
}

export function ExpenseChart({ data, colors }: { data: { name: string; value: number }[]; colors: string[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data} dataKey="value" innerRadius={38} outerRadius={64} paddingAngle={2} stroke="none">
                    {data.map((_, i) => (
                      <Cell key={i} fill={colors[i % colors.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} formatter={(v: number) => formatTL(v)} />
                </PieChart>
              </ResponsiveContainer>
  );
}
