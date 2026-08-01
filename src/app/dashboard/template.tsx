/**
 * A template re-mounts on every navigation (unlike layout, which persists), so
 * the entrance animation replays per route. The animation itself lives in
 * globals.css as `.page-enter`.
 */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
