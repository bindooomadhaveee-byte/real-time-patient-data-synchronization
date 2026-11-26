// Simulates bedside monitors pushing vitals to the server (Node 18+)
const BASE = process.env.BASE || 'http://localhost:3000';
const rnd = (a, b) => +(a + Math.random() * (b - a)).toFixed(1);

async function tick() {
  const patients = await (await fetch(`${BASE}/api/patients`)).json();
  for (const p of patients) {
    const spike = Math.random() < 0.08; // occasional abnormal reading
    await fetch(`${BASE}/api/patients/${p.id}/vitals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        heartRate: Math.round(spike ? rnd(115, 140) : rnd(65, 95)),
        spo2: Math.round(spike ? rnd(86, 92) : rnd(95, 100)),
        temperature: spike ? rnd(38.1, 39.8) : rnd(36.4, 37.4),
        systolic: Math.round(rnd(110, 135)),
        diastolic: Math.round(rnd(70, 88)),
      }),
    });
  }
  console.log('Sent vitals for', patients.length, 'patients');
}
setInterval(() => tick().catch((e) => console.error(e.message)), 3000);
