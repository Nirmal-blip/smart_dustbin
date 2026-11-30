const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());

// -------- INCOMING REQUEST LOGGER --------
app.use((req, res, next) => {
  const time = new Date().toISOString();
  const origin = req.headers.origin || req.headers['user-agent'] || 'Unknown';
  console.log(`[${time}] ${req.method} ${req.originalUrl} | Source: ${origin}`);
  if (req.body && Object.keys(req.body).length > 0) {
    console.log('  ↳ Body:', JSON.stringify(req.body));
  }
  next();
});

const PORT = process.env.PORT || 8000;
const ESP32_TIMEOUT_MS = 12000; // 12 seconds without ESP32 heartbeat = disconnected
let lastEsp32Ping = 0;

let dustbinState = {
  binId: 'BIN-101',
  location: 'Sector 4 — Community Square, Ahmedabad',
  coordinates: { lat: 23.0225, lng: 72.5714 },
  status: 'AVAILABLE',
  distanceCm: 30.0,
  greenLed: true,
  redLed: false,
  lastUpdated: new Date().toISOString(),
};

let alertLogs = [];

// -------- GET CURRENT BIN STATUS --------
app.get('/api/bin', (req, res) => {
  const esp32Connected =
    lastEsp32Ping > 0 && Date.now() - lastEsp32Ping <= ESP32_TIMEOUT_MS;

  res.json({
    bin: {
      ...dustbinState,
      esp32Connected,
    },
    logs: alertLogs,
  });
});

// -------- POST TELEMETRY UPDATE (ESP32 OR SIMULATOR) --------
app.post('/api/bin/update', (req, res) => {
  const { binId, isFull, distanceCm, source } = req.body;

  if (typeof isFull !== 'boolean') {
    console.warn('  ↳ REJECTED: isFull must be a boolean');
    return res.status(400).json({ error: 'isFull must be a boolean' });
  }

  // Only count hardware heartbeat when request does NOT come from the browser simulator
  if (source !== 'simulator') {
    lastEsp32Ping = Date.now();
  }

  const wasAlreadyFull = dustbinState.status === 'FULL';

  dustbinState = {
    ...dustbinState,
    binId: binId || dustbinState.binId,
    status: isFull ? 'FULL' : 'AVAILABLE',
    distanceCm: typeof distanceCm === 'number' ? distanceCm : dustbinState.distanceCm,
    greenLed: !isFull,
    redLed: isFull,
    lastUpdated: new Date().toISOString(),
  };

  console.log(
    `  ↳ STATE UPDATED: ${dustbinState.binId} = ${dustbinState.status} (${dustbinState.distanceCm} cm)`
  );

  if (isFull && !wasAlreadyFull) {
    alertLogs.unshift({
      id: Date.now(),
      binId: dustbinState.binId,
      type: 'FULL_ALERT',
      message: `Dispatch alert logged for ${dustbinState.binId} (${dustbinState.distanceCm} cm)`,
      timestamp: new Date().toISOString(),
    });
  } else if (!isFull && wasAlreadyFull) {
    alertLogs.unshift({
      id: Date.now(),
      binId: dustbinState.binId,
      type: 'RESET',
      message: `${dustbinState.binId} emptied & reset`,
      timestamp: new Date().toISOString(),
    });
  }

  const esp32Connected =
    lastEsp32Ping > 0 && Date.now() - lastEsp32Ping <= ESP32_TIMEOUT_MS;

  res.json({
    success: true,
    bin: { ...dustbinState, esp32Connected },
    logs: alertLogs,
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});