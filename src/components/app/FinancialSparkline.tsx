import { useId } from "react";
import { useInViewMotion } from "@/lib/motion";
export function FinancialSparkline({values}:{values:number[]}) {
  const id=useId().replace(/:/g,""), {ref,animate}=useInViewMotion(values.length);
  const finite=values.filter(Number.isFinite);
  const low=Math.min(...finite), high=Math.max(...finite), range=high-low||1;
  const points=finite.map((v,i)=>[4+i*112/Math.max(1,finite.length-1),34-(v-low)*28/range]);
  const line=points.map(([x,y],i)=>`${i?"L":"M"}${x} ${y}`).join(" ");
  return <div ref={ref} className={animate?"sparkline-enter":""} aria-hidden>
    {points.length>1&&<svg viewBox="0 0 120 40" className="h-10 w-28 text-primary">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="currentColor" stopOpacity=".25"/><stop offset="1" stopColor="currentColor" stopOpacity="0"/></linearGradient></defs>
      <path d={line+" L116 38 L4 38 Z"} fill={`url(#${id})`}/><path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>}
  </div>;
}
