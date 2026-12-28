"use client";

/* eslint-disable @next/next/no-img-element */

import { Menu } from "lucide-react";
import type { AuthUser } from "@/lib/types/auth";
import { Button } from "./ui/button";

type AdminHeaderProps = {
  sectionLabel: string;
  user: AuthUser | null;
  onMenuClick: () => void;
};

function getDisplayName(user: AuthUser | null) {
  return user?.name?.trim() || user?.username?.trim() || "Admin";
}

function getInitials(user: AuthUser | null) {
  const source = getDisplayName(user);
  const parts = source.split(/\s+/).filter(Boolean);
  const initials = parts.slice(0, 2).map((part) => part[0]).join("");
  return (initials || "A").toUpperCase();
}

export function AdminHeader({
  sectionLabel,
  user,
  onMenuClick,
}: AdminHeaderProps) {
  const displayName = getDisplayName(user);

  return (
    <header className="sticky top-0 z-30 px-4 pt-3 sm:px-6 lg:px-8">
      <div className="admin-glass flex h-14 items-center justify-between gap-3 rounded-[16px] px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            className="h-10 w-10 shrink-0 rounded-xl p-0 text-[#55555b] hover:bg-ink/[0.06] hover:text-[#0b0b0c] lg:hidden"
            onClick={onMenuClick}
            type="button"
            aria-label="Open navigation"
            title="Open navigation"
          >
            <Menu className="h-[18px] w-[18px]" />
          </Button>

          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-[#79797f]">
              Admin / {sectionLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-2.5 py-1.5 shadow-sm backdrop-blur">
            <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#fce5e6] text-[#b90f15]">
              {user?.avatar ? (
                // Using a plain img keeps remote avatar support simple in this admin shell.
                <img src={user.avatar} alt={displayName} className="h-full w-full object-cover" />
              ) : (
                <span className="text-[11px] font-semibold">{getInitials(user)}</span>
              )}
            </div>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-sm font-semibold text-[#0b0b0c]">{displayName}</p>
              <p className="truncate text-[11px] text-[#79797f]">Administrator</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
