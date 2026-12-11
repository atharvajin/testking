import Link from "next/link";

export default function NotFound() {
  return <section className="wrap legal-page">
    <p className="eyebrow">404 · Page not found</p>
    <h1>Let’s get you back to practice</h1>
    <p>This page may have moved, or the link may be incorrect.</p>
    <div className="studio-hero-actions"><Link className="btn btn-pen" href="/exams">Find a mock test</Link><Link className="btn btn-ghost" href="/">Go to Home</Link></div>
    <p>Looking for exam information? Browse our <Link href="/guides">preparation guides</Link> or <Link href="/contact">contact support</Link>.</p>
  </section>;
}
