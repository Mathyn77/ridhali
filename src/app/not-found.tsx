'use client';

import React from 'react';
import Link from 'next/link';
import { Navbar, Footer } from '@/components/Navbar';
import { useApp } from '@/components/AppProvider';
import { Home, ArrowLeft, ArrowRight } from 'lucide-react';

export default function NotFound() {
  const { lang } = useApp();
  const isDv = lang === 'dv';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />

      <main className="flex-1 max-w-3xl mx-auto px-4 py-20 flex flex-col items-center justify-center text-center space-y-6">
        <div className="relative w-20 h-20 rounded-full bg-white p-1 shadow-md ring-2 ring-slate-200 overflow-hidden">
          <img
            src="/ridhali-logo.png"
            alt="Ridhali Online Media"
            className="w-full h-full object-contain rounded-full"
          />
        </div>

        <div className="space-y-2">
          <span className="text-4xl md:text-6xl font-black text-slate-900 font-mono">404</span>
          <h1 className={`text-xl md:text-2xl font-black text-slate-900 ${isDv ? 'font-thaana text-2xl md:text-3xl' : ''}`}>
            {isDv ? 'ޞަފްޙާ ނުފެނުނު' : 'Page Not Found'}
          </h1>
          <p className={`text-xs md:text-sm text-slate-600 max-w-md mx-auto ${isDv ? 'font-thaana text-sm' : ''}`}>
            {isDv
              ? 'ތިޔަ ހޯއްދަވާ ޞަފްޙާއެއް ނުފެނުނެވެ. އެޑްރެސް ރަނގަޅުތޯ ބައްލަވާ ނުވަތަ ފުރަތަމަ ޞަފްޙާއަށް އެނބުރި ވަޑައިގަންނަވާ.'
              : 'The page you are looking for does not exist or has been moved. Check the URL or return to the homepage.'}
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow transition"
          >
            <Home className="w-4 h-4" />
            <span className={isDv ? 'font-thaana' : ''}>
              {isDv ? 'ފުރަތަމަ ޞަފްޙާއަށް' : 'Back to Home'}
            </span>
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  );
}

