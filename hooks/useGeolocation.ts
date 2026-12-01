'use client';

import { useCallback, useState } from 'react';

export interface GeolocationResult {
  lat: number;
  lon: number;
}

export function useGeolocation() {
  const [status, setStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const requestPosition = useCallback((): Promise<GeolocationResult | null> => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setStatus('error');
        setErrorMsg('Browser geolocation is unavailable.');
        resolve(null);
        return;
      }
      setStatus('requesting');
      setErrorMsg(null);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setStatus('granted');
          resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        },
        (err) => {
          setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'error');
          setErrorMsg(err.message || 'Location permission declined.');
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 600_000 },
      );
    });
  }, []);

  return { status, errorMsg, requestPosition };
}
