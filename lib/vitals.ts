import { analyticsPage } from "@/lib/site-analytics";
export type Vital={name:'LCP'|'INP'|'CLS'|'FCP'|'TTFB';value:number};
export function validVitals(value:unknown):value is {path:string;metrics:Vital[]} {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const body=value as {path:string;metrics:Vital[]};
  return Object.keys(body).every(k=>['path','metrics'].includes(k))&&typeof body.path==='string'&&body.path.length<=100&&analyticsPage(body.path)&&!/[?#]/.test(body.path)&&Array.isArray(body.metrics)&&body.metrics.length>0&&body.metrics.length<=5&&body.metrics.every(m=>m&&typeof m==='object'&&Object.keys(m).every(k=>['name','value'].includes(k))&&['LCP','INP','CLS','FCP','TTFB'].includes(m.name)&&typeof m.value==='number'&&Number.isFinite(m.value)&&m.value>=0&&m.value<=(m.name==='CLS'?10:600000));
}
