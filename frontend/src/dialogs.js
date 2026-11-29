import { assetStatus, date, icon, number, progress, safe, statusBadge, titleCase } from './ui.js';

const message = '<p class="form-message" data-message role="status" hidden></p>';

export function dialogFrame(title, body, context = '') {
  return `
    <div class="dialog-heading">
      <div>${context ? `<p class="metadata">${safe(context)}</p>` : ''}<h2 id="dialog-title" tabindex="-1">${safe(title)}</h2></div>
      <button class="icon-button" type="button" data-action="close" aria-label="Close dialog">${icon('close', 22)}</button>
    </div>
    ${body}`;
}

function formActions(label, style = 'primary') {
  return `${message}<div class="dialog-actions"><button class="button secondary" type="button" data-action="close">Close</button><button class="button ${style}" type="submit">${label}</button></div>`;
}

function selectOptions(options, selected) {
  return options.map(option => `<option value="${option}"${selected === option ? ' selected' : ''}>${titleCase(option)}</option>`).join('');
}

function selectField(name, label, options, selected) {
  return `<label>${label}<span class="select-wrap"><select name="${name}">${selectOptions(options, selected)}</select>${icon('chevron', 18)}</span></label>`;
}

export function missionForm(colony, assets, mission) {
  const localAssets = assets.filter(asset => asset.colony_id === colony.id);
  return dialogFrame(mission ? 'Edit mission' : 'New mission', `
    <form data-form="mission"${mission ? ` data-id="${mission.id}"` : ''}>
      <label>Mission title<input data-focus name="title" required maxlength="100" value="${safe(mission?.title)}" placeholder="e.g. East basin survey"></label>
      <label>Brief<textarea name="description" rows="3" maxlength="1000" placeholder="What should this expedition accomplish?">${safe(mission?.description)}</textarea></label>
      ${selectField('mission_type', 'Mission type', ['exploration', 'mining', 'delivery'], mission?.mission_type)}
      <div class="form-row">
        <label>Energy cost (EU)<input name="energy_cost" type="number" min="1" max="1000" step="1" required value="${mission?.energy_cost ?? 40}"></label>
        <label>Reward (CR)<input name="reward_credits" type="number" min="0" max="10000" step="1" required value="${mission?.reward_credits ?? 80}"></label>
      </div>
      <fieldset class="asset-fieldset">
        <legend>Fleet assignments</legend>
        <p class="form-hint">Optional. Assigned equipment must be available at launch.</p>
        ${localAssets.length ? `<div class="asset-picker">${localAssets.map(asset => `<label class="check-row">
          <input type="checkbox" name="asset_ids" value="${asset.id}"${mission?.asset_ids.includes(asset.id) ? ' checked' : ''}>
          <span>${safe(asset.name)}</span>${statusBadge(assetStatus(asset))}
        </label>`).join('')}</div>` : '<p class="form-hint">There are no registered assets at this outpost.</p>'}
      </fieldset>
      ${formActions(mission ? 'Save mission' : 'Create mission')}
    </form>`, colony.name);
}

export function missionDetail(mission, colony, assets) {
  const assigned = assets.filter(asset => mission.asset_ids.includes(asset.id));
  return dialogFrame(mission.title, `
    <div class="detail-status">${statusBadge(mission.status)}<span>${icon(mission.mission_type, 18)} ${titleCase(mission.mission_type)}</span></div>
    <p class="detail-description">${safe(mission.description || 'No mission brief provided.')}</p>
    <dl class="detail-facts">
      <div><dt>Energy cost</dt><dd>${number(mission.energy_cost)} EU</dd></div>
      <div><dt>Reward</dt><dd>${number(mission.reward_credits)} CR</dd></div>
      <div><dt>Created</dt><dd>${date(mission.created_at)}</dd></div>
    </dl>
    <section class="detail-section"><h3>Assigned fleet</h3>
      ${assigned.length ? `<ul class="assigned-list">${assigned.map(asset => `<li>${icon(asset.kind, 18)} <span>${safe(asset.name)}</span>${statusBadge(assetStatus(asset))}</li>`).join('')}</ul>` : '<p class="form-hint">No fleet equipment assigned.</p>'}
    </section>
    ${mission.status === 'planned' ? `<div class="detail-buttons">
      <button class="button primary" data-action="confirm-launch">Launch mission</button>
      <button class="button secondary" data-action="edit-mission">${icon('edit', 17)} Edit</button>
      <button class="button secondary" data-action="confirm-cancel">Cancel mission</button>
      <button class="button danger" data-action="delete-mission">${icon('trash', 17)} Delete</button>
    </div>` : ''}
    ${mission.status === 'active' ? '<div class="detail-buttons"><button class="button primary" data-action="confirm-complete">Mark complete</button></div>' : ''}
    ${['completed', 'cancelled'].includes(mission.status) ? '<p class="form-hint record-foot">This mission is in the archive.</p>' : ''}
  `, `${colony?.name || 'Colony'} · M-${String(mission.id).padStart(3, '0')}`);
}

