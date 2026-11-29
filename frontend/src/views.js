import { assetStatus, blank, date, errorState, icon, loading, number, progress, safe, statusBadge, titleCase } from './ui.js';

export const navigation = [
  { path: '/', label: 'Overview', icon: 'home' },
  { path: '/operations', label: 'Mission operations', compact: 'Missions', icon: 'mission' },
  { path: '/fleet', label: 'Fleet registry', compact: 'Fleet', icon: 'fleet' },
  { path: '/colonies', label: 'Colonies', icon: 'colonies' },
  { path: '/profile', label: 'Profile', icon: 'profile' },
];

export function overview(user, colony, { pending = false, error = '' } = {}) {
  let report = blank('No colonies are registered yet.');
  if (colony) {
    report = `
      <div class="report-values">
        <div><span>${icon('energy', 17)} Stored energy</span><strong>${number(colony.energy)} <small>/ 1,000</small></strong>${progress(colony.energy)}</div>
        <div><span>${icon('credits', 17)} Colony credits</span><strong>${number(colony.credits)} <small>CR</small></strong></div>
      </div>`;
  }
  if (pending) report = loading('Reading station report…');
  if (error) report = errorState(error);

  return `
    <section class="hero overview-hero" aria-labelledby="page-title">
      <div class="hero-copy">
        <p class="eyebrow">${icon('orbit', 19)} Mars colony network</p>
        <h1 id="page-title">Mars Mission<br>Control</h1>
        <p>Plan surface missions, coordinate the fleet, and keep the colonies powered.</p>
        <div class="hero-actions">${user
          ? `<a class="button primary" data-route href="/operations">${icon('mission', 18)} Open mission operations</a>`
          : `<a class="button primary" data-route href="/login">${icon('lock', 17)} Sign in to Mission Control</a>
             <a class="button ghost" data-route href="/signup">Create an account</a>`}
        </div>
      </div>
      <span class="image-caption">${icon('pin', 15)} Valles Marineris, Mars</span>
    </section>
    <div class="overview-panels">
      <section class="panel report-panel">
        <div class="report-head">
          <span class="feature-icon warm">${icon('radar', 22)}</span>
          <div><p class="metadata">Public station report</p><h2>${safe(colony?.name || 'Colony resources')}</h2></div>
        </div>
        ${report}
      </section>
      <section class="panel access-panel">
        <span class="feature-icon">${icon(user ? 'profile' : 'lock', 21)}</span>
        <h2>${user ? 'Operator profile' : 'Operator access'}</h2>
        <p>${user ? `Signed in as <strong>${safe(user.username)}</strong>.` : 'Sign in to dispatch missions, assign equipment, and recharge outposts.'}</p>
        <a class="text-link" href="${user ? '/profile' : '/signup'}" data-route>${user ? 'Manage your profile' : 'Register as an operator'}</a>
      </section>
    </div>`;
}

export function authPage(signup, next, notice) {
  const suffix = next ? `?next=${encodeURIComponent(next)}` : '';
  return `
    <section class="auth-layout" aria-labelledby="page-title">
      <div class="auth-art">
        <div><span class="feature-icon warm">${icon('orbit', 25)}</span><p class="eyebrow">Ares Outpost</p><h2>Mission Control</h2></div>
        <span class="image-caption">${icon('pin', 15)} Valles Marineris, Mars</span>
      </div>
      <div class="panel auth-panel">
        <p class="metadata">Operator access</p>
        <h1 id="page-title">${signup ? 'Create an account' : 'Welcome back'}</h1>
        <p class="intro">${safe(notice || (signup ? 'Register to join colony operations.' : 'Sign in to your Mission Control workspace.'))}</p>
        <form data-form="${signup ? 'signup' : 'login'}">
          <label>Username<input name="username" autocomplete="username" required maxlength="32"${signup ? ' minlength="3"' : ''} autocapitalize="none" spellcheck="false" placeholder="your-call-sign"></label>
          <label>Password<input name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" required maxlength="128"${signup ? ' minlength="10" aria-describedby="password-hint"' : ''}></label>
          ${signup ? '<p id="password-hint" class="form-hint">Use at least 10 characters. Usernames can contain letters, numbers, dashes, and underscores.</p>' : ''}
          <p class="form-message" data-message role="status" hidden></p>
          <button class="button primary full-width" type="submit">${signup ? 'Create account' : 'Sign in'}</button>
        </form>
        <p class="auth-switch">${signup ? 'Already registered?' : 'New operator?'} <a data-route class="text-link" href="${signup ? '/login' : '/signup'}${suffix}">${signup ? 'Sign in' : 'Create an account'}</a></p>
      </div>
    </section>`;
}

function outpostSelect(colonies, selected) {
  return `
    <label class="station-select"><span>${icon('pin', 16)} Outpost</span>
      <span class="select-wrap"><select data-outpost>
        ${colonies.map(colony => `<option value="${colony.id}"${colony.id === selected ? ' selected' : ''}>${safe(colony.name)}</option>`).join('')}
      </select>${icon('chevron', 18)}</span>
    </label>`;
}

