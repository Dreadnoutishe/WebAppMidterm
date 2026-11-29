import { request } from './api.js';
import * as dialogs from './dialogs.js';
import { errorState, icon, loading, number, safe } from './ui.js';
import * as views from './views.js';

const $ = (selector) => document.querySelector(selector);
const main = $('#main');
const dialog = $('#dialog');
const dialogContent = $('#dialog-content');
const storageKey = 'mars-operator-session';
const protectedRoutes = new Set(views.navigation.slice(1).map(item => item.path));
const accountRoutes = new Set(['/login', '/signup']);
const resourcePaths = { mission: '/missions', asset: '/fleet', colony: '/colonies' };

let session = readSession();
let user = null;
let verifyingSession = false;
let loginNotice = '';
let expiryTimer;
let toastTimer;
let pageRevision = 0;
let dialogRevision = 0;
let dialogRecord;
let selectedColony;
let filter = 'all';
let data = {};

function readSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (typeof saved?.token === 'string' && Number.isFinite(saved.expiresAt) && saved.expiresAt > Date.now()) return saved;
    sessionStorage.removeItem(storageKey);
  } catch { /* The session can still be kept in memory if storage is unavailable. */ }
  return null;
}

function saveSession(payload) {
  user = payload.user;
  session = { token: payload.access_token, expiresAt: Date.now() + payload.expires_in * 1000 };
  try { sessionStorage.setItem(storageKey, JSON.stringify(session)); } catch { /* Memory fallback. */ }
  scheduleExpiry();
}

function scheduleExpiry() {
  clearTimeout(expiryTimer);
  expiryTimer = setTimeout(() => endSession('Your session expired. Sign in again.'), Math.max(0, session.expiresAt - Date.now()));
}

function endSession(notice = '') {
  clearTimeout(expiryTimer);
  try { sessionStorage.removeItem(storageKey); } catch { /* Memory fallback. */ }
  const current = route();
  session = null;
  user = null;
  data = {};
  selectedColony = undefined;
  filter = 'all';
  loginNotice = notice;
  if (notice && protectedRoutes.has(current)) {
    go(loginPath(current), { replace: true });
  } else {
    go('/', { replace: true });
    if (notice) toast(notice, true);
  }
}

async function api(path, method = 'GET', body, authenticate = true) {
  const token = authenticate ? session?.token : undefined;
  try {
    return await request(path, { method, body, token });
  } catch (error) {
    if (token && error.status === 401 && session?.token === token) endSession(error.message);
    throw error;
  }
}

function route() {
  return location.pathname.replace(/\/+$/, '') || '/';
}

function nextRoute() {
  const path = new URLSearchParams(location.search).get('next');
  return protectedRoutes.has(path) ? path : '';
}

function loginPath(path) {
  return `/login?next=${encodeURIComponent(path)}`;
}

function go(path, { replace = false } = {}) {
  if (location.pathname + location.search !== path) {
    history[replace ? 'replaceState' : 'pushState'](null, '', path);
  }
  closeDialog();
  window.scrollTo(0, 0);
  void showRoute(true);
}

function showShell(path) {
  const label = views.navigation.find(item => item.path === path)?.label
    || ({ '/login': 'Sign in', '/signup': 'Create account' }[path] ?? 'Page unavailable');
  const avatar = user ? safe(user.username[0].toUpperCase()) : '';
  $('#breadcrumb').innerHTML = `<span>Workspace</span><span class="breadcrumb-divider">/</span><strong>${label}</strong>`;
  $('#navigation').innerHTML = views.navigation.map(item =>
    `<a class="nav-link${path === item.path ? ' current' : ''}" href="${item.path}" aria-label="${item.label}" data-route${path === item.path ? ' aria-current="page"' : ''}>${icon(item.icon, 19)}<span class="nav-full">${item.label}</span><span class="nav-compact">${item.compact || item.label}</span>${!user && protectedRoutes.has(item.path) ? `<span class="nav-lock">${icon('lock', 14)}</span>` : ''}</a>`
  ).join('');
  $('#sidebar-account').innerHTML = user ? `
    <a href="/profile" data-route class="account-link"><span class="avatar">${avatar}</span><span><strong>${safe(user.username)}</strong><small>Operator</small></span></a>
    <button class="icon-button" data-action="sign-out" aria-label="Sign out">${icon('logout', 19)}</button>` : `
    <span class="avatar guest-avatar">${icon('profile', 18)}</span><span><strong>Guest session</strong><small>Public access</small></span>`;
  $('#topbar-account').innerHTML = user
    ? `<a href="/profile" class="avatar topbar-avatar" data-route aria-label="Open profile">${avatar}</a>`
    : '<a class="button secondary compact topbar-signin" href="/login" data-route>Sign in</a>';
  document.title = path === '/' ? 'Mars Mission Control' : `${label} · Mars Mission Control`;
}

