import { z } from 'zod';
import { HELPLINES_DEFAULT_EMPTY } from '@/lib/constants';

export const HelplineEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  contact: z.string().trim().min(2).max(160),
  kind: z.enum(['phone', 'link']),
});

export type HelplineEntry = z.infer<typeof HelplineEntrySchema>;

export const INITIAL_HELPLINES: HelplineEntry[] = [...HELPLINES_DEFAULT_EMPTY];

export function detectContactKind(contact: string): 'phone' | 'link' {
  const trimmed = contact.trim();
  if (/^https?:\/\//i.test(trimmed)) return 'link';
  return 'phone';
}

export function buildSafeContactHref(entry: HelplineEntry): string | null {
  const trimmed = entry.contact.trim();
  if (!trimmed) return null;

  if (entry.kind === 'link') {
    try {
      const url = new URL(trimmed);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return url.toString();
      }
      return null;
    } catch {
      return null;
    }
  }

  const digits = trimmed.replace(/[^\d+]/g, '');
  return digits.length >= 2 ? `tel:${digits}` : null;
}

export function createHelplineEntry(name: string, contact: string): HelplineEntry | null {
  const cleanName = name.trim();
  const cleanContact = contact.trim();
  if (!cleanName || !cleanContact) return null;

  const kind = detectContactKind(cleanContact);
  if (kind === 'link') {
    try {
      const parsed = new URL(cleanContact);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    } catch {
      return null;
    }
  } else {
    const digits = cleanContact.replace(/[^\d+]/g, '');
    if (digits.length < 3) return null;
  }

  const parsed = HelplineEntrySchema.safeParse({
    id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    contact: cleanContact,
    kind,
  });

  return parsed.success ? parsed.data : null;
}
