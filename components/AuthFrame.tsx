import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeftIcon, BookOpenIcon, ChartNoAxesCombinedIcon, NotebookPenIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export default function AuthFrame({ title, description, children, footer, recovery = false }: {
  title: string; description: string; children: ReactNode; footer: ReactNode; recovery?: boolean;
}) {
  return <div className="auth-flow">
    <aside className="auth-flow-intro" aria-label="Your practice account">
      <Link href="/exams" className="auth-back"><ArrowLeftIcon aria-hidden="true"/>Back to mocks</Link>
      <p className="auth-flow-heading">{recovery ? "Get back to your practice" : "Keep your practice together"}</p>
      <p>{recovery ? "Restore access to your account. Your saved answers and previous results stay with you." : "One account for your mocks, results and the concepts you want to revisit."}</p>
      <ul className="auth-benefits">
        <li><BookOpenIcon aria-hidden="true"/><div><strong>Continue your mocks</strong><span>Return to saved answers within the exam time.</span></div></li>
        <li><ChartNoAxesCombinedIcon aria-hidden="true"/><div><strong>Understand your results</strong><span>Review your accuracy, timing and explanations.</span></div></li>
        <li><NotebookPenIcon aria-hidden="true"/><div><strong>Practise your weak concepts</strong><span>Build fresh practice from your mistake notebook.</span></div></li>
      </ul>
    </aside>
    <Card size="auth" className="auth-flow-card" aria-labelledby="auth-title">
      <CardHeader>
        <CardTitle asHeading id="auth-title">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
      <CardFooter>{footer}</CardFooter>
    </Card>
  </div>;
}
