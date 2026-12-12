import Link from "next/link";
import { redirect } from "next/navigation";
import { adminAccess } from "@/lib/admin-access";
import { readNativeHeatmaps, reportSelection } from "@/lib/native-heatmap-server";
import AdminHeatmaps from "@/components/AdminHeatmaps";

export const dynamic = "force-dynamic";
export const metadata = { title: "Visitor heatmaps" };
export default async function Heatmaps() {
  const denied=await adminAccess();
  if(denied===401)redirect("/login?next=/admin/heatmaps");
  if(denied)redirect("/dashboard");
  const selection = reportSelection(new URLSearchParams());
  let data = null, error = "";
  try { data = await readNativeHeatmaps(selection); }
  catch { error = "Heatmaps are temporarily unavailable."; }
  return <div className="wrap page"><div className="page-head"><div><Link href="/admin">Admin dashboard</Link><h1>Visitor heatmaps</h1><p>Understand clicks, scroll reach and where practice pages lose attention.</p></div></div><AdminHeatmaps initialData={data} initialError={error} initialSelection={selection} initialCheckedAt={new Date().toISOString()}/></div>;
}
