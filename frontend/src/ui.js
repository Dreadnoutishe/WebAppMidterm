const paths = {
  orbit: '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-32 12 12)"/><circle cx="20.5" cy="7" r="1.25" fill="currentColor" stroke="none"/>',
  home: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  mission: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m12 9 3 3-3 3-3-3 3-3Z"/>',
  fleet: '<rect x="3.5" y="9" width="17" height="7" rx="2"/><path d="M8 9V6h6l2 3m-9 7v2m10-2v2m-8.5-5h.01m7 0h.01M4 21h16"/>',
  colonies: '<path d="M3 20h18M5 20V10l7-6 7 6v10m-10 0v-6h6v6"/><path d="M12 8v2"/>',
  profile: '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a5 5 0 0 1 5-5h5a5 5 0 0 1 5 5v2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  logout: '<path d="M13 5H5v14h8m3-10 3 3-3 3m3-3H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  energy: '<path d="M13 2 4 14h7l-1 8 10-12h-7l1-8Z"/>',
  credits: '<path d="m12 3 9 9-9 9-9-9 9-9Z"/><path d="m12 8 4 4-4 4-4-4 4-4Z"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 6-6"/>',
  refresh: '<path d="M20 7v5h-5m5 0a8 8 0 1 0-2 5.3"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  exploration: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
  mining: '<path d="m9 5 10 10m-6-8-8 12m4-14 5-1 6 6-1 5"/>',
  delivery: '<path d="m12 3 8 4v10l-8 4-8-4V7l8-4Zm-8 4 8 4 8-4m-8 4v10M8 5l8 4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  edit: '<path d="m5 16-1 4 4-1L20 7l-3-3L5 16Zm10-10 3 3"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  alert: '<path d="M12 3 2 21h20L12 3Zm0 7v4m0 3v.01"/>',
  rover: '<rect x="3" y="9" width="18" height="7" rx="2"/><path d="M8 9V5h6l2 4M6 16v3m12-3v3M3 19h18"/>',
  drone: '<path d="M3 7h6m6 0h6M6 5v4m12-4v4M6 9l4 4m8-4-4 4m-6 0h8v5H8z"/>',
  rig: '<path d="M4 20h16M9 20V5h6v15m-6-4h6m-6-7h6m-4-4V3h2v2"/>',
  hauler: '<path d="M3 7h11v10H3zm11 3h4l3 3v4h-7M7 17v2m10-2v2"/>',
};

export function icon(name, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;
}

const escapes = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const safe = (value) => String(value ?? '').replace(/[&<>"']/g, character => escapes[character]);
export const titleCase = (value) => value.charAt(0).toUpperCase() + value.slice(1);
export const number = (value) => new Intl.NumberFormat('en').format(value);
export const date = (value) => new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(value));
export const statusBadge = (status) => `<span class="status-badge ${status}"><i></i>${titleCase(status)}</span>`;
export const assetStatus = (asset) => asset.deployed ? 'deployed' : asset.status;
export const progress = (value) => `<progress value="${value}" max="1000" aria-label="Energy stored">${value} of 1,000</progress>`;

export function loading(label = 'Loading workspace…') {
  return `<div class="state-box" role="status"><span class="spinner"></span>${safe(label)}</div>`;
}

export function errorState(message, action = 'retry') {
  return `<div class="state-box" role="alert">${icon('alert', 24)}<p>${safe(message)}</p><button class="button secondary" data-action="${action}">Try again</button></div>`;
}

export function blank(message) {
  return `<div class="state-box empty">${safe(message)}</div>`;
}
