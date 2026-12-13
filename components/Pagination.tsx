import Link from "next/link";
import { PAGE_SIZE, pageCount } from "@/lib/pagination";
export default function Pagination({page,total,path,label}:{page:number;total:number;path:string;label:string}) {
  const count=pageCount(total);
  if(count===1)return <p className="muted small">{total} {label}</p>;
  return <nav className="cta-row space-top" aria-label={`${label} pages`}>
    {page>1?<Link prefetch={false} className="btn btn-ghost btn-sm" href={`${path}?page=${page-1}`} rel="prev">Previous page</Link>:<span aria-disabled="true" className="muted">Previous page</span>}
    <span aria-current="page">Page {page} of {count} · {total} {label} · {PAGE_SIZE} per page</span>
    {page<count?<Link prefetch={false} className="btn btn-ghost btn-sm" href={`${path}?page=${page+1}`} rel="next">Next page</Link>:<span aria-disabled="true" className="muted">Next page</span>}
  </nav>;
}
