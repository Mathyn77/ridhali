'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useApp } from '@/components/AppProvider';
import { LogIn, Lock, User, Globe } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { lang, toggleLang, refreshAuth } = useApp();
  const isDv = lang === 'dv';

  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
        setError(data.error || 'Authentication failed. Please check your credentials.');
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
          router.push('/admin');
        } else if (role === 'EDITOR' || role === 'AUTHOR') {
          router.push('/editor');
        } else {
          router.push('/portal');
        }
      }
    } catch {
      setError('Network communication error occurred');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-900 text-white font-sans">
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
              <div className="font-extrabold text-sm md:text-base tracking-tight font-thaana">
                ރިދަލި ޔޫޒަރ ޕޯޓަލް
              </div>
              <div className="text-[10px] text-slate-400 font-mono tracking-wider uppercase">
                RIDHALI USER & ADMIN PORTAL
              </div>
            </div>
          </div>

          <button
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-xs border border-slate-700 transition"
          >
            <Globe className="w-3.5 h-3.5 text-sky-400" />
            <span>{isDv ? 'English' : 'ދިވެހި'}</span>
          </button>
        </div>
      </header>

      {/* Main Unified Sign-In Card */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="bg-slate-950 border border-slate-800 rounded-3xl shadow-2xl p-6 sm:p-8 max-w-md w-full space-y-6">
          <div className="text-center space-y-2">
            <h1 className={`text-xl sm:text-2xl font-black text-white ${isDv ? 'font-thaana text-2xl' : ''}`}>
              {isDv ? 'ޕޯޓަލް އަށް ވަދެވަޑައިގަންނަވާ' : 'Sign In to Ridhali Portal'}
            </h1>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-xs font-semibold">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {isDv ? 'ޔޫޒަރނަން' : 'Username'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  placeholder={isDv ? 'ޔޫޒަރނަން' : 'Username'}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                {isDv ? 'ޕާސްވޯޑް' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-sm text-white placeholder-slate-500 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? (isDv ? 'ވަންނަނީ...' : 'Signing In...') : isDv ? 'ވަންނަވާ' : 'Sign In'}</span>
            </button>
          </form>
        </div>
      </main>

      {/* Portal Footer */}
      <footer className="border-t border-slate-800 py-3 text-center text-xs text-slate-500">
        © 2026 Ridhali Online Media
      </footer>
    </div>
  );
}