async function checkConnection() {
  const status = $('#connection');
  try {
    await api('/health', 'GET', undefined, false);
    status.className = 'connection online';
    status.textContent = 'API online';
  } catch {
    status.className = 'connection offline';
    status.textContent = 'API unavailable';
  }
}

function show(content, busy = false) {
  main.setAttribute('aria-busy', String(busy));
  main.innerHTML = content;
}

function renderWorkspace(path) {
  if (path === '/operations') show(views.operations(data.colonies, selectedColony, data.missions, data.fleet, filter));
  if (path === '/fleet') show(views.fleetRegistry(data.colonies, selectedColony, data.fleet));
  if (path === '/colonies') show(views.colonyNetwork(data.colonies));
}

async function showRoute(focus = false) {
  const revision = ++pageRevision;
  const path = route();
  if (protectedRoutes.has(path) && !user && !session) {
    go(loginPath(path), { replace: true });
    return;
  }
  if (accountRoutes.has(path) && user) {
    go(nextRoute() || '/operations', { replace: true });
    return;
  }

  showShell(path);
  if (focus) main.focus({ preventScroll: true });

  if (accountRoutes.has(path)) {
    show(views.authPage(path === '/signup', nextRoute(), loginNotice));
    return;
  }
  if (protectedRoutes.has(path) && !user) {
    if (verifyingSession) show(loading('Verifying operator session…'), true);
    else show(errorState('Could not verify your session. Reconnect to view this workspace.', 'restore-session'));
    return;
  }

  if (path === '/') {
    show(views.overview(user, null, { pending: true }));
    try {
      const report = await api('/colony', 'GET', undefined, false);
      if (revision === pageRevision) show(views.overview(user, report));
    } catch (error) {
      if (revision === pageRevision) show(views.overview(user, null, { error: error.status === 404 ? '' : error.message }));
    }
    return;
  }

  if (!protectedRoutes.has(path)) {
    show('<div class="state-box"><h1 id="page-title">Page unavailable</h1><a class="button secondary" href="/" data-route>Return to overview</a></div>');
    return;
  }

  show(loading(), true);
  try {
    if (path === '/profile') {
      const profile = await api('/auth/me');
      if (revision !== pageRevision) return;
      user = profile;
      showShell(path);
      show(views.profilePage(user));
      return;
    }
    const [colonies, fleet, missions] = await Promise.all([
      api('/colonies'),
      path === '/colonies' ? [] : api('/fleet'),
      path === '/operations' ? api('/missions') : [],
    ]);
    if (revision !== pageRevision) return;
    data = { colonies, fleet, missions };
    if (!colonies.some(colony => colony.id === selectedColony)) selectedColony = colonies[0]?.id;
    renderWorkspace(path);
  } catch (error) {
    if (revision === pageRevision) show(errorState(error.message));
  }
}

async function restoreSession() {
  if (!session) return showRoute();
  if (verifyingSession) return;
  const token = session.token;
  const revision = ++pageRevision;
  verifyingSession = true;
  show(loading('Verifying operator session…'), true);
  try {
    const profile = await api('/auth/me');
    if (session?.token !== token) return;
    user = profile;
    scheduleExpiry();
  } catch { /* The route guard handles a failed verification. */ }
  finally { verifyingSession = false; }
  if (session?.token === token && (user || revision === pageRevision || protectedRoutes.has(route()))) return showRoute();
}

function toast(message, error = false) {
  const box = $('#toast');
  clearTimeout(toastTimer);
  box.classList.toggle('error', error);
  box.textContent = message;
  box.hidden = false;
  toastTimer = setTimeout(() => { box.hidden = true; }, 5500);
}

function openDialog(content, record = null) {
  dialogRecord = record;
  const revision = ++dialogRevision;
  dialogContent.innerHTML = content;
  if (!dialog.open) dialog.showModal();
  (dialogContent.querySelector('[data-focus]') || $('#dialog-title'))?.focus();
  return revision;
}

function closeDialog() {
  dialogRevision += 1;
  dialogRecord = null;
  if (dialog.open) dialog.close();
}

const findColony = (id = selectedColony) => data.colonies?.find(colony => colony.id === id);

