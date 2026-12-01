'use client';

import dynamic from 'next/dynamic';

export const SmogFieldDynamic = dynamic(() => import('./SmogField'), {
  ssr: false,
  loading: () => null,
});
