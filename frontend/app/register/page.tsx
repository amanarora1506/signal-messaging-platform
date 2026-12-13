"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SignalLogo } from "@/components/SignalLogo";
import { api } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", phone: "", password: "", display_name: "" });
  const [error, setError] = useState("");

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="mb-8 flex flex-col items-center">
          <SignalLogo />
          <h1 className="mt-4 text-2xl font-light">Create your Signal profile</h1>
          <p className="mt-2 text-center text-sm text-[#a8a8a8]">
            Enter a username or phone number. Carrier verification is mocked.
          </p>
        </div>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const registered = (await api.register({
                ...form,
                username: form.username.trim() || null,
                phone: form.phone.trim() || null,
              })) as { username: string };
              sessionStorage.setItem("pending_username", registered.username);
              router.push("/verify");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Unable to register");
            }
          }}
        >
          <input className="field" placeholder="Username (optional)" value={form.username} onChange={set("username")} />
          <input className="field" placeholder="Phone number (optional)" value={form.phone} onChange={set("phone")} />
          <input className="field" placeholder="Display name" value={form.display_name} onChange={set("display_name")} required />
          <input
            className="field"
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={set("password")}
            required
          />
          {error ? <p className="text-sm text-[#f44336]">{error}</p> : null}
          <button className="btn-primary w-full" type="submit">
            Next
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-[#a8a8a8]">
          Already registered?{" "}
          <Link className="text-[#6191f3]" href="/login">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
