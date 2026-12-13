'use client';
import { useEffect } from 'react';

// People who open a shared post link land in the app on that post; link-preview bots read the page's meta tags instead.
export default function RedirectToApp({ to }: { to: string }) {
  useEffect(() => {
    try {
      window.location.replace(to);
    } catch {}
  }, [to]);
  return null;
}
