import Link from "next/link";

export default function Footer() {
  return (
    <footer className="site-foot">
      <div className="wrap">
        <p>
          TestKing is an independent practice platform and is not affiliated
          with Symbiosis International (Deemed University). SNAP is used only to
          describe the exam these mocks prepare you for.
        </p>
        <p>
          Free practice. Your results are for preparation and do not affect
          admission.
        </p>
        <nav className="footer-links" aria-label="Footer">
          <Link href="/exams/snap">Mocks</Link>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/exams">All exams</Link>
          <Link href="/incorrect-questions">Incorrect Questions</Link>
        </nav>
      </div>
    </footer>
  );
}