async function viewRecord(type, id) {
  const revision = openDialog(dialogs.dialogFrame('Loading record', loading('Reading record…')));
  try {
    const record = await api(`${resourcePaths[type]}/${id}`);
    if (revision !== dialogRevision || !dialog.open) return;
    const colony = findColony(record.colony_id);
    const content = {
      mission: () => dialogs.missionDetail(record, colony, data.fleet),
      asset: () => dialogs.assetDetail(record, colony),
      colony: () => dialogs.colonyDetail(record),
    }[type]();
    openDialog(content, record);
  } catch (error) {
    if (revision === dialogRevision && dialog.open) {
      openDialog(dialogs.dialogFrame('Could not open record', `<p class="form-message error">${safe(error.message)}</p>`));
    }
  }
}

function confirmMission(action) {
  const mission = dialogRecord;
  const options = {
    launch: ['Launch mission', `Launching ${mission.title} uses ${number(mission.energy_cost)} EU and deploys its assigned fleet.`, false],
    complete: ['Complete mission', `Completing ${mission.title} returns its equipment and awards ${number(mission.reward_credits)} CR to the colony.`, false],
    cancel: ['Cancel mission', `Cancel ${mission.title} and keep the record in the mission archive.`, true],
  };
  const [label, description, destructive] = options[action];
  openDialog(dialogs.confirmDialog(label, description, action, mission.id, label, destructive));
}

function confirmDelete(type) {
  const record = dialogRecord;
  const label = { mission: 'mission', asset: 'asset', colony: 'colony' }[type];
  const description = type === 'colony'
    ? `Close ${record.name} and remove its resource ledger. The colony must have no missions or assets.`
    : `Permanently delete ${record.title || record.name}.`;
  openDialog(dialogs.confirmDialog(`Delete ${label}`, description, `delete-${type}`, record.id, `Delete ${label}`, true));
}

function setMessage(box, message, error = false) {
  box.textContent = message;
  box.hidden = !message;
  box.classList.toggle('error', error);
}

async function changeAssetService(control) {
  const { id, status } = dialogRecord;
  const next = status === 'ready' ? 'maintenance' : 'ready';
  const revision = dialogRevision;
  const currentPage = pageRevision;
  control.disabled = true;
  try {
    await api(`/fleet/${id}`, 'PATCH', { status: next });
    if (currentPage !== pageRevision) return;
    if (revision === dialogRevision) closeDialog();
    toast(next === 'ready' ? 'Asset returned to service.' : 'Asset sent to maintenance.');
    void showRoute();
  } catch (error) {
    if (revision === dialogRevision && dialog.open) setMessage(dialogContent.querySelector('[data-message]'), error.message, true);
  } finally {
    control.disabled = false;
  }
}

const clickActions = {
  retry: () => { void checkConnection(); return showRoute(); },
  'restore-session': restoreSession,
  'sign-out': () => endSession(),
  close: closeDialog,
  'new-mission': () => openDialog(dialogs.missionForm(findColony(), data.fleet)),
  'new-asset': () => openDialog(dialogs.assetForm(findColony())),
  'new-colony': () => openDialog(dialogs.colonyForm()),
  'view-mission': (button) => viewRecord('mission', Number(button.dataset.id)),
  'view-asset': (button) => viewRecord('asset', Number(button.dataset.id)),
  'view-colony': (button) => viewRecord('colony', Number(button.dataset.id)),
  'edit-mission': () => openDialog(dialogs.missionForm(findColony(dialogRecord.colony_id), data.fleet, dialogRecord)),
  'edit-asset': () => openDialog(dialogs.assetForm(findColony(dialogRecord.colony_id), dialogRecord)),
  'edit-colony': () => openDialog(dialogs.colonyForm(dialogRecord)),
  'confirm-launch': () => confirmMission('launch'),
  'confirm-complete': () => confirmMission('complete'),
  'confirm-cancel': () => confirmMission('cancel'),
  'delete-mission': () => confirmDelete('mission'),
  'delete-asset': () => confirmDelete('asset'),
  'delete-colony': () => confirmDelete('colony'),
  'delete-account': () => openDialog(dialogs.deleteAccountForm()),
  'asset-service': changeAssetService,
  recharge: (button) => openDialog(dialogs.rechargeForm(dialogRecord || findColony(Number(button.dataset.id)))),
  'open-outpost': (button) => { selectedColony = Number(button.dataset.id); filter = 'all'; go('/operations'); },
};

async function saveRecord(type, id, values) {
  const body = Object.fromEntries(values);
  if (!id && type !== 'colony') body.colony_id = selectedColony;
  if (type === 'mission') {
    body.energy_cost = Number(body.energy_cost);
    body.reward_credits = Number(body.reward_credits);
    body.asset_ids = values.getAll('asset_ids').map(Number);
  }
  return api(`${resourcePaths[type]}${id ? `/${id}` : ''}`, id ? 'PUT' : 'POST', body);
}

