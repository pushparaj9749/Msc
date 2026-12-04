import type { CSSProperties } from 'react';

/** Hand-coded icon set — no icon packs, every path drawn here. */
const P: Record<string, JSX.Element> = {
  play: <path d="M8 5.2v13.6L19 12 8 5.2Z" fill="currentColor" stroke="none" />,
  pause: (
    <>
      <rect x="7" y="5" width="3.6" height="14" rx="1.3" fill="currentColor" stroke="none" />
      <rect x="13.4" y="5" width="3.6" height="14" rx="1.3" fill="currentColor" stroke="none" />
    </>
  ),
  next: (
    <>
      <path d="M6 5.5v13L15 12 6 5.5Z" fill="currentColor" stroke="none" />
      <rect x="16.4" y="5.5" width="2.6" height="13" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  prev: (
    <>
      <path d="M18 5.5v13L9 12l9-6.5Z" fill="currentColor" stroke="none" />
      <rect x="5" y="5.5" width="2.6" height="13" rx="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  search: (
    <>
      <circle cx="10.6" cy="10.6" r="6" />
      <path d="M15.2 15.2 20 20" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.7-7.5-9.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 3.1C19.5 15.3 12 20 12 20Z" />,
  volume: (
    <>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6" />
      <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4z" />
      <path d="m16 9.5 5 5m0-5-5 5" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M18.4 5.6l-1.7 1.7M7.3 16.7l-1.7 1.7" />
    </>
  ),
  home: <path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1v-9.5Z" />,
  library: (
    <>
      <rect x="4" y="4" width="4" height="16" rx="1.4" />
      <rect x="10" y="4" width="4" height="16" rx="1.4" />
      <path d="m17 5.4 3.4 12.6" />
    </>
  ),
  tools: <path d="M14.5 6.5a4 4 0 0 0 5 5L21 21H3l8.5-8.5a4 4 0 0 1 3-6Z" />,
  shuffle: (
    <>
      <path d="M4 7h4l8 10h4M4 17h4l2-2.5M14 9.5 16 7h4" />
      <path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5l2.5 2.5-2.5 2.5" />
    </>
  ),
  repeat: (
    <>
      <path d="M6 9V7.5A2.5 2.5 0 0 1 8.5 5H17l-2.5-2.5M18 15v1.5A2.5 2.5 0 0 1 15.5 19H7l2.5 2.5" />
    </>
  ),
  repeat1: (
    <>
      <path d="M6 9V7.5A2.5 2.5 0 0 1 8.5 5H17l-2.5-2.5M18 15v1.5A2.5 2.5 0 0 1 15.5 19H7l2.5 2.5" />
      <path d="M11.4 13.6 12.6 13v4" strokeLinecap="round" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" />
    </>
  ),
  timer: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 10v3.8l2.4 1.6M9.5 2.5h5" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 2.2H4.4L6 16.5Z" />
      <path d="M10 20.6a2.3 2.3 0 0 0 4 0" />
    </>
  ),
  battery: (
    <>
      <rect x="2.5" y="8" width="16" height="8" rx="2.2" />
      <path d="M21 10.6v2.8" strokeLinecap="round" />
      <path d="M6 10.6v2.8M9.4 10.6v2.8M12.8 10.6v2.8" opacity=".55" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 20 6v6.2c0 4.4-3.3 7.2-8 8.8-4.7-1.6-8-4.4-8-8.8V6l8-3Z" />
      <path d="M8.8 12.2l2.3 2.3 4.1-4.4" />
    </>
  ),
  cloudRain: (
    <>
      <path d="M7 14.5a4 4 0 0 1 .6-8A5.2 5.2 0 0 1 17.6 8a3.3 3.3 0 0 1 .6 6.5" />
      <path d="M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3" />
    </>
  ),
  wave: <path d="M3 12c2 0 2-6 4-6s2 12 4 12 2-9 4-9 2 5 3.5 5H21" />,
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.3" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <path d="M16 5.6a3.3 3.3 0 0 1 0 5.8M17.5 14.6A6 6 0 0 1 21 20" />
    </>
  ),
  phone: (
    <>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 5.5h3" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.8" fill="currentColor" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Z" />
      <path d="M8 7.5h8M8 11h5" />
    </>
  ),
  disc: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 3.5v3M12 17.5v3" opacity=".4" />
    </>
  ),
  car: (
    <>
      <path d="M4 16v-3.2L6 8h12l2 4.8V16" />
      <path d="M3 16h18v2.5h-3V16M6 18.5H3V16" />
      <circle cx="7.5" cy="16" r="1.4" />
      <circle cx="16.5" cy="16" r="1.4" />
    </>
  ),
  history: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
      <path d="M3.2 4.5v4h4" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  gamepad: (
    <>
      <path d="M7.5 7.5h9a5 5 0 0 1 4.8 6.4l-.5 2a2.6 2.6 0 0 1-4.5 1l-1.2-1.4h-6l-1.2 1.4a2.6 2.6 0 0 1-4.5-1l-.5-2A5 5 0 0 1 7.5 7.5Z" />
      <path d="M8.5 11v2.5M7.2 12.2h2.6M15.5 11.6h.1M17 13.2h.1" strokeLinecap="round" />
    </>
  ),
  mic: (
    <>
      <rect x="9" y="2.5" width="6" height="10" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 2-2s-.8-2-.8-3 .8-1.8 2-1.8h1.6a3.7 3.7 0 0 0 3.7-3.7C20.5 6 16.7 3.5 12 3.5Z" />
      <circle cx="8" cy="9" r="1.1" fill="currentColor" />
      <circle cx="12" cy="7" r="1.1" fill="currentColor" />
      <circle cx="8" cy="14" r="1.1" fill="currentColor" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 8h10M18 8h2M4 16h4M12 16h8" />
      <circle cx="16" cy="8" r="2" />
      <circle cx="10" cy="16" r="2" />
    </>
  ),
  cube: (
    <>
      <path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </>
  ),
  text: <path d="M5 6.5V5h14v1.5M12 5v14M9 19h6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  sparkles: (
    <>
      <path d="M12 3.5 13.6 8 18 9.6 13.6 11.2 12 15.7 10.4 11.2 6 9.6 10.4 8 12 3.5Z" />
      <path d="M18 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </>
  ),
  download: <path d="M12 4v10m0 0 3.5-3.5M12 14 8.5 10.5M5 17.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1.5" />,
  upload: <path d="M12 16V6m0 0 3.5 3.5M12 6 8.5 9.5M5 17.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-1.5" />,
  flame: <path d="M12 21c3.6 0 6-2.3 6-5.3 0-4-3.4-5.3-4.2-9.7-2 1.3-2.6 3-2.6 4.6C11.2 8.5 9 7 9 7c-.6 2-3 3.3-3 8.7C6 18.7 8.4 21 12 21Z" />,
  spinner: <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" />,
};

export function Icon({
  name,
  size = 20,
  className = '',
  style,
  strokeWidth = 1.7,
}: {
  name: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {P[name] ?? P.sparkles}
    </svg>
  );
}
