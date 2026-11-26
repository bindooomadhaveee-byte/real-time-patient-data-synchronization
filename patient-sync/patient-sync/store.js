// Simple JSON-file backed store (swap for MongoDB/PostgreSQL in production)
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, 'data', 'patients.json');

let patients = [];
let audit = [];
let nextId = 1;

function load() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    patients = raw.patients || [];
    audit = raw.audit || [];
    nextId = raw.nextId || patients.length + 1;
  } catch (e) {
    patients = [
      mk('Anita Sharma', 34, 'F', 'Ward A'),
      mk('Ravi Kumar', 58, 'M', 'ICU'),
    ];
    save();
  }
}

let timer = null;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    fs.writeFileSync(FILE, JSON.stringify({ patients, audit, nextId }, null, 2));
  }, 200);
}

function mk(name, age, gender, ward) {
  return {
    id: nextId++, name, age, gender, ward,
    vitals: { heartRate: 75, spo2: 98, temperature: 36.8, systolic: 120, diastolic: 80 },
    status: 'Stable',
    version: 1,
    updatedAt: new Date().toISOString(),
  };
}

function log(action, patientId, detail) {
  audit.unshift({ time: new Date().toISOString(), action, patientId, detail });
  audit = audit.slice(0, 200);
}

function computeStatus(v) {
  if (v.spo2 < 90 || v.heartRate > 130 || v.heartRate < 40 || v.temperature > 39.5) return 'Critical';
  if (v.spo2 < 94 || v.heartRate > 110 || v.temperature > 38) return 'Warning';
  return 'Stable';
}

load();

module.exports = {
  all: () => patients,
  get: (id) => patients.find((p) => p.id === Number(id)),
  audit: () => audit,
  create({ name, age, gender, ward }) {
    const p = mk(name, Number(age), gender, ward);
    patients.push(p);
    log('CREATE', p.id, `Admitted ${p.name}`);
    save();
    return p;
  },
  // Optimistic concurrency: caller passes the version it last saw
  update(id, changes, version) {
    const p = this.get(id);
    if (!p) return { error: 'Not found', code: 404 };
    if (version !== undefined && Number(version) !== p.version)
      return { error: 'Version conflict', code: 409, current: p };
    ['name', 'age', 'gender', 'ward'].forEach((k) => {
      if (changes[k] !== undefined) p[k] = k === 'age' ? Number(changes[k]) : changes[k];
    });
    p.version++; p.updatedAt = new Date().toISOString();
    log('UPDATE', p.id, `Details updated (v${p.version})`);
    save();
    return { patient: p };
  },
  updateVitals(id, vitals) {
    const p = this.get(id);
    if (!p) return { error: 'Not found', code: 404 };
    const clean = {};
    for (const k of ['heartRate', 'spo2', 'temperature', 'systolic', 'diastolic'])
      if (vitals[k] !== undefined && !isNaN(Number(vitals[k]))) clean[k] = Number(vitals[k]);
    p.vitals = { ...p.vitals, ...clean };
    const prev = p.status;
    p.status = computeStatus(p.vitals);
    p.version++; p.updatedAt = new Date().toISOString();
    if (prev !== p.status) log('STATUS', p.id, `${p.name}: ${prev} -> ${p.status}`);
    save();
    return { patient: p };
  },
  remove(id) {
    const i = patients.findIndex((p) => p.id === Number(id));
    if (i < 0) return false;
    const [p] = patients.splice(i, 1);
    log('DELETE', p.id, `Discharged ${p.name}`);
    save();
    return true;
  },
};