const domainSubmissions = {
  mission: async (id, values) => {
    await saveRecord('mission', id, values);
    filter = 'all';
    return id ? 'Mission plan updated.' : 'Mission added to the board.';
  },
  asset: async (id, values) => {
    await saveRecord('asset', id, values);
    return id ? 'Asset updated.' : 'Asset registered.';
  },
  colony: async (id, values) => {
    await saveRecord('colony', id, values);
    return id ? 'Colony updated.' : 'Colony registered.';
  },
  recharge: async (id, values) => {
    await api(`/colonies/${id}/recharge`, 'POST', { amount: Number(values.get('amount')) });
    return 'Solar energy added to the reserve.';
  },
  launch: async (id) => { await api(`/missions/${id}/launch`, 'POST'); return 'Mission launched.'; },
  complete: async (id) => { await api(`/missions/${id}/complete`, 'POST'); return 'Mission completed. Credits awarded.'; },
  cancel: async (id) => { await api(`/missions/${id}/cancel`, 'POST'); return 'Mission cancelled.'; },
  'delete-mission': async (id) => { await api(`/missions/${id}`, 'DELETE'); return 'Mission deleted.'; },
  'delete-asset': async (id) => { await api(`/fleet/${id}`, 'DELETE'); return 'Asset removed.'; },
  'delete-colony': async (id) => { await api(`/colonies/${id}`, 'DELETE'); return 'Colony closed.'; },
};

async function submit(form) {
  const button = form.querySelector('button[type="submit"]');
  const message = form.querySelector('[data-message]');
  if (button.disabled) return;
  const revision = pageRevision;
  const popupRevision = dialogRevision;
  const values = new FormData(form);
  const body = Object.fromEntries(values);
  const label = button.textContent;
  button.textContent = 'Working…';
  button.disabled = true;
  setMessage(message, '');

  try {
    const type = form.dataset.form;
    if (type === 'signup' || type === 'login') {
      const payload = await api(`/auth/${type}`, 'POST', body, false);
      if (revision !== pageRevision) return;
      saveSession(payload);
      loginNotice = '';
      go(nextRoute() || '/operations', { replace: true });
    } else if (type === 'username') {
      const profile = await api('/auth/me', 'PATCH', body);
      if (revision !== pageRevision) return;
      user = profile;
      form.elements.username.value = user.username;
      $('[data-profile-name]').textContent = user.username;
      showShell('/profile');
      setMessage(message, 'Username updated.');
    } else if (type === 'password') {
      const currentToken = session?.token;
      const payload = await api('/auth/me/password', 'PATCH', body);
      if (session?.token === currentToken) saveSession(payload);
      if (revision !== pageRevision) return;
      form.reset();
      setMessage(message, 'Password updated. Other sessions were signed out.');
    } else if (type === 'delete-account') {
      const currentToken = session?.token;
      await api('/auth/me', 'DELETE', body);
      if (session?.token === currentToken && session) {
        endSession();
        toast('Operator account deleted.');
      }
    } else {
      const result = await domainSubmissions[type](form.dataset.id, values);
      if (revision !== pageRevision) return;
      if (popupRevision === dialogRevision) closeDialog();
      toast(result);
      void showRoute();
    }
  } catch (error) {
    if (form.isConnected) setMessage(message, error.message, true);
  } finally {
    button.textContent = label;
    button.disabled = false;
  }
}

document.addEventListener('click', event => {
  const link = event.target.closest('a[data-route]');
  if (link && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    go(link.getAttribute('href'));
    return;
  }

  const action = event.target.closest('[data-action]');
  if (action && !action.disabled) void clickActions[action.dataset.action]?.(action);

  const filterButton = event.target.closest('[data-filter]');
  if (filterButton) {
    filter = filterButton.dataset.filter;
    $('#board-content').innerHTML = views.missionBoard(data.missions.filter(mission => mission.colony_id === selectedColony), filter);
    $(`[data-filter="${filter}"]`).focus();
  }
});

document.addEventListener('change', event => {
  if (!event.target.matches('[data-outpost]')) return;
  selectedColony = Number(event.target.value);
  filter = 'all';
  const restoreFocus = document.activeElement === event.target;
  renderWorkspace(route());
  if (restoreFocus) $('[data-outpost]').focus();
});

document.addEventListener('submit', event => {
  if (!event.target.matches('form[data-form]')) return;
  event.preventDefault();
  void submit(event.target);
});

dialog.addEventListener('close', () => {
  if (!dialog.open) {
    dialogRevision += 1;
    dialogRecord = null;
    dialogContent.replaceChildren();
  }
});
window.addEventListener('popstate', () => { closeDialog(); void showRoute(true); });

$('#brand-icon').innerHTML = icon('orbit', 24);
showShell(route());
void checkConnection();
void restoreSession();
