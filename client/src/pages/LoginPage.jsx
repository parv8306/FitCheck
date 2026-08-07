import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Layout } from "../components/Layout";
import { GoogleSignInButton, useGoogleAuthEnabled } from "../components/GoogleSignInButton";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const nav = useNavigate();
  const googleEnabled = useGoogleAuthEnabled();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      nav("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onGoogleSuccess(credentialResponse) {
    if (!credentialResponse?.credential) return;
    setBusy(true);
    setError("");
    try {
      await loginWithGoogle(credentialResponse.credential);
      nav("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto w-full min-w-0 max-w-md px-4 py-16">
        <h1 className="font-display text-4xl text-ink">Sign in</h1>
        <p className="mt-2 text-sm text-muted">Welcome back — pick up where you left off.</p>

        {googleEnabled && (
          <div className="mt-8 w-full min-w-0 space-y-4">
            <GoogleSignInButton
              onSuccess={onGoogleSuccess}
              onError={setError}
              disabled={busy}
            />
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-line" />
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">or email</span>
              <span className="h-px flex-1 bg-line" />
            </div>
          </div>
        )}

        <form onSubmit={onSubmit} className={googleEnabled ? "mt-4 space-y-4" : "mt-8 space-y-4"}>
          <input
            className="w-full rounded-xl border border-line bg-stone px-4 py-3 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
          />
          <input
            className="w-full rounded-xl border border-line bg-stone px-4 py-3 text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            required
          />
          {error && <p className="text-sm text-vibrant">{error}</p>}
          <button
            disabled={busy}
            className="w-full rounded-full bg-accent py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-paper disabled:opacity-50"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="mt-6 text-sm text-muted">
          New here?{" "}
          <Link to="/register" className="text-accent hover:underline">
            Create account
          </Link>
        </p>
      </div>
    </Layout>
  );
}
