import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(60%_50%_at_80%_0%,#ffffff_0%,transparent_60%),linear-gradient(160deg,#f4f4f2_0%,#e9e9e6_100%)] px-4 py-10">
      {children}
    </main>
  );
}
