'use client';

import { useState } from "react";

export function GoogleSignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <>
      <button
        className="button secondary signin-action"
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            const { signIn } = await import("next-auth/react");
            await signIn("google", { callbackUrl: "/dashboard" });
          } catch {
            setError(true);
            setBusy(false);
          }
        }}
      >
        <span className="google-icon" aria-hidden="true" />
        {busy ? "Connecting to Google…" : "Continue with Google"}
      </button>
      {error && <p className="form-error" role="alert">Could not reach Google sign-in. Please try again.</p>}
    </>
  );
}
