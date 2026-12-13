"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SignalLogo } from "@/components/SignalLogo";
import { api } from "@/lib/api";
import { setToken } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="mb-8 flex flex-col items-center">
          <SignalLogo />
          <h1 className="mt-4 text-[28px] font-light">Signal</h1>
        </div>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const res = await api.login({ username: identifier, password });
              setToken(res.access_token);
              router.replace("/chat");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Unable to sign in");
            }
          }}
        >
          <input
            className="field"
            placeholder="Username or phone number"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
          <input
            className="field"
            placeholder="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error ? <p className="text-sm text-[#f44336]">{error}</p> : null}
          <button className="btn-primary mt-2 w-full" type="submit">
            Continue
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-[#a8a8a8]">
          New to Signal?{" "}
          <Link className="text-[#6191f3]" href="/register">
            Create account
          </Link>
        </p>
        <p className="mt-8 text-center text-xs text-[#6e6e6e]">
          Demo accounts: alice / bob / carol / dave / eve — password123
        </p>
      </div>
    </main>
  );
}
