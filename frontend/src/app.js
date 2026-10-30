import { request } from './api.js';

const $ = selector => document.querySelector(selector);
const form = $('#mission-form');
const dialog = $('#mission-dialog');
let missions = [], colony = null, filter = 'all', editingId = null, busy = false;
let toastTimer;
// Treat API text as text, never executable HTML.
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function toast(message, error = false) {
  const box = $('#toast'); box.textContent = message; box.classList.toggle('error', error);
  box.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => box.hidden = true, 6000);
}

function render() {
  const search = $('#search').value.toLowerCase();
  const visible = missions.filter(m => (filter === 'all' || m.status === filter) && `${m.title} ${m.description}`.toLowerCase().includes(search));
  $('#energy').textContent = colony.energy.toLocaleString();
  $('#credits').textContent = colony.credits.toLocaleString();
  $('#energy-bar').style.width = `${colony.energy / 10}%`;
  const amount = Math.min(100, 1000 - colony.energy);
  $('#recharge').textContent = amount ? `＋ Collect ${amount} solar energy` : 'Energy storage full';
  $('#recharge').disabled = amount === 0 || busy;
  $('#active-count').textContent = missions.filter(m => m.status === 'active').length;
  $('#completed-count').textContent = missions.filter(m => m.status === 'completed').length;
  $('#mission-list').innerHTML = visible.length ? visible.map(m => `
    <article class="mission-card">
      <div class="card-top"><span class="mission-type">${escape(m.mission_type)}</span><span class="badge ${m.status}">${m.status}</span></div>
      <span class="mission-id">MISSION ${String(m.id).padStart(3,'0')}</span><h3>${escape(m.title)}</h3><p class="description">${escape(m.description || 'No additional briefing provided.')}</p>
      <div class="mission-cost"><span>↯ <b>${m.energy_cost}</b> energy</span><span>◇ <b>${m.reward_credits}</b> credits</span></div>
      <div class="card-actions">${m.status === 'planned' ? `
        <button class="primary compact" data-action="launch" data-id="${m.id}" ${colony.energy < m.energy_cost ? 'disabled title="Recharge colony energy before launch"' : ''}>Launch ↗</button>
        <button class="secondary compact" data-action="edit" data-id="${m.id}">Edit</button>
        <button class="text-button" data-action="cancel" data-id="${m.id}">Cancel</button>
        <button class="text-button danger" data-action="delete" data-id="${m.id}">Delete</button>`
        : m.status === 'active' ? `<button class="primary compact" data-action="complete" data-id="${m.id}">Complete mission ✓</button>`
        : `<span class="closed-label">${m.status === 'completed' ? '✓ Reward received · expedition complete' : 'Expedition cancelled · no energy spent'}</span>`}
      </div>
    </article>`).join('') : `<div class="empty"><span>◈</span><h3>${missions.length ? 'No matching missions' : 'Your next chapter starts here'}</h3><p>${missions.length ? 'Try another filter or search.' : 'Create your first mission to begin exploring Mars.'}</p></div>`;
  if (busy) document.querySelectorAll('[data-action]').forEach(b => b.disabled = true);
}

async function load() {
  try {
    const [nextMissions, nextColony] = await Promise.all([request('/missions'), request('/colony')]);
    missions = nextMissions; colony = nextColony; render();
    $('#connection').textContent = '● SYSTEM ONLINE'; $('#connection').className = 'online';
  } catch (error) {
    $('#connection').textContent = '● CONNECTION LOST'; $('#connection').className = 'offline';
    if (!colony) $('#mission-list').innerHTML = '<p class="empty">Unable to reach mission control. Check that the containers are running, then select Refresh.</p>';
    throw error;
  }
}

function openForm(mission = null) {
  editingId = mission?.id ?? null; form.reset(); $('#form-error').textContent = '';
  $('#form-title').textContent = mission ? 'Edit expedition' : 'New expedition';
  $('#save-mission').textContent = mission ? 'Save changes' : 'Create mission';
  if (mission) ['title','description','mission_type','energy_cost','reward_credits'].forEach(key => form.elements[key].value = mission[key]);
  dialog.showModal(); form.elements.title.focus();
}

async function mutate(operation, success) {
  if (busy) return;
  busy = true; if (colony) render();
  try {
    await operation(); toast(success);
    try { await load(); } catch { toast('Action saved, but refresh failed. Select Refresh to reconnect.', true); }
  } catch (error) { toast(error.message, true); }
  finally { busy = false; if (colony) render(); }
}

$('#new-mission').onclick = () => openForm();
$('#close-dialog').onclick = () => dialog.close();
$('#refresh').onclick = () => load().catch(error => toast(error.message, true));
$('#search').oninput = () => colony && render();
document.querySelectorAll('[data-filter]').forEach(button => button.onclick = () => {
  filter = button.dataset.filter;
  document.querySelectorAll('[data-filter]').forEach(b => { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); });
  if (colony) render();
});
$('#recharge').onclick = () => colony && mutate(() => request('/colony/recharge', 'POST', {amount: Math.min(100, 1000 - colony.energy)}), 'Solar energy added to colony storage.');
$('#mission-list').onclick = event => {
  const button = event.target.closest('[data-action]'); if (!button || busy) return;
  const id = Number(button.dataset.id), action = button.dataset.action;
  if (action === 'edit') return openForm(missions.find(m => m.id === id));
  if (['delete','cancel'].includes(action) && !confirm(`${action === 'delete' ? 'Delete' : 'Cancel'} this mission?`)) return;
  mutate(() => request(`/missions/${id}${action === 'delete' ? '' : '/' + action}`, action === 'delete' ? 'DELETE' : 'POST'), `Mission ${action === 'delete' ? 'deleted' : action === 'launch' ? 'launched' : action === 'complete' ? 'completed' : 'cancelled'}.`);
};
form.onsubmit = async event => {
  event.preventDefault(); if (busy) return;
  const values = Object.fromEntries(new FormData(form)); values.energy_cost = Number(values.energy_cost); values.reward_credits = Number(values.reward_credits);
  busy = true; $('#save-mission').disabled = true; $('#form-error').textContent = '';
  try {
    await request(editingId === null ? '/missions' : `/missions/${editingId}`, editingId === null ? 'POST' : 'PUT', values);
    dialog.close(); toast(editingId === null ? 'Mission created. Ready for launch.' : 'Mission updated.');
    try { await load(); } catch { toast('Mission saved, but refresh failed. Select Refresh to reconnect.', true); }
  } catch (error) { $('#form-error').textContent = error.message; }
  finally { busy = false; $('#save-mission').disabled = false; if (colony) render(); }
};
load().catch(error => toast(error.message, true));
