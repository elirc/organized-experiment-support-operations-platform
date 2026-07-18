"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("agent@support.local");
  const [password, setPassword] = useState("Password123!");
  const [error, setError] = useState<string | null>(null);

  function handleLogin() {
    setError(null);

    startTransition(async () => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error ?? "Unable to sign in.");
        return;
      }

      router.push("/");
      router.refresh();
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <Card className="w-full max-w-xl space-y-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.28em] text-muted">Support operations</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Support Operations Platform</h1>
          <p className="mt-2 text-sm text-muted">
            Sign in with one of the seeded internal users. All demo accounts use
            <span className="font-mono"> Password123! </span>
            as the password.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            className="rounded-2xl border border-border bg-white p-4 text-left"
            onClick={() => setEmail("agent@support.local")}
          >
            <p className="font-medium">Support agent</p>
            <p className="text-sm text-muted">agent@support.local</p>
          </button>
          <button
            type="button"
            className="rounded-2xl border border-border bg-white p-4 text-left"
            onClick={() => setEmail("lead@support.local")}
          >
            <p className="font-medium">Support lead</p>
            <p className="text-sm text-muted">lead@support.local</p>
          </button>
          <button
            type="button"
            className="rounded-2xl border border-border bg-white p-4 text-left"
            onClick={() => setEmail("manager@support.local")}
          >
            <p className="font-medium">Support manager</p>
            <p className="text-sm text-muted">manager@support.local</p>
          </button>
          <button
            type="button"
            className="rounded-2xl border border-border bg-white p-4 text-left"
            onClick={() => setEmail("observer@support.local")}
          >
            <p className="font-medium">Observer</p>
            <p className="text-sm text-muted">observer@support.local</p>
          </button>
        </div>

        <div className="space-y-4">
          <label className="block text-sm">
            <span className="mb-1 block text-muted">Email</span>
            <Input value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-muted">Password</span>
            <Input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
        </div>

        <Button disabled={isPending} onClick={handleLogin}>
          {isPending ? "Signing in..." : "Sign in"}
        </Button>

        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </Card>
    </div>
  );
}
