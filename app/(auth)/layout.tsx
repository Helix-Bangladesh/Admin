import type { ReactNode } from "react";
import { GlassThemeToggle } from "@/components/liquid-glass";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="admin-shell relative isolate flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="admin-wallpaper" aria-hidden="true" />
      <div className="absolute right-5 top-5 z-10">
        <GlassThemeToggle />
      </div>
      {children}
    </main>
  );
}
