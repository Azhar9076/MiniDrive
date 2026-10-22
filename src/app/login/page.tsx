import Link from "next/link";
import { login } from "@/features/auth/actions";
import { BrandMark } from "@/components/brand-mark";

type Props = { searchParams: Promise<{ error?: string; sent?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { error, sent } = await searchParams;
  return (
    <main className="auth-shell">
      <div className="auth-card">
        <Link className="brand" href="/drive"><BrandMark /> MiniDrive</Link>
        <p className="eyebrow">MINIDRIVE ACCOUNT</p>
        <h1>Welcome back</h1>
        <p className="muted">Sign in to your personal drive.</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        {sent && <p className="notice success">Check your inbox for the confirmation link, then sign in.</p>}
        <form action={login} className="stack-form">
          <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} /></label>
          <button className="button primary full" type="submit">Sign in</button>
        </form>
        <p className="form-foot">New to MiniDrive? <Link href="/signup">Create an account</Link></p>
      </div>
    </main>
  );
}
