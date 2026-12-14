/** Pages that fill the whole screen with no app header (the gift box). They sign the student in themselves. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="flex h-screen flex-col overflow-y-auto bg-white">{children}</div>;
}
