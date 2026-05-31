require('dotenv').config();
const express    = require('express');
const http       = require('http');
const WebSocket  = require('ws');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const mongoose   = require('mongoose');
const rateLimit  = require('express-rate-limit');
const mqttBroker = require('./mqttBroker');

const authRoutes    = require('./routes/auth');
const patientRoutes = require('./routes/patients');
const ecgRoutes     = require('./routes/ecg');
const doctorRoutes  = require('./routes/doctors');

const app    = express();
const server = http.createServer(app);

// ─── WebSocket server (push ECG to React dashboard) ──────────────────────────
const wss = new WebSocket.Server({ server, path: '/ws' });
const wsClients = new Map();   // patientId → Set<ws>

wss.on('connection', (ws, req) => {
  const url      = new URL(req.url, 'http://localhost');
  const token    = url.searchParams.get('token');
  const patientId = url.searchParams.get('patientId');
  if (!patientId) return ws.close(4001, 'patientId required');

  if (!wsClients.has(patientId)) wsClients.set(patientId, new Set());
  wsClients.get(patientId).add(ws);

  ws.on('close', () => {
    wsClients.get(patientId)?.delete(ws);
  });
});

// Export so MQTT broker can push data into WS clients
app.locals.wsClients = wsClients;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || '*', credentials: true }));
app.use(express.json({ limit: '50kb' }));
app.use(morgan('combined'));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
app.use('/api/', limiter);

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/auth',     authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/ecg',      ecgRoutes);
app.use('/api/doctors',  doctorRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date() }));

// ─── Error handler ───────────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

// ─── DB + Boot ────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('[DB] MongoDB connected');
    mqttBroker.start(app);    // start embedded MQTT broker
    server.listen(PORT, () => console.log(`[API] Listening on :${PORT}`));
  })
  .catch(err => { console.error('[DB] Connection failed:', err); process.exit(1); });
