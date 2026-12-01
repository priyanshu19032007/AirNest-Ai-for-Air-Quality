'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Navbar } from '@/components/ui/Navbar';
import { AssistantSection } from '@/components/sections/AssistantSection';
import { FooterSection } from '@/components/sections/FooterSection';

export default function AssistantPage() {
  return (
    <div className="min-h-screen pt-20">
      <Navbar />
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="liquid-glass inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--glass-bg-hover)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Full Dashboard</span>
        </Link>
      </div>
      <main id="main-content">
        <AssistantSection fullPage />
      </main>
      <FooterSection />
    </div>
  );
}
