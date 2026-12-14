// Coarse description of the device/browser (no IP, no fingerprint). Only the member's own account stores it; only admins can read it.
export type ClientInfo = { platform: 'ios' | 'android' | 'desktop' | 'other'; os: string; device: string; browser: string; pwa: boolean };

export function readClientInfo(): ClientInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const touchMac = /Macintosh/.test(ua) && typeof navigator !== 'undefined' && (navigator as any).maxTouchPoints > 1;
  let platform: ClientInfo['platform'] = 'other', os = '', device = '';
  if (/iPhone|iPod/.test(ua)) { platform = 'ios'; device = 'iPhone'; }
  else if (/iPad/.test(ua) || touchMac) { platform = 'ios'; device = 'iPad'; }
  else if (/Android/.test(ua)) { platform = 'android'; }
  else if (/Windows|Macintosh|Linux|CrOS/.test(ua)) { platform = 'desktop'; }
  if (platform === 'ios') { const m = ua.match(/OS (\d+)[_.]/); os = m ? `iOS ${m[1]}` : 'iOS'; }
  else if (platform === 'android') { const m = ua.match(/Android (\d+)/); os = m ? `Android ${m[1]}` : 'Android'; }
  else if (/Windows/.test(ua)) os = 'Windows';
  else if (/Macintosh/.test(ua)) os = 'macOS';
  else if (/CrOS/.test(ua)) os = 'ChromeOS';
  else if (/Linux/.test(ua)) os = 'Linux';
  let browser = 'Other';
  if (/EdgA?\/|Edg\//.test(ua)) browser = 'Edge';
  else if (/SamsungBrowser/.test(ua)) browser = 'Samsung';
  else if (/FxiOS|Firefox/.test(ua)) browser = 'Firefox';
  else if (/OPR\/|Opera/.test(ua)) browser = 'Opera';
  else if (/CriOS|Chrome/.test(ua)) browser = 'Chrome';
  else if (/Safari/.test(ua)) browser = 'Safari';
  let pwa = false;
  try { pwa = (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (navigator as any).standalone === true; } catch {}
  return { platform, os, device, browser, pwa };
}
