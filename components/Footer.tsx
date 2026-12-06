import Link from "next/link";

export default function Footer() {
  return (
    <footer className="site-foot">
      <div className="wrap">
        <p>
          ILoveMocks is an independent exam practice platform and is not affiliated
          with any exam authority, college or government body. Exam names identify
          the tests our practice papers prepare you for.
        </p>
        <p>
          Free practice. Your results are for preparation and do not affect
          admission or recruitment. Confirm dates and rules with the official exam authority.
        </p>
        <nav className="footer-links" aria-label="Footer">
          <Link href="/exams">Mocks</Link>
          <Link href="/dashboard">Dashboard</Link>
          <Link href="/exams">All exams</Link>
          <Link href="/incorrect-questions">Incorrect Questions</Link>
          <Link href="/analytics-preferences">Analytics preferences</Link>
        </nav>
      </div>
    </footer>
  );
}
