import type { SectionMeta } from "@/lib/types";
import { sectionStyle, expectedMark, signed } from "@/lib/presentation";

export function ExamPattern({
  sections,
  notes = true,
}: {
  sections: SectionMeta[];
  notes?: boolean;
}) {
  return (
    <>
      <div className="pattern" aria-label="Questions by section">
        {sections.map((s) => (
          <div
            key={s.id}
            className={"bg-" + sectionStyle(s.slug).color}
            style={{ flex: s.question_count }}
          >
            <b className="num">{s.question_count}</b>
            <span>{s.name}</span>
          </div>
        ))}
      </div>
      {notes && (
        <div className="pattern-notes section-notes">
          {sections.map((s) => (
            <div key={s.id}>
              <h3>
                {sectionStyle(s.slug).short}, {s.question_count}
              </h3>
              <p>{sectionStyle(s.slug).note}</p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function GuessTable({
  correct = 1,
  wrong = -0.25,
}: {
  correct?: number;
  wrong?: number;
}) {
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th scope="col">When you guess</th>
            <th scope="col" className="r">
              Chance of being right
            </th>
            <th scope="col" className="r">
              Expected marks per guess
            </th>
          </tr>
        </thead>
        <tbody>
          {[
            [4, "Blind, all four options left"],
            [3, "After ruling out one option"],
            [2, "After ruling out two options"],
          ].map(([count, label]) => (
            <tr key={count}>
              <td>{label}</td>
              <td className="r">{Math.round(100 / Number(count))}%</td>
              <td className="r">
                {signed(expectedMark(Number(count), correct, wrong))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
