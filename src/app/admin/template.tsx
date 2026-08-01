/**
 * Re-mounts per navigation so the entrance animation replays on every admin
 * route. See `.page-enter` in globals.css.
 */
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
