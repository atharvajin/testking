import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-[1fr_auto]">
        <div>
          <div className="flex items-baseline gap-3">
            <span className="font-serif text-xl leading-none">TestKing</span>
            <span className="text-[10px] uppercase tracking-[0.18em] text-mist">SNAP 2026</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-mist">
            Free full-length SNAP mock tests on a faithful exam interface. Solved, scored and
            explained.
          </p>
        </div>
        <nav className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm text-mist sm:justify-items-end">
          <Link href="/exams" className="hover:text-gold">
            Exams
          </Link>
          <Link href="/exams/snap" className="hover:text-gold">
            SNAP Mocks
          </Link>
          <Link href="/login" className="hover:text-gold">
            Log in
          </Link>
          <Link href="/register" className="hover:text-gold">
            Sign up
          </Link>
        </nav>
      </div>
      <div className="border-t border-line px-4 py-5 text-center text-[11px] uppercase tracking-[0.14em] text-mist">
        © {new Date().getFullYear()} TestKing · Not affiliated with Symbiosis International
        University · Scores do not affect admission
      </div>
    </footer>
  );
}