export function assetForm(colony, asset) {
  return dialogFrame(asset ? 'Edit fleet asset' : 'New fleet asset', `
    <form data-form="asset"${asset ? ` data-id="${asset.id}"` : ''}>
      <label>Asset name<input data-focus name="name" required maxlength="100" value="${safe(asset?.name)}" placeholder="e.g. Ridge Survey Rover"></label>
      <div class="form-row">
        ${selectField('kind', 'Equipment type', ['rover', 'drone', 'rig', 'hauler'], asset?.kind)}
        ${selectField('status', 'Service status', ['ready', 'maintenance'], asset?.status)}
      </div>
      <label>Equipment notes<textarea name="description" maxlength="1000" rows="4" placeholder="Describe the equipment and its use.">${safe(asset?.description)}</textarea></label>
      ${formActions(asset ? 'Save asset' : 'Register asset')}
    </form>`, colony.name);
}

export function assetDetail(asset, colony) {
  return dialogFrame(asset.name, `
    <div class="detail-status">${statusBadge(assetStatus(asset))}<span>${icon(asset.kind, 18)} ${titleCase(asset.kind)}</span></div>
    <p class="detail-description">${safe(asset.description || 'No equipment notes.')}</p>
    ${asset.deployed ? '<p class="form-hint">This asset returns to service after its active mission is completed.</p>' : ''}
    <div class="detail-buttons">
      <button class="button primary" data-action="edit-asset">${icon('edit', 17)} Edit asset</button>
      ${asset.deployed ? '' : `<button class="button secondary" data-action="asset-service">${asset.status === 'ready' ? 'Send to maintenance' : 'Return to service'}</button>`}
      <button class="button danger" data-action="delete-asset">${icon('trash', 17)} Delete</button>
    </div>
    ${message}`, colony?.name || 'Fleet registry');
}

export function colonyForm(colony) {
  return dialogFrame(colony ? 'Edit colony' : 'New colony', `
    <form data-form="colony"${colony ? ` data-id="${colony.id}"` : ''}>
      <label>Colony name<input data-focus name="name" required maxlength="100" value="${safe(colony?.name)}" placeholder="e.g. Meridian Station"></label>
      <label>Mars region<input name="region" required maxlength="100" value="${safe(colony?.region)}" placeholder="e.g. Meridiani Planum"></label>
      ${colony ? '' : '<p class="form-hint">New colonies start with empty reserves. Recharge the colony before launching missions.</p>'}
      ${formActions(colony ? 'Save colony' : 'Register colony')}
    </form>`);
}

export function colonyDetail(colony) {
  return dialogFrame(colony.name, `
    <dl class="detail-facts colony-facts"><div><dt>${icon('energy', 17)} Stored energy</dt><dd>${number(colony.energy)} / 1,000 EU</dd>${progress(colony.energy)}</div><div><dt>${icon('credits', 17)} Colony credits</dt><dd>${number(colony.credits)} CR</dd></div></dl>
    <div class="detail-buttons">
      <button class="button primary" data-action="recharge" data-id="${colony.id}"${colony.energy === 1000 ? ' disabled title="The battery is full"' : ''}>${icon('energy', 17)} Recharge</button>
      <button class="button secondary" data-action="edit-colony">${icon('edit', 17)} Edit colony</button>
      <button class="button danger" data-action="delete-colony">${icon('trash', 17)} Delete</button>
    </div>`, colony.region);
}

export function rechargeForm(colony) {
  const capacity = 1000 - colony.energy;
  return dialogFrame('Recharge colony', `
    <form data-form="recharge" data-id="${colony.id}">
      <p class="detail-description">${number(colony.energy)} of 1,000 EU stored. The solar array can add up to ${number(capacity)} EU.</p>
      <label>Energy to collect (EU)<input data-focus name="amount" type="number" min="1" max="${capacity}" step="1" value="${Math.min(100, capacity)}" required></label>
      ${formActions('Add solar energy')}
    </form>`, colony.name);
}

export function confirmDialog(title, description, form, id, label, destructive = false) {
  return dialogFrame(title, `
    <form data-form="${form}" data-id="${id}">
      <p class="detail-description">${safe(description)}</p>
      ${formActions(label, destructive ? 'danger' : 'primary')}
    </form>`);
}

export function deleteAccountForm() {
  return dialogFrame('Delete operator account', `
    <form data-form="delete-account">
      <p class="detail-description">Enter your current password to delete your account and end your sessions.</p>
      <label>Current password<input data-focus name="current_password" type="password" autocomplete="current-password" maxlength="128" required></label>
      ${formActions('Delete account', 'danger')}
    </form>`);
}
