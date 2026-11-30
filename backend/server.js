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
const ESP32_TIMEOUT_MS = 12000; // 12s without ESP32 heartbeat = disconnected

// Primary hardware node state (updated only by real ESP32 or explicit simulator test)
const hardwareNodes = {
  'BIN-101': {
    binId: 'BIN-101',
    location: 'Sector 4 — Community Square, Ahmedabad',
    coordinates: { lat: 23.0225, lng: 72.5714 },
    status: 'AVAILABLE',
    distanceCm: null,
    greenLed: true,
    redLed: false,
    lastUpdated: null,
    lastEsp32Ping: 0,
  },
};

let drivers = [
  {
    id: 'DRV-01',
    name: 'Ramesh Patel',
    truckNo: 'GJ-01-MC-409',
    phone: '+91 98250 41209',
    zone: 'Ward 12 · Sector 4',
    status: 'AVAILABLE',
    assignedBin: null,
    tripsToday: 0,
  },
  {
    id: 'DRV-02',
    name: 'Suresh Chauhan',
    truckNo: 'GJ-01-MC-214',
    phone: '+91 98250 77814',
    zone: 'Ward 12 · Station East',
    status: 'AVAILABLE',
    assignedBin: null,
    tripsToday: 0,
  },
  {
    id: 'DRV-03',
    name: 'Mahesh Parmar',
    truckNo: 'GJ-01-MC-518',
    phone: '+91 98250 63918',
    zone: 'Ward 11 · Central Market',
    status: 'AVAILABLE',
    assignedBin: null,
    tripsToday: 0,
  },
  {
    id: 'DRV-04',
    name: 'Kiran Solanki',
    truckNo: 'GJ-01-MC-103',
    phone: '+91 98250 90103',
    zone: 'Ward 12 · Civic West',
    status: 'OFF_DUTY',
    assignedBin: null,
    tripsToday: 0,
  },
];

let activeDispatch = null;
let dispatchHistory = [];
let alertLogs = [];

function serializeNode(node) {
  const esp32Connected =
    node.lastEsp32Ping > 0 && Date.now() - node.lastEsp32Ping <= ESP32_TIMEOUT_MS;

  return {
    binId: node.binId,
    location: node.location,
    coordinates: node.coordinates,
    status: node.status,
    distanceCm: node.distanceCm,
    greenLed: node.greenLed,
    redLed: node.redLed,
    lastUpdated: node.lastUpdated,
    esp32Connected,
  };
}

function getPayload() {
  const allNodes = Object.values(hardwareNodes).map(serializeNode);
  const connectedBins = allNodes.filter((n) => n.esp32Connected);
  const primaryBin = serializeNode(hardwareNodes['BIN-101']);

  return {
    bin: primaryBin,
    connectedBins, // ONLY bins with live ESP32 heartbeats
    drivers,
    activeDispatch,
    dispatchHistory,
    logs: alertLogs,
  };
}

// -------- GET FULL SYSTEM STATE --------
app.get('/api/bin', (req, res) => {
  res.json(getPayload());
});

// -------- POST TELEMETRY UPDATE (ESP32 OR SIMULATOR) --------
app.post('/api/bin/update', (req, res) => {
  const { binId = 'BIN-101', isFull, distanceCm, source, location } = req.body;

  if (typeof isFull !== 'boolean') {
    return res.status(400).json({ error: 'isFull must be a boolean' });
  }

  // Register node dynamically if a new real ESP32 binId connects
  if (!hardwareNodes[binId]) {
    hardwareNodes[binId] = {
      binId,
      location: location || `Registered Node — ${binId}`,
      coordinates: { lat: 23.0225, lng: 72.5714 },
      status: 'AVAILABLE',
      distanceCm: null,
      greenLed: true,
      redLed: false,
      lastUpdated: null,
      lastEsp32Ping: 0,
    };
  }

  const node = hardwareNodes[binId];

  // Only count hardware heartbeat when request comes from actual ESP32 hardware
  if (source !== 'simulator') {
    node.lastEsp32Ping = Date.now();
  }

  const wasAlreadyFull = node.status === 'FULL';

  node.status = isFull ? 'FULL' : 'AVAILABLE';
  if (typeof distanceCm === 'number') node.distanceCm = distanceCm;
  node.greenLed = !isFull;
  node.redLed = isFull;
  node.lastUpdated = new Date().toISOString();

  console.log(
    `  ↳ STATE UPDATED: ${node.binId} = ${node.status} (${node.distanceCm} cm) [source=${source || 'esp32'}]`
  );

  // 1. BIN BECAME FULL -> AUTO-ASSIGN NEAREST AVAILABLE DRIVER
  if (isFull && !wasAlreadyFull) {
    const availableDriver = drivers.find((d) => d.status === 'AVAILABLE');

    if (availableDriver) {
      availableDriver.status = 'DISPATCHED';
      availableDriver.assignedBin = node.binId;

      activeDispatch = {
        ticketId: `DSP-${Math.floor(1000 + Math.random() * 9000)}`,
        binId: node.binId,
        location: node.location,
        driverId: availableDriver.id,
        driverName: availableDriver.name,
        truckNo: availableDriver.truckNo,
        phone: availableDriver.phone,
        stage: 'EN_ROUTE',
        etaMins: 8,
        createdAt: new Date().toISOString(),
      };
    }

    alertLogs.unshift({
      id: Date.now(),
      binId: node.binId,
      type: 'FULL_ALERT',
      message: availableDriver
        ? `${node.binId} full (${node.distanceCm} cm) — Auto-dispatched ${availableDriver.name} (${availableDriver.truckNo})`
        : `${node.binId} full (${node.distanceCm} cm) — Waiting for available driver`,
      timestamp: new Date().toISOString(),
    });
  }
  // 2. BIN EMPTIED -> CLOSE ACTIVE DISPATCH TICKET & FREE DRIVER
  else if (!isFull && wasAlreadyFull) {
    if (activeDispatch && activeDispatch.binId === node.binId) {
      const assignedDrv = drivers.find((d) => d.id === activeDispatch.driverId);
      if (assignedDrv) {
        assignedDrv.status = 'AVAILABLE';
        assignedDrv.assignedBin = null;
        assignedDrv.tripsToday += 1;
      }

      dispatchHistory.unshift({
        ...activeDispatch,
        stage: 'COMPLETED',
        completedAt: new Date().toISOString(),
      });
      activeDispatch = null;
    }

    alertLogs.unshift({
      id: Date.now(),
      binId: node.binId,
      type: 'RESET',
      message: `${node.binId} emptied & verified clear`,
      timestamp: new Date().toISOString(),
    });
  }

  res.json({ success: true, ...getPayload() });
});

