import BrandLogo from "@/components/BrandLogo";
import Link from "next/link";
import SearchTrigger from "@/components/SearchTrigger";

const FOOTER_LINKS = [
  {
    label: "Practise",
    items: [
      ["Mocks", "/exams"],
      ["Guides", "/guides"],
      ["Dashboard", "/dashboard"],
      ["Notebook", "/notebook"],
      ["Calendar", "/calendar"],
      ["Planner", "/planner"],
    ],
  },
  {
    label: "Platform",
    items: [
      ["Search website", "/search"],
      ["About iLoveMocks", "/about"],
      ["Contact support", "/contact"],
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
            <BrandLogo/>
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
                    {href==="/search"?<SearchTrigger className="footer-search-trigger">{label}</SearchTrigger>:<Link href={href}>{label}</Link>}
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
