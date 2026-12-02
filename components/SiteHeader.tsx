"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function SiteHeader({ name }: { name: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () =>
      setDark(
        document.documentElement.dataset.theme === "dark" ||
          (!document.documentElement.dataset.theme && media.matches),
      );
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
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
    ["/guide", "SNAP guide"],
    ["/planner", "Planner"],
    ["/dashboard", "Dashboard"],
    ["/notebook", "Notebook"],
    ["/incorrect-questions", "Incorrect Questions"],
    ["/personalized-mock/create", "Personalized Mock"],
  ];
  return (
    <header className="site-head">
      <div className="wrap">
        <Link className="brand" href="/" aria-label="TestKing home">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <g fill="none" strokeWidth="5" transform="rotate(-90 16 16)">
              <circle
                cx="16"
                cy="16"
                r="11"
                stroke="var(--sec-ge)"
                strokeDasharray="9.5 59.6"
              />
              <circle
                cx="16"
                cy="16"
                r="11"
                stroke="var(--sec-lr)"
                strokeDasharray="21 48.1"
                strokeDashoffset="-11.5"
              />
              <circle
                cx="16"
                cy="16"
                r="11"
                stroke="var(--sec-qa)"
                strokeDasharray="21 48.1"
                strokeDashoffset="-34.6"
              />
              <circle
                cx="16"
                cy="16"
                r="11"
                stroke="var(--sec-em)"
                strokeDasharray="9.5 59.6"
                strokeDashoffset="-57.6"
              />
            </g>
          </svg>
          <span>TestKing</span>
        </Link>
        <span className="proto">SNAP 2026</span>
        <nav
          className={"nav" + (open ? " open" : "")}
          id="site-navigation"
          aria-label="Main"
        >
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="head-actions">
          <button
            className="icon-btn"
            type="button"
            onClick={toggleTheme}
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            aria-pressed={dark}
          >
            <svg
              className="theme-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="8" />
              <path
                d="M12 4a8 8 0 0 1 0 16z"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </button>
          {name ? (
            <>
              <Link className="who" href="/dashboard">
                <span className="avatar" aria-hidden="true">
                  {name
                    .trim()
                    .split(/\s+/)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
                <span className="who-name">{name.split(" ")[0]}</span>
              </Link>
              <form action="/auth/signout" method="post">
                <button className="btn btn-quiet btn-sm">Sign out</button>
              </form>
            </>
          ) : (
            <div className="auth-links">
              <Link className="btn btn-pen btn-sm" href="/login">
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
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path
                d={open ? "M6 6l12 12M6 18L18 6" : "M4 7h16M4 12h16M4 17h16"}
              />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
