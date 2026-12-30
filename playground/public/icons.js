const shapes = {
  shield:
    '<path d="M12 2q4 3 9 3v6q0 7-9 11-9-4-9-11V5q5 0 9-3Z M8 12l3 3 5-6"/>',
  key: '<circle cx="8" cy="15" r="5"/><path d="m12 11 9-9m-4 4 3 3m-6 0 2 2"/>',
  user: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.3a5.6 5.6 0 0 1 5.6-5.6h1.8a5.6 5.6 0 0 1 5.6 5.6V20M16 5a3.5 3.5 0 0 1 0 6.4m2 2.6c2 .8 3.4 2.6 3.4 5.5"/>',
  web: '<rect x="2" y="4" width="20" height="16" rx="2.5"/><path d="M2 9h20M5.5 6.5h.1M8.5 6.5h.1"/>',
  mobile:
    '<rect x="5.5" y="2" width="13" height="20" rx="2.5"/><path d="M11 18.5h2M10 5h4"/>',
  app: '<rect x="2.5" y="3.5" width="19" height="7" rx="2"/><rect x="2.5" y="13.5" width="19" height="7" rx="2"/><path d="M6 7h.5M6 17h.5M16 7h2M16 17h2"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  partner:
    '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20M5 15h4"/>',
  notify:
    '<rect x="2" y="4.5" width="20" height="15" rx="2.5"/><path d="m3 6.5 7 5.1q2 1.6 4 0l7-5.1"/>',
  review:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a6 6 0 0 1 10-4M15 16l2 2 5-6"/>',
  files:
    '<path d="M2 7V5a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM2 10h20"/>',
  queue: '<path d="M7 5h14M7 12h14M7 19h14M3 5h.1M3 12h.1M3 19h.1"/>',
  worker: '<path d="m14 2-11 12h8l-1 8 11-12h-8Z"/>',
  api: '<path d="m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16"/>',
  guide: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  export:
    '<path d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  upRight: '<path d="M6 18 18 6M7 6h11v11"/>',
  sparkle:
    '<path d="M10 3c1.2 6.7 2.3 8 9 9-6.7 1-7.8 2.3-9 9-1.2-6.7-2.3-8-9-9 6.7-1 7.8-2.3 9-9ZM19 1v6m-3-3h6M20 17v4m-2-2h4"/>',
  edit: '<path d="m15 5 4 4M4 20l5-1L21 7q1-1-1-3t-3-1L5 15Z"/>',
  canvas:
    '<rect x="9" y="2" width="6" height="6" rx="1.5"/><rect x="2" y="16" width="6" height="6" rx="1.5"/><rect x="16" y="16" width="6" height="6" rx="1.5"/><path d="M12 8v4M5 16v-4h14v4"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M9 3H4a1 1 0 0 0-1 1v5M15 3h5a1 1 0 0 1 1 1v5M3 15v5a1 1 0 0 0 1 1h5M21 15v5a1 1 0 0 1-1 1h-5"/>',
  undo: '<path d="M3 10h11a6 6 0 0 1 6 6v2M8 5l-5 5 5 5"/>',
  redo: '<path d="M21 10H10a6 6 0 0 0-6 6v2M16 5l5 5-5 5"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.5 7.5M3 5v6h6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1"/>',
  cart: '<path d="M2 3h3l3.5 13h10L22 7H6.5"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  calendar:
    '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 10h18M8 2v5M16 2v5M8 14h.5M12 14h.5M16 14h.5M8 17h.5M12 17h.5"/>',
  chat: '<path d="M21 14a4 4 0 0 1-4 4H9l-6 4V6a3 3 0 0 1 3-3h11a4 4 0 0 1 4 4ZM8 9h8M8 13h4"/>',
  chip: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3m4 4h3m-3 6h3M9 19v3m6-3v3M2 9h3m-3 6h3M9 9h6v6H9Z"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
  diamond: '<path d="m2 12 10-10 10 10-10 10Z"/>',
  select: '<path d="m4 3 16 9-7 1.5L10 21Z"/>',
  hand: '<path d="M8 12V5a2 2 0 0 1 4 0v6-8a2 2 0 0 1 4 0v8-6a2 2 0 1 1 4 0v10c0 4-3 7-8 7a7 7 0 0 1-6-3l-4-7c-1-2 1.5-4 3-2l3 4"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
};
export function icon(name, size = 18) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">' +
    shapes[name] +
    "</svg>"
  );
}
