import type { ReactNode } from "react";

// Adapted from BoardUI's MIT-licensed PlainStatCard / StatCards.
// Source: https://github.com/BoardUI/boardui/blob/main/components/application/dashboard/stat-cards.tsx
// Local semantic styles replace the upstream theme; demo data, icons and deltas are omitted.
export type Stat = { label: string; value: ReactNode; description?: string };

export function StatCards({ stats, label = "Key figures" }: { stats: Stat[]; label?: string }) {
  return <div className="board-stat-grid" role="group" aria-label={label}>
    {stats.map(stat => <section className="board-stat-card" key={stat.label}>
      <p className="board-stat-label">{stat.label}</p>
      <p className="board-stat-value">{stat.value}</p>
      {stat.description && <p className="board-stat-description">{stat.description}</p>}
    </section>)}
  </div>;
}
