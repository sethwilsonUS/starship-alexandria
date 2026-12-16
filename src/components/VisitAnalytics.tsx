'use client';

import { useEffect } from 'react';
import { installAnalytics, visit } from '@/analytics/browser';
import { onSaveWarning } from '@/store/saveWarning';

export default function VisitAnalytics() {
  useEffect(() => {
    installAnalytics();
    const unsubscribe = onSaveWarning(visit.saveWarning);
    const visibility = () => { if (document.hidden) visit.interrupt(); };
    const restored = (event: PageTransitionEvent) => { if (event.persisted) visit.interrupt(); };
    visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pageshow', restored);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pageshow', restored);
    };
  }, []);
  return null;
}
