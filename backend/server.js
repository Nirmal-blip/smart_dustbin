const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json());

// -------- INCOMING REQUEST LOGGER (Shows in Render Logs) --------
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

// React dashboard polling route
app.get('/api/bin', (req, res) => {
  res.json({ bin: dustbinState, logs: alertLogs });
});

// Frontend simulator & ESP32 update route
app.post('/api/bin/update', (req, res) => {
  const { binId, isFull, distanceCm } = req.body;

  if (typeof isFull !== 'boolean') {
    console.warn('  ↳ REJECTED: isFull was not a boolean');
    return res.status(400).json({ error: 'isFull must be a boolean' });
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
    `  ↳ STATE UPDATED: ${dustbinState.binId} is now ${dustbinState.status} (${dustbinState.distanceCm} cm)`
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

  res.json({ success: true, bin: dustbinState, logs: alertLogs });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});