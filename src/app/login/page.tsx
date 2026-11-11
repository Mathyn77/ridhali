'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/components/AppProvider';
import { LogIn, Lock, User, Globe, Eye, EyeOff } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth } = useApp();

  // Default to English as requested
  const [loginLang, setLoginLang] = useState<'en' | 'dv'>('en');
  const isDv = loginLang === 'dv';

  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const toggleLoginLang = () => {
    setLoginLang((prev) => (prev === 'en' ? 'dv' : 'en'));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: usernameOrEmail,
          email: usernameOrEmail,
          password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            (isDv
              ? 'ވަދެވޭގޮތެއް ނުވި. ޔޫޒަރނަން އަދި ޕާސްވޯޑް ޗެކްކުރައްވާ.'
              : 'Authentication failed. Please check your username and password.')
        );
        setLoading(false);
        return;
      }

      await refreshAuth();

      // Server-guided role-based redirection
      if (data.redirectUrl) {
        router.push(data.redirectUrl);
      } else {
        const role = data.user?.role;
        if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
          router.push('/dashboard');
        } else if (role === 'EDITOR' || role === 'AUTHOR') {
          router.push('/editor');
        } else {
          router.push('/');
        }
      }
    } catch {
      setError(
        isDv
          ? 'ގުޅުމުގައި މައްސަލައެއް ދިމާވެއްޖެ.'
          : 'Network communication error occurred. Please try again.'
      );
      setLoading(false);
    }
  };

  return (
    <div
      dir={isDv ? 'rtl' : 'ltr'}
      className={`min-h-screen flex flex-col bg-slate-950 text-white font-sans ${
        isDv ? 'font-thaana' : ''
      }`}
    >
      {/* Portal Top Bar */}
      <header className="border-b border-slate-800 bg-slate-950/80 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/ridhali-logo.png"
              alt="Ridhali Online Media"
              className="w-10 h-10 rounded-full bg-white p-0.5 object-contain"
            />
            <div>
              <div
                className={`font-extrabold text-sm md:text-base tracking-tight ${
                  isDv ? 'font-thaana' : ''
                }`}
              >
                {isDv ? 'ރިދަލި އޮންލައިން މީޑިއާ' : 'Ridhali Online Media'}
              </div>
              <div className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">
                {isDv
                  ? 'މެނޭޖްމަންޓް އަދި އެޑިޓޯރިއަލް ކޮންޓްރޯލް ސެންޓަރ'
                  : 'Editorial & Management Control Center'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLoginLang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-xs border border-slate-700 transition cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-sky-400" />
            <span>{isDv ? 'English' : 'ދިވެހި'}</span>
          </button>
        </div>
      </header>

      {/* Main Unified Sign-In Card */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8 max-w-md w-full space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center mx-auto mb-3">
              <Lock className="w-7 h-7" />
            </div>
            <h1
              className={`text-xl sm:text-2xl font-black text-white ${
                isDv ? 'font-thaana text-2xl' : ''
              }`}
            >
              {isDv ? 'އެކައުންޓަށް ވަންނަވާ' : 'Sign In to Ridhali'}
            </h1>
            <p className="text-xs text-slate-400">
              {isDv
                ? 'އެކައުންޓަށް ވަނުމަށް ޔޫޒަރނަން އަދި ޕާސްވޯޑް ޖައްސަވާ'
                : 'Enter your username or email and password to access the platform'}
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-xs font-semibold">
                {error}
              </div>
            )}

            <div>
              <label
                className={`block text-xs font-bold text-slate-300 mb-1.5 ${
                  isDv ? 'text-right' : 'text-left'
                }`}
              >
                {isDv ? 'ޔޫޒަރނަން' : 'Username or Email'}
              </label>
              <div className="relative">
                <User
                  className={`w-4 h-4 text-slate-500 absolute top-3 ${
                    isDv ? 'right-3.5' : 'left-3.5'
                  }`}
                />
                <input
                  type="text"
                  required
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  placeholder={
                    isDv ? 'ޔޫޒަރނަން ނުވަތަ އީމެއިލް' : 'Username or email address'
                  }
                  dir="ltr"
                  className={`w-full py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-sky-500 focus:outline-none transition ${
                    isDv ? 'pr-10 pl-4' : 'pl-10 pr-4'
                  }`}
                />
              </div>
            </div>

            <div>
              <label
                className={`block text-xs font-bold text-slate-300 mb-1.5 ${
                  isDv ? 'text-right' : 'text-left'
                }`}
              >
                {isDv ? 'ޕާސްވޯޑް' : 'Password'}
              </label>
              <div className="relative">
                <Lock
                  className={`w-4 h-4 text-slate-500 absolute top-3 ${
                    isDv ? 'right-3.5' : 'left-3.5'
                  }`}
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  dir="ltr"
                  className={`w-full py-2.5 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-sky-500 focus:outline-none transition ${
                    isDv ? 'pr-10 pl-10' : 'pl-10 pr-10'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute top-2.5 p-1 rounded-lg text-slate-400 hover:text-white transition cursor-pointer ${
                    isDv ? 'left-2.5' : 'right-2.5'
                  }`}
                  title={
                    showPassword
                      ? isDv
                        ? 'ޕާސްވޯޑް ފޮރުވާ'
                        : 'Hide password'
                      : isDv
                      ? 'ޕާސްވޯޑް ދައްކާ'
                      : 'Show password'
                  }
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4 text-sky-400" />
                  ) : (
                    <Eye className="w-4 h-4 text-slate-400 hover:text-slate-200" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>
                {loading
                  ? isDv
                    ? 'ވަންނަނީ...'
                    : 'Signing In...'
                  : isDv
                  ? 'ވަންނަވާ'
                  : 'Sign In'}
              </span>
            </button>
          </form>
        </div>
      </main>

      {/* Portal Footer */}
      <footer className="border-t border-slate-800/80 py-3 text-center text-xs text-slate-500">
        © 2026 Ridhali Online Media. All rights reserved.
      </footer>
    </div>
  );
}
