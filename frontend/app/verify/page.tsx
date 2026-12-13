"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SignalLogo } from "@/components/SignalLogo";
import { api } from "@/lib/api";
import { setToken } from "@/lib/auth";

export default function VerifyPage() {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [username, setUsername] = useState("");

  useEffect(() => {
    setUsername(sessionStorage.getItem("pending_username") || "");
  }, []);

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="mb-8 flex flex-col items-center">
          <SignalLogo />
          <h1 className="mt-4 text-2xl font-light">Enter the code we sent you</h1>
          <p className="mt-2 text-center text-sm text-[#a8a8a8]">
            Development OTP is <span className="text-white">123456</span>. This is mocked verification, not a real SMS.
          </p>
        </div>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            try {
              const res = await api.verifyOtp({ username, otp });
              setToken(res.access_token);
              router.replace("/chat");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Invalid code");
            }
          }}
        >
          <input
            className="field text-center tracking-[0.4em]"
            placeholder="123456"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
          />
          {error ? <p className="text-sm text-[#f44336]">{error}</p> : null}
          <button className="btn-primary w-full" type="submit">
            Verify
          </button>
        </form>
      </div>
    </main>
  );
}
