import ExamSeries from "../[slug]/page";
export const dynamic = "force-dynamic";
export const metadata = { title: "SNAP mock tests" };
export default function SnapSeriesPage({searchParams}:{searchParams:Promise<{type?:string;q?:string}>}) {
  return ExamSeries({params:Promise.resolve({slug:"snap"}),searchParams});
}
