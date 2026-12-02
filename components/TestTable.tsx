import Link from "next/link";
import type { TestMeta } from "@/lib/types";
import type { AttemptSummary } from "@/lib/queries";

function PaperTable({
  tests,
  attempts,
}: {
  tests: TestMeta[];
  attempts: AttemptSummary[];
}) {
  return (
    <div className="table-wrap">
      <table className="data datesheet stack">
        <thead>
          <tr>
            <th scope="col">Paper</th>
            <th scope="col" className="r">
              Questions
            </th>
            <th scope="col" className="r">
              Time
            </th>
            <th scope="col" className="r">
              Your best
            </th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className="sr-only">Action</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tests.map((t) => {
            const previous = attempts.filter((a) => a.test_id === t.id);
            const active = previous.find((a) => a.status === "in_progress");
            const submitted = previous.filter((a) => a.status === "submitted");
            const best = submitted.length
              ? Math.max(...submitted.map((a) => Number(a.score)))
              : null;
            return (
              <tr key={t.id}>
                <td>
                  {t.name}
                  <span className="note">
                    {t.description || "Full-length practice paper"}
                  </span>
                </td>
                <td className="r hide-sm">{t.total_questions}</td>
                <td className="r">{t.duration_minutes} min</td>
                <td className="r hide-sm">
                  {best === null ? (
                    <span className="muted">Not taken</span>
                  ) : (
                    best
                  )}
                </td>
                <td>
                  <span
                    className={
                      "status " +
                      (active
                        ? "progress"
                        : t.status === "live"
                          ? "live"
                          : "soon")
                    }
                  >
                    {active
                      ? "In progress"
                      : t.status === "live"
                        ? "Free"
                        : "Coming soon"}
                  </span>
                </td>
                <td className="r">
                  {t.status === "live" ? (
                    <Link
                      className="btn btn-pen btn-sm"
                      href={
                        active ? "/exam/take/" + active.id : "/tests/" + t.slug
                      }
                    >
                      {active ? "Resume" : "Start"}
                    </Link>
                  ) : (
                    <span className="muted small">Not open yet</span>
                  )}
                </td>
              </tr>
            );
          })}
          {!tests.length && (
            <tr>
              <td colSpan={6}>
                No papers are available yet. Please check back soon.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export default function TestTable({
  tests,
  attempts = [],
}: {
  tests: TestMeta[];
  attempts?: AttemptSummary[];
}) {
  const groups = [
    { label: "Full mocks", items: tests.filter((t) => !t.kind || t.kind === "full") },
    { label: "Section sprints", items: tests.filter((t) => t.kind === "sprint") },
    { label: "Daily practice", items: tests.filter((t) => t.kind === "daily") },
  ].filter((g) => g.items.length);
  return (
    <>
      {groups.map((g) => (
        <section className="block" key={g.label}>
          {groups.length > 1 && <h2>{g.label}</h2>}
          <PaperTable tests={g.items} attempts={attempts} />
        </section>
      ))}
    </>
  );
}
