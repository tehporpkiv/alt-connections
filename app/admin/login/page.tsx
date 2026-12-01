"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const DEFAULT_NEXT = "/admin/speed-rounds";

// Only allow same-origin redirects starting with a single "/", not "//" or with a scheme.
function sanitizeNext(value: string | null): string {
  if (!value) return DEFAULT_NEXT;
  if (!value.startsWith("/")) return DEFAULT_NEXT;
  if (value.startsWith("//")) return DEFAULT_NEXT;
  if (value.startsWith("/\\")) return DEFAULT_NEXT;
  // No colons — blocks "/javascript:..." and protocol-relative forms.
  if (value.includes(":")) return DEFAULT_NEXT;
  return value;
}

export default function AdminLoginPage() {
  const [password, setPassword] = useState("");
  const [nextPath, setNextPath] = useState(DEFAULT_NEXT);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = sanitizeNext(params.get("next"));
    setNextPath(next);

    fetch("/api/admin/session")
      .then((response) => response.json())
      .then((json) => {
        if (json.authenticated) {
          window.location.href = next;
        }
      })
      .catch(() => undefined);
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);

    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password })
    });

    setLoading(false);

    if (!response.ok) {
      const payload = await response.json().catch(() => ({ error: "Login failed" }));
      setError(payload.error ?? "Login failed");
      return;
    }

    setInfo("Login successful. Redirecting...");
    window.location.href = nextPath;
  };

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setInfo("Logged out.");
  };

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-bold sm:text-3xl">Admin Login</h1>
      <Card className="max-w-lg space-y-3">
        <p className="text-sm text-violet-600 dark:text-violet-300">Sign in to access admin workflows.</p>
        <form onSubmit={onSubmit} className="space-y-2">
          <Input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Admin password"
          />
          <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            <Button className="w-full sm:w-auto" type="submit" disabled={loading || password.length === 0}>
              {loading ? "Signing in..." : "Sign In"}
            </Button>
            <Button className="w-full sm:w-auto" type="button" variant="outline" onClick={logout}>
              Log Out
            </Button>
          </div>
        </form>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        {info && <p className="text-sm text-violet-600 dark:text-violet-300">{info}</p>}
      </Card>
    </main>
  );
}
