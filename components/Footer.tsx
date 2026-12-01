import Link from "next/link";

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-gold text-sm font-black text-ink">
              T
            </span>
            <span className="font-semibold">TestKing</span>
          </div>
          <p className="mt-2 max-w-xs text-sm text-mist">
            Free SNAP 2026 mock tests with the real exam interface.
          </p>
        </div>
        <nav className="flex flex-wrap gap-5 text-sm text-mist">
          <Link href="/exams" className="hover:text-white">
            Exams
          </Link>
          <Link href="/exams/snap" className="hover:text-white">
            SNAP Mocks
          </Link>
          <Link href="/login" className="hover:text-white">
            Log in
          </Link>
          <Link href="/register" className="hover:text-white">
            Sign up
          </Link>
        </nav>
      </div>
      <div className="border-t border-line px-4 py-5 text-center text-xs text-mist">
        © {new Date().getFullYear()} TestKing. Not affiliated with Symbiosis International
        University. Mock scores do not affect admission.
      </div>
    </footer>
  );
}
