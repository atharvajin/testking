"use client";
import { Search } from "lucide-react";
import SearchTrigger from "@/components/SearchTrigger";
import BrandLogo from "@/components/BrandLogo";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { loginDestinationLabel, loginNavigationHref } from "@/lib/login-destination";

export default function SiteHeader({ name, isAdmin = false, loading = false, guest = false }: { name: string | null; isAdmin?: boolean; loading?: boolean; guest?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const stored = document.documentElement.dataset.theme;
    const sync = () => setDark(stored === "dark");
    sync();
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        document.querySelector<HTMLButtonElement>(".menu-btn")?.focus();
      }
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("testking:theme", next ? "dark" : "light");
    } catch {
      /* Theme still works without storage. */
    }
    setDark(next);
  };

  const links = [
    ["/exams", "Exams"],
    ["/guides", "Guides"],
    ["/planner", "Planner"],
    ["/dashboard", "Dashboard"],
    ["/notebook", "Notebook"],
    ["/calendar", "Calendar"],
  ];
  const needsSignIn = !loading && (!name || guest);
  const handleNavigation = (href: string) => {
    setOpen(false);
    if (pathname === "/login" && needsSignIn && loginDestinationLabel(href)) {
      document.getElementById("auth-title")?.scrollIntoView({ block: "start" });
    }
  };

  return (
    <header className={`site-head ${scrolled ? "site-head--scrolled" : ""}`} id="site-header">
      <div className="wrap">
        <div className="head-inner">
          <Link className="brand" href="/" aria-label="ILoveMocks home">
            <BrandLogo priority/>
          </Link>

          <nav className={"nav" + (open ? " nav--open" : "")} id="site-navigation" aria-label="Main">
            {links.map(([href, label]) => (
              <Link
                key={href}
                href={loginNavigationHref(pathname, href, needsSignIn)}
                onClick={() => handleNavigation(href)}
                className={pathname === href || pathname.startsWith(href+"/") ? "nav--active" : undefined}
                aria-current={pathname === href || pathname.startsWith(href+"/") ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
            <SearchTrigger className="nav-search-mobile" onOpen={()=>setOpen(false)}>Search website</SearchTrigger>
            {isAdmin && <Link className="nav-link nav-link--admin" href="/admin" onClick={() => setOpen(false)}>Admin</Link>}
          </nav>

          <div className="head-actions">
            <SearchTrigger className="icon-btn site-search-link" onOpen={()=>setOpen(false)}><Search aria-hidden="true"/></SearchTrigger>
            <button
              className="icon-btn"
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
              aria-pressed={dark}
            >
              <svg className="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {dark ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></> : <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />}
              </svg>
            </button>

            {loading ? <span className="muted" role="status">Checking account…</span> : name ? (
              <>
                <div className="who">
                  <div className="avatar" aria-hidden="true">
                    {name.trim().split(/\s+/).map((n) => n[0]).slice(0, 2).join("").toUpperCase()}
                  </div>
                  <span className="who-name">{name.split(" ")[0]}</span>
                </div>
                {isAdmin && (
                  <Link className="btn btn-sm btn-quiet" href="/admin">
                    Admin
                  </Link>
                )}
                <form action="/auth/signout" method="post" style={{ margin: 0 }}>
                  <button className="btn btn-sm btn-quiet">Sign out</button>
                </form>
              </>
            ) : (
              <div className="auth-links">
                <Link className="btn btn-sm btn-pen" href="/login">
                  Sign in
                </Link>
              </div>
            )}

            <button
              className="icon-btn menu-btn"
              type="button"
              onClick={() => setOpen(!open)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              aria-controls="site-navigation"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={open ? "M6 6l12 12M6 18L18 6" : "M4 7h16M4 12h16M4 17h16"} />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer overlay */}
      {open && (
        <div className="nav-overlay" onClick={() => setOpen(false)} aria-hidden="true" />
      )}
    </header>
  );
}
