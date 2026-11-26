const socket = io();
const state = new Map();
const $ = (s) => document.querySelector(s);

socket.on('connect', () => setConn(true));
socket.on('disconnect', () => setConn(false));
socket.on('clients', (n) => ($('#clients').textContent = `${n} client${n === 1 ? '' : 's'}`));

// Full state on (re)connect => automatic re-sync after network drops
socket.on('snapshot', ({ patients, audit }) => {
  state.clear();
  patients.forEach((p) => state.set(p.id, p));
  render();
  $('#log').innerHTML = '';
  audit.reverse().forEach(addLog);
});
socket.on('patient:created', (p) => { state.set(p.id, p); render(); });
socket.on('patient:updated', (p) => { state.set(p.id, p); render(p.id); });
socket.on('patient:deleted', ({ id }) => { state.delete(id); render(); });
socket.on('audit', addLog);
socket.on('alert', ({ name }) => {
  const bar = $('#alertBar');
  bar.textContent = `🚨 CRITICAL: ${name} needs immediate attention`;
  bar.classList.remove('hidden');
  setTimeout(() => bar.classList.add('hidden'), 6000);
});

function setConn(on) {
  const c = $('#conn');
  c.textContent = on ? 'Live' : 'Offline';
  c.className = 'pill ' + (on ? 'on' : 'off');
}

function render(flashId) {
  const box = $('#patients');
  box.innerHTML = '';
  [...state.values()].sort((a, b) => a.id - b.id).forEach((p) => {
    const v = p.vitals;
    const el = document.createElement('div');
    el.className = `card ${p.status}` + (p.id === flashId ? ' flash' : '');
    el.innerHTML = `
      <span class="badge">${p.status}</span>
      <h3>${esc(p.name)}</h3>
      <div class="meta">#${p.id} · ${p.age}y · ${esc(p.gender)} · ${esc(p.ward)}</div>
      <div class="vitals">
        <div>❤️ HR<br><b>${v.heartRate}</b> bpm</div>
        <div>🫁 SpO₂<br><b>${v.spo2}</b> %</div>
        <div>🌡️ Temp<br><b>${v.temperature}</b> °C</div>
        <div>🩸 BP<br><b>${v.systolic}/${v.diastolic}</b></div>
      </div>
      <div class="meta">v${p.version} · ${new Date(p.updatedAt).toLocaleTimeString()}</div>
      <p><button onclick="editVitals(${p.id})">Update vitals</button>
         <button class="danger" onclick="discharge(${p.id})">Discharge</button></p>`;
    box.appendChild(el);
    if (p.id === flashId) setTimeout(() => el.classList.remove('flash'), 600);
  });
}

function addLog(a) {
  const li = document.createElement('li');
  li.innerHTML = `<b>${a.action}</b> ${esc(a.detail)}<small>${new Date(a.time).toLocaleTimeString()}</small>`;
  $('#log').prepend(li);
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

$('#addForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  await fetch('/api/patients', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  e.target.reset();
});

window.editVitals = async (id) => {
  const p = state.get(id);
  const hr = prompt('Heart rate (bpm)', p.vitals.heartRate); if (hr === null) return;
  const spo2 = prompt('SpO2 (%)', p.vitals.spo2); if (spo2 === null) return;
  const temp = prompt('Temperature (°C)', p.vitals.temperature); if (temp === null) return;
  await fetch(`/api/patients/${id}/vitals`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ heartRate: hr, spo2, temperature: temp }),
  });
};

window.discharge = async (id) => {
  if (confirm('Discharge this patient?')) await fetch(`/api/patients/${id}`, { method: 'DELETE' });
};
