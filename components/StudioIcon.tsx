type IconName = "paper" | "section" | "history" | "daily" | "notebook" | "calendar" | "race" | "search" | "check" | "users" | "chart" | "flag";

const paths: Record<IconName, string> = {
  paper: "M6 3h9l4 4v14H6V3Zm8 0v5h5M9 12h7M9 16h5",
  section: "M3 3h7v7H3V3Zm11 0h7v7h-7V3ZM3 14h7v7H3v-7Zm11 0h7v7h-7v-7Z",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2",
  daily: "m13 2-9 12h7l-1 8 10-13h-7l0-7Z",
  notebook: "M5 3h14v18H5V3ZM2 7h5m-5 5h5m-5 5h5m4-10h5m-5 5h5m-5 5h3",
  calendar: "M4 5h16v16H4V5Zm3-3v6m10-6v6M4 10h16M8 14h2m4 0h2m-8 4h2",
  race: "M4 21V3m0 1c5-4 10 4 16 0v10c-6 4-11-4-16 0",
  search: "M21 21l-5-5m2-6a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  check: "m5 12 4 4L19 6",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m11 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  chart: "M3 3v18h18M7 16v-4m5 4V7m5 9v-6",
  flag: "M4 21V3m0 1c5-4 10 4 16 0v10c-6 4-11-4-16 0",
};

export default function StudioIcon({name,className}:{name:IconName;className?:string}) {
  return <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
