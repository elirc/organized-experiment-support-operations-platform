"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import type { AuthenticatedUser } from "@/server/domain/support";

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/tickets", label: "Tickets" },
  { href: "/queues", label: "Queues" },
];

function roleTone(role: AuthenticatedUser["role"]) {
  switch (role) {
    case "support_manager":
      return "success";
    case "support_lead":
      return "info";
    case "support_agent":
      return "neutral";
    case "observer":
      return "warning";
    default:
      return "neutral";
  }
}

export function AppShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  const currentPath = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleLogout() {
    startTransition(async () => {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-4 sm:px-6 lg:px-8">
      <header className="mb-6 rounded-[2rem] border border-border bg-surface/90 px-5 py-4 shadow-[0_18px_60px_rgba(23,33,44,0.08)] backdrop-blur">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.28em] text-muted">
              Support Operations
            </p>
            <h1 className="text-2xl font-semibold tracking-tight">Customer Support Platform</h1>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <p className="text-sm font-medium">{user.name}</p>
                <p className="text-xs text-muted">{user.email}</p>
              </div>
              <Badge tone={roleTone(user.role)}>{user.role.replaceAll("_", " ")}</Badge>
            </div>

            <Button variant="secondary" type="button" onClick={handleLogout} disabled={isPending}>
                Sign out
            </Button>
          </div>
        </div>

        <nav className="mt-4 flex flex-wrap gap-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition",
                currentPath === item.href
                  ? "bg-foreground text-background"
                  : "bg-black/5 text-foreground hover:bg-black/8",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