function metric({ name, symbol, value, note, accent = '', detail = '', action = '' }) {
  return `<article class="panel metric">
    <div class="metric-label"><span class="feature-icon ${accent}">${icon(symbol, 19)}</span>${name}</div>
    <strong>${number(value)}${detail}</strong>
    <div class="metric-foot">${note}${action}</div>
  </article>`;
}

const missionStatuses = ['active', 'planned', 'completed', 'cancelled'];

export function missionBoard(missions, filter) {
  const list = missions.filter(mission => filter === 'all' || mission.status === filter)
    .sort((first, second) => missionStatuses.indexOf(first.status) - missionStatuses.indexOf(second.status) || second.id - first.id);

  return `
    <div class="filter-row" role="group" aria-label="Mission status">
      ${['all', ...missionStatuses].map(status => `<button type="button" class="filter${status === filter ? ' selected' : ''}" data-filter="${status}" aria-pressed="${status === filter}">${status === 'all' ? 'All missions' : titleCase(status)}</button>`).join('')}
    </div>
    ${list.length ? `<table class="mission-table">
      <thead><tr><th scope="col">Mission</th><th scope="col">Status</th><th scope="col">Fleet</th><th scope="col">Energy</th><th scope="col">Reward</th></tr></thead>
      <tbody>${list.map(mission => `<tr>
        <td><button class="table-name" data-action="view-mission" data-id="${mission.id}" type="button">
          <span class="mission-icon ${mission.mission_type}">${icon(mission.mission_type, 20)}</span>
          <span><strong>${safe(mission.title)}</strong><small>${titleCase(mission.mission_type)} · M-${String(mission.id).padStart(3, '0')}</small></span>
        </button></td>
        <td>${statusBadge(mission.status)}</td>
        <td data-label="Fleet">${mission.asset_ids.length ? number(mission.asset_ids.length) : 'None'}</td>
        <td data-label="Energy">${number(mission.energy_cost)} <small>EU</small></td>
        <td data-label="Reward">${number(mission.reward_credits)} <small>CR</small></td>
      </tr>`).join('')}</tbody>
    </table>` : blank(filter === 'all' ? 'No missions here yet. Create a mission to get started.' : `No ${filter} missions at this outpost.`)}`;
}

export function operations(colonies, selected, missions, fleet, filter) {
  const outpost = colonies.find(colony => colony.id === selected);
  const localMissions = missions.filter(mission => mission.colony_id === selected);
  const localFleet = fleet.filter(asset => asset.colony_id === selected);
  const ready = localFleet.filter(asset => assetStatus(asset) === 'ready').length;
  const active = localMissions.filter(mission => mission.status === 'active').length;

  return `
    <section class="hero operations-hero" aria-labelledby="page-title">
      <div class="hero-copy">
        <p class="eyebrow">${icon('orbit', 19)} Mars colony network</p>
        <h1 id="page-title">Mission operations</h1>
        <p>Dispatch surface expeditions and manage colony resources.</p>
        <div class="hero-actions">${outpost
          ? `<button class="button primary" data-action="new-mission">${icon('plus', 19)} New mission</button>`
          : '<a class="button primary" href="/colonies" data-route>Register an outpost</a>'}</div>
      </div>
      <span class="image-caption">${icon('pin', 15)} Valles Marineris, Mars</span>
    </section>
    ${outpost ? `
      <section aria-labelledby="outpost-title" class="workspace-section">
        <div class="section-heading"><div><p class="metadata">${safe(outpost.region)}</p><h2 id="outpost-title">${safe(outpost.name)}</h2></div>${outpostSelect(colonies, selected)}</div>
        <div class="metrics">
          ${metric({ name: 'Energy reserve', symbol: 'energy', value: outpost.energy, accent: 'warm', detail: '<small> / 1,000 EU</small>', note: progress(outpost.energy), action: `<button class="text-link" data-action="recharge" data-id="${outpost.id}"${outpost.energy === 1000 ? ' disabled title="The battery is full"' : ''}>Recharge</button>` })}
          ${metric({ name: 'Colony credits', symbol: 'credits', value: outpost.credits, accent: 'gold', detail: '<small> CR</small>', note: 'Available balance' })}
          ${metric({ name: 'Active missions', symbol: 'radar', value: active, accent: 'green', note: `${number(localMissions.length)} in the mission board` })}
          ${metric({ name: 'Fleet available', symbol: 'fleet', value: ready, accent: 'blue', note: `${number(localFleet.length)} registered at this outpost` })}
        </div>
      </section>
      <section class="panel board" aria-labelledby="board-title">
        <div class="section-heading board-heading"><h2 id="board-title">Mission board</h2><button class="button secondary compact" data-action="retry">${icon('refresh', 16)} Refresh</button></div>
        <div id="board-content">${missionBoard(localMissions, filter)}</div>
      </section>` : blank('Register a colony to create missions and assign equipment.')}`;
}

