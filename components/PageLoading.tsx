import { Spinner } from "@/components/ui/spinner";
export default function PageLoading({label="Loading your page…"}:{label?:string}) {
  return <div className="wrap page page-loading" role="status" aria-live="polite" aria-busy="true"><Spinner/><span>{label}</span></div>;
}
