'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Navbar, Footer } from '@/components/Navbar';
import { useApp } from '@/components/AppProvider';
import { ShieldCheck, Lock, Mail, User, CheckCircle2 } from 'lucide-react';

export default function InitialSetupPage() {
  const router = useRouter();
  const { lang, initialized, refreshAuth } = useApp();
  const isDv = lang === 'dv';

  const [name, setName] = useState('');
  const [nameDv, setNameDv] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [seedInitialContent, setSeedInitialContent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (initialized) {
      // System already initialized
    }
  }, [initialized]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          nameDv,
          email,
          password,
          seedInitialContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Setup failed');
        setSubmitting(false);
        return;
      }

      await refreshAuth();
      router.push('/dashboard');
    } catch {
      setError('Network error while initializing platform');
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-8 md:p-10 space-y-6">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
            <img
              src="/ridhali-logo.png"
              alt="Ridhali Official Logo"
              className="w-16 h-16 rounded-full border border-slate-200 p-1 object-contain"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600">
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {isDv ? 'ފުރަތަމަ ސެކިއުރިޓީ ސެޓަޕް' : 'One-Time Security Initialization'}
                </span>
              </div>
              <h1
                className={`text-2xl font-extrabold text-slate-900 ${
                  isDv ? 'thaana-heading' : ''
                }`}
              >
                {isDv
                  ? 'ރިދަލި ސުޕަރ އެޑްމިނިސްޓްރޭޓަރ އެކައުންޓް އުފެއްދުން'
                  : 'Initialize Ridhali Super Administrator'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {isDv
                  ? 'އެއްވެސް ޕާސްވޯޑެއް ހާޑްކޯޑް ކުރެވިފައެއް ނުވާނެއެވެ. ފުރަތަމަ އެޑްމިން އެކައުންޓް މިތަނުން އުފައްދަވާ.'
                  : 'No production passwords are hardcoded. Create the founding Super Administrator account to lock this setup endpoint.'}
              </p>
            </div>
          </div>

          {initialized ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-4">
              <div className="flex items-center gap-2 font-bold text-base">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>
                  {isDv
                    ? 'ރިދަލި ސިސްޓަމް ވަނީ އިނިޝިއަލައިޒް ކުރެވިފައެވެ!'
                    : 'Ridhali Platform is Already Initialized'}
                </span>
              </div>
              <p className="text-sm text-emerald-800 leading-relaxed">
                {isDv
                  ? 'ފުރަތަމަ ސުޕަރ އެޑްމިނިސްޓްރޭޓަރ އެކައުންޓް އުފެދިފައިވާތީ މި ސެޓަޕް ޞަފްޙާ ވަނީ ރައްކާތެރިކަމާއެކު ބަންދުކުރެވިފައެވެ. އިތުރު ޔޫޒަރުން އުފެއްދުމަށް އެޑްމިން ޑޭޝްބޯޑަށް ލޮގިންވެލައްވާ.'
                  : 'The initial Super Administrator account has been provisioned and this one-time setup endpoint is now permanently locked. Sign in to create additional user accounts.'}
              </p>
              <div className="flex gap-3 pt-2">
                <Link
                  href="/login"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold uppercase tracking-wider"
                >
                  {isDv ? 'ލޮގިން ޞަފްޙާއަށް' : 'Proceed to Sign In →'}
                </Link>
                <Link
                  href="/"
                  className="px-5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold uppercase tracking-wider"
                >
                  {isDv ? 'ފުރަތަމަ ޞަފްޙާ' : 'Back to Homepage'}
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isDv ? 'ފުރިހަމަ ނަން (އިނގިރޭސިން)' : 'Full Name (English)'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Ahmed Rasheed"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isDv ? 'ފުރިހަމަ ނަން (ދިވެހި / ތާނަ)' : 'Full Name (Dhivehi Thaana)'}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameDv}
                    onChange={(e) => setNameDv(e.target.value)}
                    placeholder="އަޙްމަދު ރަޝީދު"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-thaana focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isDv ? 'އެޑްމިނިސްޓްރޭޓަރ އީމެއިލް' : 'Administrator Email Address'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@ridhali.mv"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {isDv ? 'ރައްކާތެރި ޕާސްވޯޑެއް (މަދުވެގެން 8 އަކުރު)' : 'Strong Password (Minimum 8 characters)'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={seedInitialContent}
                  onChange={(e) => setSeedInitialContent(e.target.checked)}
                  className="mt-1 rounded text-sky-600 focus:ring-sky-500"
                />
                <div className="text-xs text-slate-700 space-y-0.5">
                  <div className="font-bold text-slate-900">
                    {isDv
                      ? 'ދިވެހި އަދި އިނގިރޭސި ނަމޫނާ ލިޔުންތަކާއި ވިޜުއަލް ޕޭޖް ޑޭޓާބޭސްގައި ހިމެނުން'
                      : 'Populate Initial Bilingual Editorial Articles, Categories & Visual Builder Showcase Page'}
                  </div>
                  <p className="text-slate-500">
                    {isDv
                      ? 'ފުރަތަމަ ފަހަރަށް ވެބްސައިޓް ތަޖުރިބާކޮށްލުމަށް ދެބަހުން ތައްޔާރުކޮށްފައިވާ ލިޔުންތައް ޑޭޓާބޭސްއަށް އިތުރުކުރާނެ.'
                      : 'Creates real database-backed English & Dhivehi articles, categories, and a multi-block Visual Builder page.'}
                  </p>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-sm shadow-lg transition"
              >
                {submitting
                  ? isDv
                    ? 'ސެޓަޕް ކުރެވެނީ...'
                    : 'Initializing Ridhali Platform...'
                  : isDv
                  ? 'ސުޕަރ އެޑްމިން އުފައްދައި ސިސްޓަމް ފަށާ'
                  : 'Complete Setup & Launch Admin Dashboard'}
              </button>
            </form>
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

