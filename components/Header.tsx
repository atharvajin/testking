import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function Header() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-ink/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gold text-base font-black text-ink">
            T
          </span>
          <span className="text-lg font-semibold tracking-tight">TestKing</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm text-mist md:flex">
          <Link href="/exams" className="transition hover:text-white">
            Exams
          </Link>
          <Link href="/exams/snap" className="transition hover:text-white">
            SNAP Mocks
          </Link>
          {user && (
            <Link href="/dashboard" className="transition hover:text-white">
              Dashboard
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-3 text-sm">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="rounded-lg border border-line px-3 py-1.5 transition hover:border-gold/60"
              >
                My tests
              </Link>
              <form action="/auth/signout" method="post">
                <button className="text-mist transition hover:text-white">Sign out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-mist transition hover:text-white">
                Log in
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-gold px-3 py-1.5 font-medium text-ink transition hover:bg-goldsoft"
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
