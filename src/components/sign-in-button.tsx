"use client";

import { signIn } from "next-auth/react";

export function SignInButton({ primary = false }: { primary?: boolean }) {
  return (
    <button
      className={`button ${primary ? "button-primary" : "button-quiet"}`}
      onClick={() => signIn("discord", { callbackUrl: "/dashboard" })}
    >
      <span className="discord-symbol">◉</span> Continue with Discord
    </button>
  );
}
