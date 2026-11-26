/** Every route change fades in through a soft blur. Pure CSS so no transform/filter lingers (which would break fixed layers). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
