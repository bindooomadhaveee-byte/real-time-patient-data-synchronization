# Real-Time Patient Data Synchronization (Base Project)

A simple full-stack base project: any change to patient data (admit, vitals update, discharge)
is instantly pushed to every connected dashboard using WebSockets (Socket.IO).

## Tech
- Node.js + Express (REST API)
- Socket.IO (real-time sync)
- JSON file storage (`data/patients.json`) - replace with a real DB later
- Vanilla HTML/CSS/JS front end

## Run
```bash
npm install
npm start            # http://localhost:3000
npm run simulate     # (second terminal) fake bedside monitors sending vitals
```
Open the app in two browser windows and watch changes sync live.

## Structure
```
server.js      Express + Socket.IO server, REST routes, broadcasting
store.js       Data layer, status rules, audit log, version checking
simulator.js   Simulated vitals device
public/        Dashboard UI
data/          Persisted JSON data
```

## REST API
| Method | Endpoint                     | Purpose                         |
|--------|------------------------------|---------------------------------|
| GET    | /api/patients                | List patients                   |
| POST   | /api/patients                | Admit patient                   |
| PUT    | /api/patients/:id            | Update details (send `version`) |
| POST   | /api/patients/:id/vitals     | Push new vitals                 |
| DELETE | /api/patients/:id            | Discharge                       |
| GET    | /api/audit                   | Activity log                    |

## Socket events (server -> client)
`snapshot`, `patient:created`, `patient:updated`, `patient:deleted`, `audit`, `alert`, `clients`

## Key concepts
- **Snapshot on connect**: clients re-sync fully after reconnecting.
- **Optimistic concurrency**: `PUT` with stale `version` returns HTTP 409.
- **Auto status**: Stable / Warning / Critical computed from vitals; Critical triggers a live alert.

## Next steps
Authentication (JWT), role-based access, a real database, HTTPS, HIPAA-style encryption and audit.
> Demo only - not for real patient data.
