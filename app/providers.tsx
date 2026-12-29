"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useState } from "react";
import { AdminAuthProvider } from "@/lib/admin-auth";
import { LiquidGlassPointer } from "@/components/liquid-glass";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AdminAuthProvider>
        <LiquidGlassPointer />
        {children}
      </AdminAuthProvider>
    </QueryClientProvider>
  );
}
