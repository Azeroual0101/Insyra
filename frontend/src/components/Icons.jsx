const paths = {
  code: (<><path d="m8 8-4 4 4 4" /><path d="m16 8 4 4-4 4" /><path d="m13.5 5-3 14" /></>),
  sparkle: (<><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="m6.3 6.3 2.4 2.4M15.3 15.3l2.4 2.4M17.7 6.3l-2.4 2.4M8.7 15.3l-2.4 2.4" /></>),
  chart: (<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>),
  sliders: (<><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>),
  upload: (<><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>),
  message: (<><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" /></>),
  table: (<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M9 4v16" /></>),
  database: (<><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>),
  check: (<path d="m5 12.5 4.5 4.5L19 7" />),
  arrow: (<path d="M5 12h14m-6-6 6 6-6 6" />),
  up: (<path d="M12 19V5m-6 6 6-6 6 6" />),
  chevron: (<path d="m6 9 6 6 6-6" />),
  info: (<><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>),
  file: (<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>),
  copy: (<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>),
  expand: (<><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" /></>),
  download: (<><path d="M12 4v11M7 11l5 5 5-5" /><path d="M4 18v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1" /></>),
  close: (<path d="M6 6l12 12M18 6 6 18" />),
  send: (<><path d="M12 19V5M6 11l6-6 6 6" /></>),
  menu: (<path d="M4 7h16M4 12h16M4 17h16" />),
  plus: (<path d="M12 5v14M5 12h14" />),
  panel: (<><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></>),
  alert: (<><path d="M12 4 2.5 20h19Z" /><path d="M12 10v4M12 17h.01" /></>),
  home: (<><path d="M4 11 12 4l8 7" /><path d="M6 10v9h12v-9" /></>),
  refresh: (<><path d="M20 11a8 8 0 0 0-14.5-4.5L3 9" /><path d="M3 3v6h6M4 13a8 8 0 0 0 14.5 4.5L21 15M15 15h6v6" /></>),
  search: (<><circle cx="11" cy="11" r="6" /><path d="m20 20-4-4" /></>),
  layers: (<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /></>),
  alertcircle: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v6M12 16.5h.01" /></>),
  clock: (<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>),
  folder: (<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />),
  nodes: (<><circle cx="6" cy="17" r="2" /><circle cx="12" cy="7" r="2" /><circle cx="18" cy="15" r="2" /><path d="m7.2 15.4 3.6-6.8M13.8 8l3 5.3M8 17.2l8-1.6" /></>),
};

export default function Icon({ name, size = 22, className = "" }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths[name] || paths.sparkle}
    </svg>
  );
}
