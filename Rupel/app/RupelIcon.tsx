// Rûpel icon set — 24x24 grid, round strokes, one accent element per icon.
// The main stroke follows the text colour (currentColor); the accent follows --ri-a
// (logo orange #B45309, defined in globals.css). `active` turns the whole icon into the accent colour.
import React from 'react';

const RUPEL_ICONS = {
  menu: "<path d=\"M4 7h16\"/><path d=\"M4 12h16\"/><path class=\"ri-a\" d=\"M4 17h9\"/>",
  search: "<circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\"/><path class=\"ri-a\" d=\"m15.5 15.5 5 5\"/>",
  bell: "<path d=\"M6 10a6 6 0 0 1 12 0c0 5.2 2 6.6 2 6.6H4S6 15.2 6 10Z\"/><path class=\"ri-a\" d=\"M10 20a2 2 0 0 0 4 0\"/>",
  home: "<path d=\"m3.5 11.5 8.5-7.5 8.5 7.5\"/><path d=\"M6 10v8.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V10\"/><path class=\"ri-a\" d=\"M10 20v-4.5a2 2 0 0 1 4 0V20\"/>",
  explore: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path class=\"ri-a\" d=\"m15.5 8.5-2 5-5 2 2-5Z\"/>",
  user: "<circle cx=\"12\" cy=\"8\" r=\"3.8\"/><path d=\"M5 20c0-3.7 3.1-6 7-6s7 2.3 7 6\"/>",
  account: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle class=\"ri-a\" cx=\"12\" cy=\"10\" r=\"3\"/><path d=\"M6.5 18.2c1.2-2 3.2-3 5.5-3s4.3 1 5.5 3\"/>",
  newpost: "<path d=\"M4 20h4.5L19.2 9.3a2.1 2.1 0 0 0-3-3L5.5 17Z\"/><path class=\"ri-a\" d=\"M12.5 20H20\"/>",
  bookmark: "<path d=\"M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z\"/><path class=\"ri-a\" d=\"M10 9h4\"/>",
  invite: "<circle class=\"ri-a\" cx=\"6\" cy=\"12\" r=\"2.5\"/><circle cx=\"18\" cy=\"6\" r=\"2.5\"/><circle cx=\"18\" cy=\"18\" r=\"2.5\"/><path d=\"m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6\"/>",
  komele: "<circle cx=\"9\" cy=\"8.5\" r=\"3\"/><path d=\"M3.5 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5\"/><circle class=\"ri-a\" cx=\"17\" cy=\"9\" r=\"2.3\"/><path class=\"ri-a\" d=\"M17 14c2.4 0 4 1.6 4 4\"/>",
  settings: "<path d=\"M4 8h8M18 8h2M4 16h2M12 16h8\"/><circle class=\"ri-a\" cx=\"15\" cy=\"8\" r=\"2.5\"/><circle class=\"ri-a\" cx=\"9\" cy=\"16\" r=\"2.5\"/>",
  alphabet: "<path d=\"M3 18 7.5 6 12 18M4.8 14h5.4\"/><path d=\"M14 10.5c0 4.8 7 4.8 7 0\"/><path class=\"ri-a\" d=\"M17.5 18.5h.01\" stroke-width=\"3\"/>",
  filter: "<path d=\"M4 5h16l-6 7v5.5L10 20v-8Z\"/><path class=\"ri-a\" d=\"M8 5h8\"/>",
  block: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path class=\"ri-a\" d=\"m6 6 12 12\"/>",
  sun: "<circle class=\"ri-a\" cx=\"12\" cy=\"12\" r=\"3.8\"/><path d=\"M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M5.6 18.4l1.5-1.5M16.9 7.1l1.5-1.5\"/>",
  logout: "<path d=\"M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4\"/><path class=\"ri-a\" d=\"M15 8l4 4-4 4M19 12H9.5\"/>",
  pin: "<path d=\"M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z\"/><circle class=\"ri-a\" cx=\"12\" cy=\"10\" r=\"2.3\"/>",
  calendar: "<rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"3\"/><path d=\"M4 10h16M8 3v4M16 3v4\"/><circle class=\"ri-a\" cx=\"8.5\" cy=\"14.5\" r=\"1\" fill=\"currentColor\"/>",
  flame: "<path d=\"M12 3c0 3-5 5.5-5 10a5 5 0 0 0 10 0c0-2.2-1-3.8-2-5-.5 1.5-1.5 2.2-2.5 2.5C12.5 8 13 5.5 12 3Z\"/><path class=\"ri-a\" d=\"M12 19a2 2 0 0 1-2-2c0-1.2 1-1.8 2-3 1 1.2 2 1.8 2 3a2 2 0 0 1-2 2Z\"/>",
  friend: "<circle cx=\"9\" cy=\"12\" r=\"5\"/><circle cx=\"15\" cy=\"12\" r=\"5\"/><path class=\"ri-a\" d=\"M12 8a5 5 0 0 1 0 8 5 5 0 0 1 0-8Z\"/>",
  flag: "<path class=\"ri-a\" d=\"M5 21V4\"/><path d=\"M5 5h11.5l-2.3 3.5 2.3 3.5H5\"/>",
  mail: "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><path class=\"ri-a\" d=\"m4 8.5 8 5.5 8-5.5\"/>",
  image: "<rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"3\"/><circle class=\"ri-a\" cx=\"9\" cy=\"10\" r=\"1.7\"/><path d=\"m4 17 5-5 4 4 2.5-2.5L20 17\"/>",
  music: "<path d=\"M9 18V6l10-2v12\"/><circle cx=\"6.5\" cy=\"18\" r=\"2.5\"/><circle class=\"ri-a\" cx=\"16.5\" cy=\"16\" r=\"2.5\"/>",
  mic: "<rect x=\"9\" y=\"3\" width=\"6\" height=\"11\" rx=\"3\"/><path d=\"M5.5 11a6.5 6.5 0 0 0 13 0\"/><path class=\"ri-a\" d=\"M12 17.5V21\"/>",
  quote: "<path d=\"M10.5 5.5C6 6.5 3.5 9.5 3.5 14v5h7v-7H7c.2-2 1.3-3.3 3.5-3.8Z\"/><path class=\"ri-a\" d=\"M20.5 5.5C16 6.5 13.5 9.5 13.5 14v5h7v-7H17c.2-2 1.3-3.3 3.5-3.8Z\"/>",
  sticker: "<path d=\"M20 12V8a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h4\"/><path class=\"ri-a\" d=\"m20 12-8 8v-4a4 4 0 0 1 4-4Z\"/><path d=\"M9 10h.01M14 10h.01\"/>",
  repost: "<path d=\"m17 3 3 3-3 3\"/><path d=\"M4 11V9a3 3 0 0 1 3-3h13\"/><path d=\"m7 21-3-3 3-3\"/><path d=\"M20 13v2a3 3 0 0 1-3 3H4\"/><circle class=\"ri-a\" cx=\"12\" cy=\"12\" r=\".6\" fill=\"currentColor\"/>",
  poll: "<path d=\"M6 20v-7M18 20V9\"/><path class=\"ri-a\" d=\"M12 20V5\"/>",
  heart: "<path d=\"M12 20s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z\"/>",
  comment: "<path d=\"M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z\"/><path class=\"ri-a\" d=\"M8 10h8M8 13h5\"/>",
  send: "<path d=\"M21 3 3 10.5l7 3 3 7.5Z\"/><path class=\"ri-a\" d=\"m10 13.5 4-4\"/>",
  close: "<path d=\"m6 6 12 12M18 6 6 18\"/>",
  check: "<path d=\"m5 12.5 4.5 4.5L19 7.5\"/>",
  trash: "<path d=\"M4 7h16M9 7V4.5h6V7\"/><path d=\"M6.5 7l.8 12.2a1 1 0 0 0 1 .8h7.4a1 1 0 0 0 1-.8L17.5 7\"/><path class=\"ri-a\" d=\"M10 11v5M14 11v5\"/>",
  back: "<path d=\"M19 12H5\"/><path class=\"ri-a\" d=\"m11 6-6 6 6 6\"/>",
  moon: "<path d=\"M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z\"/><path class=\"ri-a\" d=\"M17 4v3M15.5 5.5h3\"/>",
  phone: "<rect x=\"7\" y=\"3\" width=\"10\" height=\"18\" rx=\"3\"/><path class=\"ri-a\" d=\"M11 18h2\"/>",
  shield: "<path d=\"M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6Z\"/><path class=\"ri-a\" d=\"m9 12 2.2 2.2L15 10\"/>",
  help: "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9.5 9.5a2.5 2.5 0 0 1 5 .3c0 1.7-2.5 2-2.5 3.7\"/><path class=\"ri-a\" d=\"M12 17h.01\" stroke-width=\"2.5\"/>",
} as const;

export type RupelIconName = keyof typeof RUPEL_ICONS;

export function RIcon({
  name,
  className = 'w-5 h-5',
  active = false,
  sw = 1.75,
}: {
  name: RupelIconName;
  className?: string;
  active?: boolean;
  sw?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke={active ? 'var(--ri-a, #B45309)' : 'currentColor'}
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ri${active ? ' ri-on' : ''} ${className}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: RUPEL_ICONS[name] }}
    />
  );
}
