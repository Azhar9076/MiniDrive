import Link from "next/link";
import { signup } from "@/features/auth/actions";
import { BrandMark } from "@/components/brand-mark";

type Props = { searchParams: Promise<{ error?: string; sent?: string }> };

export default async function SignupPage({ searchParams }: Props) {
  const { error, sent } = await searchParams;
  return (
    <main className="auth-shell">
      <div className="auth-card">
        <Link className="brand" href="/drive"><BrandMark /> MiniDrive</Link>
        <p className="eyebrow">PERSONAL CLOUD STORAGE</p>
        <h1>Create your drive</h1>
        <p className="muted">Start with 500 MB of private storage.</p>
        {error && <p className="notice error" role="alert">{error}</p>}
        {sent && <p className="notice success">Check your inbox to confirm your email, then return here to sign in.</p>}
        <form action={signup} className="stack-form">
          <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
          <p className="field-hint">Use at least 8 characters.</p>
          <button className="button primary full" type="submit">Create account</button>
        </form>
        <p className="form-foot">Already have an account? <Link href="/login">Sign in</Link></p>
      </div>
    </main>
  );
}
