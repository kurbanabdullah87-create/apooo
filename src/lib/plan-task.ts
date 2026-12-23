export type TaskStatus = "Bekliyor" | "Devam" | "Bitti";
export const TASK_STATUSES: TaskStatus[] = ["Bekliyor","Devam","Bitti"];
export function betweenPositions(before?:number, after?:number) {
  if (before == null && after == null) return 1024;
  if (before == null) return after! - 1024;
  if (after == null) return before + 1024;
  return (before + after) / 2;
}
export function needsRebalance(positions:number[]) {
  return positions.some((p,i)=>!Number.isFinite(p) || (i>0 && p-positions[i-1]!<1e-7));
}
export function isOverdue(due:string, status:string, today:string) {
  return status!=="Bitti" && /^\d{4}-\d{2}-\d{2}$/.test(due) && due<today;
}
export const rebalancePositions = (count:number) => Array.from({length:count},(_,i)=>(i+1)*1024);
