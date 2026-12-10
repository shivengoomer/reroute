'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { loginUser, registerUser } from '@/frontend/saas-api';
import { safeNextPath } from '@/frontend/safe-values';
import { BlurText } from '@/components/reactbits/BlurText';
import { SpotlightCard } from '@/components/reactbits/SpotlightCard';
import { CompanionFigure, IsometricRouteStackArt } from '@/components/landing/LandingArt';

export type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export interface AuthViewProps {
  initialMode?: AuthMode;
  nextPath?: string | null;
  resetToken?: string | null;
  googleEnabled?: boolean;
  recoveryEnabled?: boolean;
  authError?: string | null;
}

function extractApiString(payload: unknown, key: 'message' | 'error'): string | null {
  if (typeof payload !== 'object' || payload === null) {
    return null;
  }
  if (key === 'message' && 'message' in payload && typeof payload.message === 'string') {
    const trimmed = payload.message.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (key === 'error' && 'error' in payload) {
    if (typeof payload.error === 'string') {
      const trimmed = payload.error.trim();
      return trimmed.length > 0 ? trimmed : null;
    }
    if (
      typeof payload.error === 'object' &&
      payload.error !== null &&
      'message' in payload.error &&
      typeof payload.error.message === 'string'
    ) {
      const trimmed = payload.error.message.trim();
      return trimmed.length > 0 ? trimmed : null;
    }
  }
  return null;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  const fromPayload = extractApiString(err, 'error') ?? extractApiString(err, 'message');
  if (fromPayload) {
    return fromPayload;
  }
  return fallback;
}

async function readJsonSafely(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function buildAuthLink(basePath: string, nextParam: string | null | undefined, safeTarget: string): string {
  if (typeof nextParam === 'string' && nextParam.trim().length > 0) {
    return `${basePath}?next=${encodeURIComponent(safeTarget)}`;
  }
  return basePath;
}

export function AuthView({
  initialMode = 'login',
  nextPath = null,
  resetToken = null,
  googleEnabled = false,
  recoveryEnabled = false,
  authError = null,
}: AuthViewProps) {
  const router = useRouter();
  const resolvedNextPath = safeNextPath(nextPath) || '/dashboard';

  const [name, setName] = React.useState('');
  const [workspaceName, setWorkspaceName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [showPassword, setShowPassword] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = React.useState(false);
  const [forgotSuccessMessage, setForgotSuccessMessage] = React.useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = React.useState<string | null>(null);

  const loginHref = buildAuthLink('/login', nextPath, resolvedNextPath);
  const signupHref = buildAuthLink('/signup', nextPath, resolvedNextPath);
  const forgotHref = buildAuthLink('/forgot-password', nextPath, resolvedNextPath);
  const googleHref = `/api/auth/google?next=${encodeURIComponent(resolvedNextPath)}`;

  const displayedError = formError ?? (hasSubmitted ? null : authError);

  async function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSubmitted(true);
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError('Enter your work email address.');
      return;
    }
    if (password.length < 1) {
      setFormError('Enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await loginUser({ email: trimmedEmail, password });
      window.dispatchEvent(new Event('reroute:auth-changed'));
      router.replace(resolvedNextPath);
      router.refresh();
    } catch (err: unknown) {
      setFormError(extractErrorMessage(err, 'Unable to sign in. Check your email and password.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRegisterSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSubmitted(true);
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedWorkspace = workspaceName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      setFormError('Enter your full name.');
      return;
    }
    if (!trimmedWorkspace) {
      setFormError('Enter a workspace name.');
      return;
    }
    if (!trimmedEmail) {
      setFormError('Enter your work email address.');
      return;
    }
    if (password.length < 12 || password.length > 128) {
      setFormError('Password must be between 12 and 128 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await registerUser({
        name: trimmedName,
        email: trimmedEmail,
        password,
        workspaceName: trimmedWorkspace,
      });
      window.dispatchEvent(new Event('reroute:auth-changed'));
      router.replace(resolvedNextPath);
      router.refresh();
    } catch (err: unknown) {
      setFormError(extractErrorMessage(err, 'Unable to create your workspace. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleForgotSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSubmitted(true);
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFormError('Enter your email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/password/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmedEmail }),
      });
      const payload = await readJsonSafely(response);
      if (!response.ok) {
        setFormError(
          extractApiString(payload, 'error') ??
            extractApiString(payload, 'message') ??
            'Unable to process password recovery right now.'
        );
        return;
      }
      const message =
        extractApiString(payload, 'message') ??
        'If an account exists for that email address, a password reset link has been sent.';
      setForgotSuccessMessage(message);
    } catch (err: unknown) {
      setFormError(extractErrorMessage(err, 'Unable to reach the server. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSubmitted(true);
    setFormError(null);

    if (!resetToken || resetToken.trim().length === 0) {
      setFormError('This password reset link is missing or invalid.');
      return;
    }
    if (password.length < 12 || password.length > 128) {
      setFormError('Password must be between 12 and 128 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/auth/password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password }),
      });
      const payload = await readJsonSafely(response);
      if (!response.ok) {
        setFormError(
          extractApiString(payload, 'error') ??
            extractApiString(payload, 'message') ??
            'Unable to reset password. Request a new link and try again.'
        );
        return;
      }
      const message =
        extractApiString(payload, 'message') ?? 'Your password has been updated. You can sign in now.';
      setResetSuccessMessage(message);
    } catch (err: unknown) {
      setFormError(extractErrorMessage(err, 'Unable to reach the server. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasValidResetToken = Boolean(resetToken && resetToken.trim().length > 0);

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#151515] flex flex-col lg:grid lg:grid-cols-12">
      {/* Mobile Top Bar */}
      <header className="flex items-center justify-between border-b border-[#ece9e2] bg-white px-6 py-3.5 lg:hidden">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-[#151515] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515]"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-7 items-center justify-center rounded-lg bg-[#151515]"
          >
            <svg width="15" height="15" viewBox="0 0 32 32" fill="none">
              <path d="M6 22C11 22 11.5 10 17.5 10H24" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M21 7L25 10L21 13" stroke="#01d7e4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="7" cy="22" r="2.4" fill="#eaa700" />
            </svg>
          </span>
          <span className="font-sora">Reroute</span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#646567] hover:text-[#151515]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to home
        </Link>
      </header>

      {/* Desktop Calm Brand & Art Column */}
      <div className="hidden lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:border-r lg:border-[#ece9e2] lg:bg-white lg:p-10">
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 rounded-sm text-base font-medium tracking-tight text-[#151515] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] focus-visible:ring-offset-2"
            >
              <span
                aria-hidden="true"
                className="inline-flex size-7 items-center justify-center rounded-lg bg-[#151515]"
              >
                <svg width="15" height="15" viewBox="0 0 32 32" fill="none">
                  <path d="M6 22C11 22 11.5 10 17.5 10H24" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
                  <path d="M21 7L25 10L21 13" stroke="#01d7e4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx="7" cy="22" r="2.4" fill="#eaa700" />
                </svg>
              </span>
              <span className="font-sora">Reroute</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e5e2dc] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#3a3b3c] transition-colors hover:border-[#151515] hover:text-[#151515]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to home
            </Link>
          </div>

          <div className="max-w-sm space-y-3 pt-4">
            <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#646567]">
              <span className="size-2 rounded-full bg-[#00bbcb]" />
              Shipment recovery workspace
            </p>
            <h2 className="font-sora text-[26px] font-medium leading-[1.15] tracking-[-0.03em] text-[#151515]">
              <BlurText text="Recover delayed shipments with verified facts." />
            </h2>
            <p className="text-sm leading-relaxed text-[#646567]">
              Keep source records, AI evidence investigation, deterministic cent-exact route pricing,
              and human sign-off inside one auditable case timeline.
            </p>
          </div>

          {/* 3D AI Companions + Isometric Route Stack Card */}
          <SpotlightCard spotlightColor="rgba(0, 187, 203, 0.14)" className="bg-[#faf8f5] p-5">
            <div className="flex items-end justify-between gap-2">
              <div className="flex items-end gap-1.5">
                <CompanionFigure primary="#00bbcb" secondary="#006772" accent="#eeffff" glasses className="h-20 w-16" />
                <CompanionFigure primary="#eaa700" secondary="#7a4200" accent="#fff7e0" headset className="h-20 w-16" />
              </div>
              <div className="w-40">
                <IsometricRouteStackArt />
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-[#ece9e2] pt-3 text-xs text-[#555555]">
              <span>Read-only MCP analysis</span>
              <span className="font-medium text-[#006772]">Exact-price human gate</span>
            </div>
          </SpotlightCard>
        </div>

        <p className="text-xs text-[#646567]">
          Carrier bookings are simulated; customer notices remain drafts.
        </p>
      </div>

      {/* Right Focused Form Column */}
      <main className="flex flex-1 items-center justify-center px-6 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-[430px]">
          <SpotlightCard className="rounded-[22px] border-[#e5e2dc] shadow-[0_24px_64px_-32px_rgba(0,0,0,0.14)]">
          <Card className="border-0 bg-transparent shadow-none">
            {initialMode === 'login' && (
              <>
                <CardHeader className="space-y-1.5 pb-4">
                  <CardTitle>
                    <h1 className="text-xl font-semibold tracking-tight text-[#1d1c1d]">
                      Sign in to Reroute
                    </h1>
                  </CardTitle>
                  <CardDescription className="text-sm text-[#4a4550]">
                    Access your team&apos;s delayed shipment recovery cases.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {displayedError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-[6px] border border-[#f2c6ca] bg-[#fdf3f4] px-3 py-2.5 text-sm text-[#7a1c24]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{displayedError}</span>
                    </div>
                  )}

                  {googleEnabled ? (
                    <a
                      href={googleHref}
                      aria-disabled={isSubmitting}
                      className={`clay-pill-light flex h-10 w-full items-center justify-center gap-2.5 px-4 text-sm font-medium transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2 ${
                        isSubmitting ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                      </svg>
                      <span>Continue with Google</span>
                    </a>
                  ) : (
                    <div className="space-y-1">
                      <button
                        type="button"
                        disabled
                        title="Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local to enable Google OAuth"
                        className="clay-pill-light flex h-10 w-full cursor-not-allowed items-center justify-center gap-2.5 px-4 text-sm font-medium opacity-60"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                          <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z" />
                          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                        </svg>
                        <span>Continue with Google</span>
                      </button>
                      <p className="text-center text-xs text-[#555555]">
                        Set <code className="font-mono">GOOGLE_CLIENT_ID</code> to enable Google sign-in
                      </p>
                    </div>
                  )}
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-black/[0.08]" />
                    <span className="mx-3 shrink text-xs text-[#555555]">
                      or continue with email
                    </span>
                    <div className="flex-grow border-t border-black/[0.08]" />
                  </div>

                  <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="auth-login-email" className="text-xs font-medium text-[#1d1c1d]">
                        Work email
                      </Label>
                      <Input
                        id="auth-login-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isSubmitting}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="coordinator@company.com"
                        className="h-10 rounded-[4px] border-[#d6d0da] bg-white text-sm placeholder:text-[#555555]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="auth-login-password" className="text-xs font-medium text-[#1d1c1d]">
                          Password
                        </Label>
                        <Link
                          href={forgotHref}
                          className="text-xs font-medium text-[#151515] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] rounded-[2px]"
                        >
                          Forgot password?
                        </Link>
                      </div>
                      <div className="relative">
                        <Input
                          id="auth-login-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          minLength={1}
                          disabled={isSubmitting}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="h-10 rounded-[4px] border-[#d6d0da] bg-white pr-10 text-sm"
                        />
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[#5c5761] hover:text-[#1d1c1d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] disabled:opacity-50"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="h-10 w-full bg-[#151515] text-sm font-medium text-white hover:bg-black"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                          Signing in...
                        </>
                      ) : (
                        'Sign in'
                      )}
                    </Button>
                  </form>

                  <p className="pt-2 text-center text-xs text-[#4a4550]">
                    New to Reroute?{' '}
                    <Link
                      href={signupHref}
                      className="font-medium text-[#151515] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] rounded-[2px]"
                    >
                      Create workspace
                    </Link>
                  </p>
                </CardContent>
              </>
            )}

            {initialMode === 'register' && (
              <>
                <CardHeader className="space-y-1.5 pb-4">
                  <CardTitle>
                    <h1 className="text-xl font-semibold tracking-tight text-[#1d1c1d]">
                      Create your workspace
                    </h1>
                  </CardTitle>
                  <CardDescription className="text-sm text-[#4a4550]">
                    Set up your coordinator account and team workspace.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {displayedError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-[6px] border border-[#f2c6ca] bg-[#fdf3f4] px-3 py-2.5 text-sm text-[#7a1c24]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{displayedError}</span>
                    </div>
                  )}

                  {googleEnabled ? (
                    <a
                      href={googleHref}
                      aria-disabled={isSubmitting}
                      className={`clay-pill-light flex h-10 w-full items-center justify-center gap-2.5 px-4 text-sm font-medium transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2 ${
                        isSubmitting ? 'pointer-events-none opacity-60' : ''
                      }`}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                      </svg>
                      <span>Continue with Google</span>
                    </a>
                  ) : (
                    <div className="space-y-1">
                      <button
                        type="button"
                        disabled
                        title="Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local to enable Google OAuth"
                        className="clay-pill-light flex h-10 w-full cursor-not-allowed items-center justify-center gap-2.5 px-4 text-sm font-medium opacity-60"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                          <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z" />
                          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                        </svg>
                        <span>Continue with Google</span>
                      </button>
                      <p className="text-center text-xs text-[#555555]">
                        Set <code className="font-mono">GOOGLE_CLIENT_ID</code> to enable Google sign-in
                      </p>
                    </div>
                  )}
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-black/[0.08]" />
                    <span className="mx-3 shrink text-xs text-[#555555]">
                      or create with email
                    </span>
                    <div className="flex-grow border-t border-black/[0.08]" />
                  </div>

                  <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="auth-register-name" className="text-xs font-medium text-[#1d1c1d]">
                        Full name
                      </Label>
                      <Input
                        id="auth-register-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        disabled={isSubmitting}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Jordan Lee"
                        className="h-10 rounded-[4px] border-[#d6d0da] bg-white text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="auth-register-workspace" className="text-xs font-medium text-[#1d1c1d]">
                        Workspace name
                      </Label>
                      <Input
                        id="auth-register-workspace"
                        name="workspaceName"
                        type="text"
                        autoComplete="organization"
                        required
                        disabled={isSubmitting}
                        value={workspaceName}
                        onChange={(e) => setWorkspaceName(e.target.value)}
                        placeholder="Northwind Logistics"
                        className="h-10 rounded-[4px] border-[#d6d0da] bg-white text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="auth-register-email" className="text-xs font-medium text-[#1d1c1d]">
                        Work email
                      </Label>
                      <Input
                        id="auth-register-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={isSubmitting}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="coordinator@company.com"
                        className="h-10 rounded-[4px] border-[#d6d0da] bg-white text-sm placeholder:text-[#555555]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="auth-register-password" className="text-xs font-medium text-[#1d1c1d]">
                        Password
                      </Label>
                      <div className="relative">
                        <Input
                          id="auth-register-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          minLength={12}
                          maxLength={128}
                          disabled={isSubmitting}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          aria-describedby="auth-register-password-hint"
                          className="h-10 rounded-[4px] border-[#d6d0da] bg-white pr-10 text-sm"
                        />
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[#5c5761] hover:text-[#1d1c1d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] disabled:opacity-50"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <p id="auth-register-password-hint" className="text-xs text-[#5c5761]">
                        Use 12 to 128 characters.
                      </p>
                    </div>

                    <Button
                      type="submit"
                      disabled={isSubmitting}
                      className="h-10 w-full bg-[#151515] text-sm font-medium text-white hover:bg-black"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                          Creating workspace...
                        </>
                      ) : (
                        'Create workspace'
                      )}
                    </Button>
                  </form>

                  <p className="pt-2 text-center text-xs text-[#4a4550]">
                    Already have an account?{' '}
                    <Link
                      href={loginHref}
                      className="font-medium text-[#151515] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] rounded-[2px]"
                    >
                      Sign in
                    </Link>
                  </p>
                </CardContent>
              </>
            )}

            {initialMode === 'forgot' && (
              <>
                <CardHeader className="space-y-1.5 pb-4">
                  <CardTitle>
                    <h1 className="text-xl font-semibold tracking-tight text-[#1d1c1d]">
                      Reset your password
                    </h1>
                  </CardTitle>
                  <CardDescription className="text-sm text-[#4a4550]">
                    Request a password reset link for your account.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!recoveryEnabled ? (
                    <div className="space-y-4">
                      <div
                        role="status"
                        className="rounded-[8px] border border-[#e6e2e8] bg-[#faf9fb] px-4 py-3 text-sm text-[#4a4550]"
                      >
                        Email recovery is not configured for this workspace. Contact your administrator.
                      </div>
                      <Button asChild variant="outline" className="h-10 w-full border-[#d6d0da]">
                        <Link href={loginHref}>Back to sign in</Link>
                      </Button>
                    </div>
                  ) : forgotSuccessMessage ? (
                    <div className="space-y-4">
                      <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-[8px] border border-[#b7eef2] bg-[#eeffff] px-4 py-3 text-sm text-[#006772]"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{forgotSuccessMessage}</span>
                      </div>
                      <Button asChild variant="outline" className="h-10 w-full border-[#d6d0da]">
                        <Link href={loginHref}>Back to sign in</Link>
                      </Button>
                    </div>
                  ) : (
                    <>
                      {displayedError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-[6px] border border-[#f2c6ca] bg-[#fdf3f4] px-3 py-2.5 text-sm text-[#7a1c24]"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{displayedError}</span>
                        </div>
                      )}

                      <form onSubmit={handleForgotSubmit} noValidate className="space-y-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="auth-forgot-email" className="text-xs font-medium text-[#1d1c1d]">
                            Work email
                          </Label>
                          <Input
                            id="auth-forgot-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            required
                            disabled={isSubmitting}
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="coordinator@company.com"
                            className="h-10 rounded-[4px] border-[#d6d0da] bg-white text-sm placeholder:text-[#555555]"
                          />
                        </div>

                        <Button
                          type="submit"
                          disabled={isSubmitting}
                          className="h-10 w-full bg-[#151515] text-sm font-medium text-white hover:bg-black"
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                              Sending reset link...
                            </>
                          ) : (
                            'Send reset link'
                          )}
                        </Button>
                      </form>

                      <p className="pt-2 text-center text-xs text-[#4a4550]">
                        Remembered your password?{' '}
                        <Link
                          href={loginHref}
                          className="font-medium text-[#151515] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] rounded-[2px]"
                        >
                          Back to sign in
                        </Link>
                      </p>
                    </>
                  )}
                </CardContent>
              </>
            )}

            {initialMode === 'reset' && (
              <>
                <CardHeader className="space-y-1.5 pb-4">
                  <CardTitle>
                    <h1 className="text-xl font-semibold tracking-tight text-[#1d1c1d]">
                      Set a new password
                    </h1>
                  </CardTitle>
                  <CardDescription className="text-sm text-[#4a4550]">
                    Choose a strong password for your Reroute account.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!hasValidResetToken ? (
                    <div className="space-y-4">
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-[6px] border border-[#f2c6ca] bg-[#fdf3f4] px-3 py-2.5 text-sm text-[#7a1c24]"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          This password reset link is missing or incomplete. Request a new link to
                          continue.
                        </span>
                      </div>
                      <div className="flex flex-col gap-2">
                        <Button asChild className="h-10 w-full bg-[#151515] text-white hover:bg-black">
                          <Link href={forgotHref}>Request new reset link</Link>
                        </Button>
                        <Button asChild variant="outline" className="h-10 w-full border-[#d6d0da]">
                          <Link href={loginHref}>Back to sign in</Link>
                        </Button>
                      </div>
                    </div>
                  ) : resetSuccessMessage ? (
                    <div className="space-y-4">
                      <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-[8px] border border-[#b7eef2] bg-[#eeffff] px-4 py-3 text-sm text-[#006772]"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{resetSuccessMessage}</span>
                      </div>
                      <Button asChild className="h-10 w-full bg-[#151515] text-white hover:bg-black">
                        <Link href={loginHref}>Sign in</Link>
                      </Button>
                    </div>
                  ) : (
                    <>
                      {displayedError && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-[6px] border border-[#f2c6ca] bg-[#fdf3f4] px-3 py-2.5 text-sm text-[#7a1c24]"
                        >
                          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{displayedError}</span>
                        </div>
                      )}

                      <form onSubmit={handleResetSubmit} noValidate className="space-y-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="auth-reset-password" className="text-xs font-medium text-[#1d1c1d]">
                            New password
                          </Label>
                          <div className="relative">
                            <Input
                              id="auth-reset-password"
                              name="password"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              required
                              minLength={12}
                              maxLength={128}
                              disabled={isSubmitting}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              aria-describedby="auth-reset-password-hint"
                              className="h-10 rounded-[4px] border-[#d6d0da] bg-white pr-10 text-sm"
                            />
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              aria-pressed={showPassword}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[4px] p-1 text-[#5c5761] hover:text-[#1d1c1d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a154b] disabled:opacity-50"
                            >
                              {showPassword ? (
                                <EyeOff className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Eye className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          <p id="auth-reset-password-hint" className="text-xs text-[#5c5761]">
                            Use 12 to 128 characters.
                          </p>
                        </div>

                        <Button
                          type="submit"
                          disabled={isSubmitting}
                          className="h-10 w-full bg-[#151515] text-sm font-medium text-white hover:bg-black"
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                              Updating password...
                            </>
                          ) : (
                            'Update password'
                          )}
                        </Button>
                      </form>

                      <p className="pt-2 text-center text-xs text-[#4a4550]">
                        <Link
                          href={loginHref}
                          className="font-medium text-[#151515] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#151515] rounded-[2px]"
                        >
                          Back to sign in
                        </Link>
                      </p>
                    </>
                  )}
                </CardContent>
              </>
            )}
          </Card>
          </SpotlightCard>
        </div>
      </main>
    </div>
  );
}
