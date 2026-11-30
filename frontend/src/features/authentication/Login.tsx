import React, { useRef, useEffect, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../platform/auth/auth-context';
import { reportAuthEvent } from '../../platform/auth/api';
import { supabase } from '../../platform/auth/supabase';
import { ViewState } from '../../platform/ui';

import { authConfig, safeReturnTo } from '../../platform/auth/config';

const oauthReturnKey = 'stellina:oauth-return';
function readOAuthReturn() {
  try { return sessionStorage.getItem(oauthReturnKey); } catch { return null; }
}

export function AuthLayout({ children, state }: { children: ReactNode; state?: string }) {
  return <main className="ta-auth flex min-h-screen bg-white" aria-label="Stellina authentication" data-auth-state={state}>
    <section className="flex min-w-0 flex-1 flex-col px-6 py-8 sm:px-10 md:w-1/2 lg:px-16">
      <img className="mx-auto h-20 w-full max-w-md object-contain object-left md:invisible" src="/brand/stellina-logo-black.png" alt="Stellina Connections" />
      <div className="mx-auto flex w-full max-w-md flex-1 items-center py-12"><div className="w-full">{children}</div></div>
      <p className="mx-auto w-full max-w-md text-sm text-gray-600">© Stellina Connections · A Site Selection Company</p>
    </section>
    <aside className="relative hidden w-1/2 items-center justify-center overflow-hidden bg-brand-700 bg-cover bg-center md:flex"
      style={{ backgroundImage: `url('${authConfig.backgroundImage}')` }} aria-label="Stellina Connections Admin Console">
      <div className="absolute inset-0 bg-gradient-to-b from-brand-700/50 to-gray-950/70" />
      <div className="relative flex w-full max-w-xl flex-col items-center gap-8 p-8">
        <img src="/brand/stellina-logo-white.png" alt="Stellina Connections" className="max-h-52 w-full object-contain drop-shadow-lg" />
        <p className="rounded-full border border-white/50 bg-white/95 px-8 py-4 text-center text-2xl font-semibold text-brand-700 shadow-xl lg:text-4xl">Admin Console</p>
      </div>
    </aside>
  </main>;
}

const Login: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const [oauthReturn] = useState(() => pathname === '/auth/callback' ? readOAuthReturn() : null);
  const returnTo = safeReturnTo(params.get('returnTo') ?? oauthReturn);
  const { status, message, refresh, magicLogin, isAuthenticated, policyLoading, googleLoginEnabled, magicLoginEnabled } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pathname === '/auth/callback' && isAuthenticated) {
      try { sessionStorage.removeItem(oauthReturnKey); } catch { /* optional redirect state */ }
    }
  }, [pathname, isAuthenticated]);

  const handleGoogleLogin = async () => {
    if (!supabase) {
      setError('Authentication is not configured for this environment.');
      return;
    }
    setLoading(true);
    setError(null);
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
    if (signOutError) {
      void reportAuthEvent({ event_type: 'auth_error', error_code: 'provider_session_clear_failed' });
      setError('We could not prepare Google sign-in. Please try again.');
      setLoading(false);
      return;
    }
    await reportAuthEvent({ event_type: 'oauth_started' });
    try { sessionStorage.setItem(oauthReturnKey, returnTo); } catch { /* dashboard remains available */ }
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback`, scopes: 'email profile' },
    });
    if (authError) {
      void reportAuthEvent({ event_type: 'auth_error', error_code: 'oauth_start_failed' });
      setError(authError.message || 'Login failed. Please try again.');
      setLoading(false);
    }
  };

  const handleMagicLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await magicLogin();
      navigate(returnTo, { replace: true });
    } catch {
      setError('Magic Login could not be started. Check the Unoventi Admin policy and this frontend deployment’s environment variable.');
      setLoading(false);
    }
  };

  if (isAuthenticated) return <Navigate to={returnTo} replace />;

  return <AuthLayout state={status}>
    <header className="mb-8">
      <h1 className="text-4xl font-semibold tracking-tight text-gray-900">Sign in</h1>
      <p className="mt-3 text-gray-600">Sign in to the Stellina Admin Console with your approved account.</p>
    </header>
    {status === 'unavailable' ? <ViewState kind="unavailable" title="Authentication is unavailable"
      message={message ?? 'We could not reach the account service.'}
      action={<button type="button" onClick={() => void refresh()}>Try again</button>} />
      : status === 'disabled' ? <ViewState kind="unavailable" title="Authentication is disabled" message="Stellina is not accepting sign-ins right now." />
      : status === 'forbidden' ? <ViewState kind="forbidden" action={<Link className="ta-control" to="/sign-out">Sign out</Link>} />
      : status === 'loading' || status === 'authorizing' || policyLoading ? <ViewState kind="loading"
        title={pathname === '/auth/callback' ? 'Checking your access' : 'Loading sign-in options'} />
      : !googleLoginEnabled && !magicLoginEnabled ? <ViewState kind="empty" title="No sign-in option is available" message="Contact your Stellina administrator." />
      : <div className="space-y-3">
        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {googleLoginEnabled && <button type="button" onClick={() => void handleGoogleLogin()} disabled={loading}
          className="ta-control flex min-h-12 w-full items-center justify-center gap-3 font-semibold hover:bg-gray-50">
          <svg aria-hidden="true" className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
          <span>Sign in with Google</span>
        </button>}
        {magicLoginEnabled && <button type="button" onClick={() => void handleMagicLogin()} disabled={loading} className="ta-primary min-h-12 w-full">
          Magic Login
        </button>}
        {loading && <p role="status" className="text-sm text-gray-600">Signing in…</p>}
      </div>}
  </AuthLayout>;
};

export function SignOutPage() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const pending = useRef<Promise<void> | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    pending.current ??= signOut();
    void pending.current.then(() => {
      if (active) navigate('/login', { replace: true });
    }, () => {
      if (active) { pending.current = null; setError(true); }
    });
    return () => { active = false; };
  }, [attempt, navigate, signOut]);

  return <AuthLayout>{error
    ? <ViewState kind="unavailable" title="Sign-out could not be completed" action={<button type="button" onClick={() => {
      setError(false); setAttempt(value => value + 1);
    }}>Try again</button>} />
    : <ViewState kind="loading" title="Signing out" message="Closing your Stellina session." />}</AuthLayout>;
}

export default Login;
