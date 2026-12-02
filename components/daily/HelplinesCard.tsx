'use client';

import React, { useState } from 'react';
import { ExternalLink, Phone, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';
import { buildSafeContactHref } from '@/lib/daily/helplines';
import { useDailyStore } from '@/store/useDaily';

export function HelplinesCard() {
  const helplines = useDailyStore((s) => s.helplines);
  const addHelpline = useDailyStore((s) => s.addHelpline);
  const removeHelpline = useDailyStore((s) => s.removeHelpline);

  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [formError, setFormError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = addHelpline(name, contact);
    if (!ok) {
      setFormError('Enter a name and a valid phone number (3+ digits) or https:// link.');
      return;
    }
    setFormError('');
    setName('');
    setContact('');
  };

  return (
    <GlassCard className="flex flex-col justify-between p-5 sm:p-6">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--aqi-badge-bg)] text-[var(--aqi-accent)]">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)]">
              My Helplines &amp; Reporting
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Ships empty — save your trusted ward, school, or family contacts
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Ward office / Family doctor"
              aria-label="Helpline or office name"
              className="min-h-[44px] w-full rounded-xl border border-white/20 bg-black/20 px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:text-sm"
            />
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="e.g., phone number or https://..."
              aria-label="Phone number or portal URL"
              className="min-h-[44px] w-full rounded-xl border border-white/20 bg-black/20 px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:text-sm"
            />
          </div>

          {formError && (
            <p className="text-xs text-rose-300" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--aqi-badge-bg)] px-4 text-xs font-semibold text-[var(--text-primary)] ring-1 ring-[var(--aqi-accent)] transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Helpline or Link</span>
          </button>
        </form>

        {helplines.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/20 bg-black/10 p-4 text-center text-xs text-[var(--text-secondary)]">
            No saved numbers or links yet. Add contacts verified by you above — stored only on this
            device.
          </div>
        ) : (
          <ul className="max-h-52 space-y-2 overflow-y-auto pr-1" aria-label="Saved helplines">
            {helplines.map((entry) => {
              const safeHref = buildSafeContactHref(entry);
              return (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/5 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                      {entry.name}
                    </p>
                    {safeHref ? (
                      <a
                        href={safeHref}
                        target={entry.kind === 'link' ? '_blank' : undefined}
                        rel={entry.kind === 'link' ? 'noopener noreferrer' : undefined}
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 break-all text-xs font-medium text-[var(--aqi-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                      >
                        {entry.kind === 'link' ? (
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{entry.contact}</span>
                      </a>
                    ) : (
                      <p className="truncate text-xs text-[var(--text-secondary)]">{entry.contact}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeHelpline(entry.id)}
                    aria-label={`Remove ${entry.name}`}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[var(--text-secondary)] transition hover:bg-rose-500/20 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aqi-accent)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </GlassCard>
  );
}
