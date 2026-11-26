const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const store = require('./store');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static('public'));

// ---------- REST API (writes) ----------
app.get('/api/patients', (req, res) => res.json(store.all()));
app.get('/api/audit', (req, res) => res.json(store.audit()));

app.post('/api/patients', (req, res) => {
  const { name, age, gender, ward } = req.body;
  if (!name || !age) return res.status(400).json({ error: 'name and age are required' });
  const p = store.create({ name, age, gender: gender || 'U', ward: ward || 'General' });
  io.emit('patient:created', p);
  io.emit('audit', store.audit()[0]);
  res.status(201).json(p);
});

app.put('/api/patients/:id', (req, res) => {
  const r = store.update(req.params.id, req.body, req.body.version);
  if (r.error) return res.status(r.code).json(r);
  io.emit('patient:updated', r.patient);
  io.emit('audit', store.audit()[0]);
  res.json(r.patient);
});

app.post('/api/patients/:id/vitals', (req, res) => {
  const r = store.updateVitals(req.params.id, req.body);
  if (r.error) return res.status(r.code).json(r);
  io.emit('patient:updated', r.patient);
  if (r.patient.status === 'Critical') io.emit('alert', { id: r.patient.id, name: r.patient.name });
  res.json(r.patient);
});

app.delete('/api/patients/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!store.remove(id)) return res.status(404).json({ error: 'Not found' });
  io.emit('patient:deleted', { id });
  io.emit('audit', store.audit()[0]);
  res.status(204).end();
});

// ---------- WebSocket (real-time sync) ----------
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  socket.emit('snapshot', { patients: store.all(), audit: store.audit().slice(0, 30) });
  io.emit('clients', io.engine.clientsCount);
  socket.on('disconnect', () => io.emit('clients', io.engine.clientsCount));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Patient Sync running at http://localhost:${PORT}`));
