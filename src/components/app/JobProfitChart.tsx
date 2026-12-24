import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatTL } from "@/lib/finance";
export function JobProfitChart({ revenue, cost, profit }: { revenue: number; cost: number; profit: number }) {
  return <ResponsiveContainer width="100%" height="100%"><BarChart data={[{name:"Tutar", Gelir:revenue, Maliyet:cost, Net:Math.max(0,profit)}]}><CartesianGrid strokeDasharray="3 3"/><XAxis dataKey="name"/><YAxis width={45} tickFormatter={(value:number)=>value>=1000?`${Math.round(value/1000)}b`:String(value)}/><Tooltip formatter={(value:number)=>formatTL(value)}/><Bar dataKey="Gelir" fill="#10b981" radius={[5,5,0,0]}/><Bar dataKey="Maliyet" fill="#f43f5e" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>;
}