export function fleetRegistry(colonies, selected, fleet) {
  const localFleet = fleet.filter(asset => asset.colony_id === selected);
  return `
    <div class="page-heading">
      <div><h1 id="page-title">Fleet registry</h1><p>Register and service equipment for surface missions.</p></div>
      ${colonies.length ? `<button class="button primary" data-action="new-asset">${icon('plus', 19)} New asset</button>` : ''}
    </div>
    ${colonies.length ? `<div class="section-heading registry-toolbar"><h2>Equipment</h2>${outpostSelect(colonies, selected)}</div>` : ''}
    ${localFleet.length ? `<div class="card-grid">${localFleet.map(asset => `
      <article class="panel registry-card">
        <div class="card-top"><span class="feature-icon blue">${icon(asset.kind, 23)}</span>${statusBadge(assetStatus(asset))}</div>
        <p class="metadata">${titleCase(asset.kind)}</p><h2>${safe(asset.name)}</h2>
        <p class="card-description">${safe(asset.description || 'No equipment notes.')}</p>
        <button class="button secondary" data-action="view-asset" data-id="${asset.id}">View asset</button>
      </article>`).join('')}</div>` : blank(colonies.length ? 'No fleet assets are registered at this outpost.' : 'Register a colony before adding equipment.')}`;
}

export function colonyNetwork(colonies) {
  return `
    <div class="page-heading">
      <div><h1 id="page-title">Colonies</h1><p>Manage outposts and their energy reserves across Mars.</p></div>
      <button class="button primary" data-action="new-colony">${icon('plus', 19)} New colony</button>
    </div>
    ${colonies.length ? `<div class="card-grid">${colonies.map(colony => `
      <article class="panel registry-card colony-card">
        <div class="card-top"><span class="feature-icon warm">${icon('colonies', 23)}</span><span class="credits-label">${icon('credits', 15)} ${number(colony.credits)} CR</span></div>
        <p class="metadata">${icon('pin', 14)} ${safe(colony.region)}</p><h2>${safe(colony.name)}</h2>
        <div class="colony-energy"><span>Stored energy</span><strong>${number(colony.energy)} / 1,000 EU</strong>${progress(colony.energy)}</div>
        <div class="card-actions">
          <button class="button secondary" data-action="view-colony" data-id="${colony.id}">Manage</button>
          <button class="text-link" data-action="open-outpost" data-id="${colony.id}">Mission board</button>
        </div>
      </article>`).join('')}</div>` : blank('No colonies are registered yet.')}`;
}

export function profilePage(user) {
  return `
    <div class="page-heading"><div><h1 id="page-title">Profile</h1><p>Manage your operator identity and password.</p></div><button class="button secondary" data-action="sign-out">${icon('logout', 18)} Sign out</button></div>
    <section class="panel identity-panel" aria-label="Operator information">
      <div class="identity-name"><span class="avatar profile-avatar">${safe(user.username[0].toUpperCase())}</span><div><p class="metadata">Operator</p><h2 data-profile-name>${safe(user.username)}</h2></div></div>
      <dl class="identity-meta"><div><dt>Operator ID</dt><dd>OP-${String(user.id).padStart(3, '0')}</dd></div><div><dt>Registered</dt><dd>${date(user.created_at)}</dd></div></dl>
    </section>
    <div class="profile-grid">
      <section class="panel profile-form">
        <div class="profile-form-heading"><span class="feature-icon blue">${icon('profile', 21)}</span><h2>Update username</h2></div>
        <form data-form="username">
          <label>Username<input name="username" autocomplete="username" required minlength="3" maxlength="32" value="${safe(user.username)}" aria-describedby="username-hint"></label>
          <p class="form-hint" id="username-hint">Use 3–32 letters, numbers, dashes, or underscores.</p>
          <p class="form-message" data-message role="status" hidden></p>
          <button class="button primary" type="submit">Save username</button>
        </form>
      </section>
      <section class="panel profile-form">
        <div class="profile-form-heading"><span class="feature-icon warm">${icon('lock', 21)}</span><h2>Change password</h2></div>
        <form data-form="password">
          <label>Current password<input name="current_password" type="password" autocomplete="current-password" required maxlength="128"></label>
          <label>New password<input name="new_password" type="password" autocomplete="new-password" required minlength="10" maxlength="128" aria-describedby="new-password-hint"></label>
          <p class="form-hint" id="new-password-hint">Use at least 10 characters. Changing it signs out your other sessions.</p>
          <p class="form-message" data-message role="status" hidden></p>
          <button class="button primary" type="submit">Change password</button>
        </form>
      </section>
    </div>
    <section class="panel account-removal"><div><h2>Delete account</h2><p>Remove your operator account. Your password is required.</p></div><button class="button danger" data-action="delete-account">Delete account</button></section>`;
}
