export const PAGE_SIZE=20;
export function pageNumber(value:unknown):number {
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>=1&&value<=100000?value:typeof value==='string'&&/^[1-9]\d{0,5}$/.test(value)&&Number(value)<=100000?Number(value):1;
}
export const pageCount=(total:number,size=PAGE_SIZE)=>Math.max(1,Math.ceil(total/size));