// -------- MANUAL DRIVER ASSIGNMENT / RE-ASSIGNMENT --------
app.post('/api/dispatch/assign', (req, res) => {
  const { driverId } = req.body;
  const targetDriver = drivers.find((d) => d.id === driverId);
  const node = hardwareNodes['BIN-101'];

  if (!targetDriver) {
    return res.status(404).json({ error: 'Driver not found' });
  }

  if (activeDispatch && activeDispatch.driverId !== driverId) {
    const prevDriver = drivers.find((d) => d.id === activeDispatch.driverId);
    if (prevDriver) {
      prevDriver.status = 'AVAILABLE';
      prevDriver.assignedBin = null;
    }
  }

  targetDriver.status = 'DISPATCHED';
  targetDriver.assignedBin = node.binId;

  activeDispatch = {
    ticketId: activeDispatch?.ticketId || `DSP-${Math.floor(1000 + Math.random() * 9000)}`,
    binId: node.binId,
    location: node.location,
    driverId: targetDriver.id,
    driverName: targetDriver.name,
    truckNo: targetDriver.truckNo,
    phone: targetDriver.phone,
    stage: 'EN_ROUTE',
    etaMins: 7,
    createdAt: activeDispatch?.createdAt || new Date().toISOString(),
  };

  alertLogs.unshift({
    id: Date.now(),
    binId: node.binId,
    type: 'FULL_ALERT',
    message: `Control Room assigned ${targetDriver.name} (${targetDriver.truckNo}) to ${node.binId}`,
    timestamp: new Date().toISOString(),
  });

  res.json({ success: true, ...getPayload() });
});

// -------- ADVANCE DISPATCH STAGE --------
app.post('/api/dispatch/stage', (req, res) => {
  const { stage } = req.body;
  if (!activeDispatch) {
    return res.status(400).json({ error: 'No active dispatch' });
  }

  const assignedDrv = drivers.find((d) => d.id === activeDispatch.driverId);
  const node = hardwareNodes[activeDispatch.binId] || hardwareNodes['BIN-101'];

  if (stage === 'ON_SITE') {
    activeDispatch.stage = 'ON_SITE';
    activeDispatch.etaMins = 0;
    if (assignedDrv) assignedDrv.status = 'ON_SITE';
  } else if (stage === 'COMPLETED') {
    if (assignedDrv) {
      assignedDrv.status = 'AVAILABLE';
      assignedDrv.assignedBin = null;
      assignedDrv.tripsToday += 1;
    }

    dispatchHistory.unshift({
      ...activeDispatch,
      stage: 'COMPLETED',
      completedAt: new Date().toISOString(),
    });
    activeDispatch = null;

    node.status = 'AVAILABLE';
    node.distanceCm = 32.0;
    node.greenLed = true;
    node.redLed = false;
    node.lastUpdated = new Date().toISOString();

    alertLogs.unshift({
      id: Date.now(),
      binId: node.binId,
      type: 'RESET',
      message: `Driver completed pickup & cleared ${node.binId}`,
      timestamp: new Date().toISOString(),
    });
  }

  res.json({ success: true, ...getPayload() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});