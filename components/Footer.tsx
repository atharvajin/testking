import Link from "next/link";

const FOOTER_LINKS = [
  {
    label: "Practise",
    items: [
      ["Mocks", "/exams"],
      ["Dashboard", "/dashboard"],
      ["Notebook", "/notebook"],
      ["Calendar", "/calendar"],
      ["Planner", "/planner"],
    ],
  },
  {
    label: "Platform",
    items: [
      ["All exams", "/exams"],
      ["Incorrect Questions", "/incorrect-questions"],
      ["Analytics preferences", "/analytics-preferences"],
      ["Account security", "/account/security"],
    ],
  },
  {
    label: "Legal",
    items: [
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
    ],
  },
];

export default function Footer() {
  return (
    <footer className="site-foot" aria-labelledby="foot-title">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Link className="brand" href="/" aria-label="ILoveMocks home">
              <span className="brand-mark" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
                </svg>
              </span>
              <span className="brand-name">ILove<span className="brand-name--accent">Mocks</span></span>
            </Link>
            <p className="foot-tagline">
              Independent practice for Indian competitive exams. Read the paper,
              attempt it under time, then find out exactly what to fix.
            </p>
            <p className="foot-tagline mono">
              Not affiliated with any exam authority, college or government body.
            </p>
          </div>

          {FOOTER_LINKS.map((group) => (
            <div key={group.label} className="foot-group">
              <h3 className="foot-group-title">{group.label}</h3>
              <ul className="foot-list">
                {group.items.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href}>{label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="foot-bottom">
          <p id="foot-title">
            ILoveMocks is an independent practice platform. Your results are for
            preparation and do not affect admission or recruitment. Confirm dates
            and rules with the official exam authority.
          </p>
          <div className="foot-copy">
            &copy; {new Date().getFullYear()} ILoveMocks. Built for aspirants.
          </div>
        </div>
      </div>
    </footer>
  );
}
