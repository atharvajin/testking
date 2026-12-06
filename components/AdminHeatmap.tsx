import type { HeatmapData } from "@/lib/heatmap";

export default function AdminHeatmap({data}:{data:HeatmapData}) {
  const cells=new Map(data.cells.map(cell=>[`${cell.x}:${cell.y}`,Number(cell.clicks)]));
  const max=Math.max(1,...data.cells.map(cell=>Number(cell.clicks)));
  const total=data.cells.reduce((n,cell)=>n+Number(cell.clicks),0);
  return <>
    <div className="heatmap-summary"><b>{total.toLocaleString("en-IN")} clicks</b><span>Top of page ↓ bottom of page</span></div>
    <div className="heatmap-grid" role="img" aria-label={`Click-density map with ${total} clicks. Hotter cells have more clicks. A detailed region table follows.`}>
      {Array.from({length:1000},(_,index)=>{const x=index%20,y=Math.floor(index/20),count=cells.get(`${x}:${y}`)??0;return <span key={index} title={`${x*5}–${(x+1)*5}% across, ${y*2}–${(y+1)*2}% down: ${count} clicks`} style={{background:count?`hsl(${45-45*count/max} 90% ${76-30*count/max}%)`:"var(--surface-soft, #eef1f7)"}}/>;})}
    </div>
    <p className="heatmap-scale"><span>Fewer clicks</span><i aria-hidden="true"/><span>More clicks</span></p>
    {!total&&<p className="notice">No clicks recorded for these filters yet. Data appears after visitors interact with tracked pages.</p>}
    <p className="muted small">Relative page positions, grouped by device size. Content changes and different page lengths can shift regions. This is a density map, not a session recording.</p>
    {!!data.cells.length&&<details><summary>Most clicked regions</summary><table className="data"><thead><tr><th>Across page</th><th>Down page</th><th>Clicks</th></tr></thead><tbody>{[...data.cells].sort((a,b)=>Number(b.clicks)-Number(a.clicks)).slice(0,10).map(cell=><tr key={`${cell.x}:${cell.y}`}><td>{cell.x*5}–{(cell.x+1)*5}%</td><td>{cell.y*2}–{(cell.y+1)*2}%</td><td>{cell.clicks}</td></tr>)}</tbody></table></details>}
  </>;
}
