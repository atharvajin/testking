import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function Header() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-4">
        <Link href="/" className="flex items-baseline gap-3">
          <span className="font-serif text-[23px] leading-none tracking-tight">TestKing</span>
          <span className="hidden text-[10px] uppercase tracking-[0.18em] text-mist sm:block">
            SNAP 2026
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-[13px] text-mist md:flex">
          <Link href="/exams" className="transition hover:text-gold">
            Exams
          </Link>
          <Link href="/exams/snap" className="transition hover:text-gold">
            SNAP Mocks
          </Link>
          {user && (
            <Link href="/dashboard" className="transition hover:text-gold">
              Dashboard
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-4 text-[13px]">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="border border-line px-3 py-1.5 transition hover:border-gold/60"
              >
                My tests
              </Link>
              <form action="/auth/signout" method="post">
                <button className="text-mist transition hover:text-gold">Sign out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-mist transition hover:text-gold">
                Log in
              </Link>
              <Link
                href="/register"
                className="bg-gold px-3.5 py-1.5 font-medium text-ink transition hover:bg-goldsoft"
              >
                Sign up free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
