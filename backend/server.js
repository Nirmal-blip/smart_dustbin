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
    const safeBody = { ...req.body };
    if (safeBody.pin) safeBody.pin = '****';
    console.log('  ↳ Body:', JSON.stringify(safeBody));
  }
  next();
});

const PORT = process.env.PORT || 8000;
const ESP32_TIMEOUT_MS = 12000;

// -------- HIDDEN SYSTEM ADMIN CREDENTIALS --------
const SYSTEM_ADMIN = {
  id: process.env.ADMIN_ID || 'ADMIN-01',
  pin: process.env.ADMIN_PIN || '9999',
  name: 'Super System Administrator',
  role: 'ADMIN',
};

// -------- MUNICIPAL CORPORATION OFFICERS --------
let officers = [
  {
    id: 'AMC-01',
    pin: '1111',
    name: 'Vikramaditya Shah',
    designation: 'Ward Sanitation Officer',
    ward: 'Ward 12 · Ahmedabad Municipal Corp',
    phone: '+91 98250 10011',
    loggedIn: false,
    createdBy: 'ADMIN-01',
  },
];

// -------- SANITATION DRIVERS --------
let drivers = [
  {
    id: 'DRV-01',
    pin: '1234',
    name: 'Ramesh Patel',
    truckNo: 'GJ-01-MC-409',
    phone: '+91 98250 41209',
    zone: 'Ward 12 · Sector 4',
    status: 'AVAILABLE',
    loggedIn: true,
    assignedBin: null,
    tripsToday: 0,
    createdBy: 'AMC-01',
  },
  {
    id: 'DRV-02',
    pin: '2345',
    name: 'Suresh Chauhan',
    truckNo: 'GJ-01-MC-214',
    phone: '+91 98250 77814',
    zone: 'Ward 12 · Station East',
    status: 'OFF_DUTY',
    loggedIn: false,
    assignedBin: null,
    tripsToday: 0,
    createdBy: 'AMC-01',
  },
];

// -------- CONNECTED HARDWARE NODES (20.0 CM MAX HEIGHT) --------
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

function sanitizeDrivers() {
  return drivers.map(({ pin, ...rest }) => rest);
}

function sanitizeOfficers() {
  return officers.map(({ pin, ...rest }) => rest);
}

function getPayload() {
  const allNodes = Object.values(hardwareNodes).map(serializeNode);
  const connectedBins = allNodes.filter((n) => n.esp32Connected);
  const primaryBin = serializeNode(hardwareNodes['BIN-101']);

  return {
    bin: primaryBin,
    connectedBins,
    officers: sanitizeOfficers(),
    drivers: sanitizeDrivers(),
    activeDispatch,
    dispatchHistory,
    logs: alertLogs,
  };
}

// -------- GET FULL SYSTEM STATE --------
app.get('/api/bin', (req, res) => {
  res.json(getPayload());
});

// =========================================================================
// 1. HIDDEN ADMIN AUTH & OFFICER MANAGEMENT
// =========================================================================
app.post('/api/admin/login', (req, res) => {
  const { adminId, pin } = req.body;
  if (
    String(adminId || '').trim().toUpperCase() !== SYSTEM_ADMIN.id.toUpperCase() ||
    String(pin || '').trim() !== SYSTEM_ADMIN.pin
  ) {
    return res.status(401).json({ error: 'Invalid Administrator ID or PIN' });
  }

  res.json({
    success: true,
    admin: { id: SYSTEM_ADMIN.id, name: SYSTEM_ADMIN.name, role: 'ADMIN' },
    ...getPayload(),
  });
});

app.post('/api/admin/officers', (req, res) => {
  const { adminId, adminPin, id, name, designation, ward, phone, pin } = req.body;

  if (
    String(adminId || '').trim().toUpperCase() !== SYSTEM_ADMIN.id.toUpperCase() ||
    String(adminPin || '').trim() !== SYSTEM_ADMIN.pin
  ) {
    return res.status(403).json({ error: 'Unauthorized Admin credentials' });
  }

  const cleanId = String(id || '').trim().toUpperCase();
  const cleanName = String(name || '').trim();
  const cleanPin = String(pin || '').trim();

  if (!cleanId || !cleanName || !cleanPin) {
    return res.status(400).json({ error: 'Officer ID, Name, and PIN are required' });
  }
  if (officers.some((o) => o.id.toUpperCase() === cleanId)) {
    return res.status(409).json({ error: `Officer ID ${cleanId} already exists` });
  }

  const newOfficer = {
    id: cleanId,
    pin: cleanPin,
    name: cleanName,
    designation: String(designation || 'Municipal Sanitation Officer').trim(),
    ward: String(ward || 'Ward 12 · Ahmedabad').trim(),
    phone: String(phone || '+91 98250 00000').trim(),
    loggedIn: false,
    createdBy: SYSTEM_ADMIN.id,
  };

  officers.push(newOfficer);

  alertLogs.unshift({
    id: Date.now(),
    binId: 'ADMIN',
    type: 'RESET',
    message: `Admin registered Municipal Officer ${newOfficer.name} (${newOfficer.id})`,
    timestamp: new Date().toISOString(),
  });

  res.json({ success: true, ...getPayload() });
});

app.delete('/api/admin/officers/:officerId', (req, res) => {
  const { adminId, adminPin } = req.body || {};
  if (
    String(adminId || '').trim().toUpperCase() !== SYSTEM_ADMIN.id.toUpperCase() ||
    String(adminPin || '').trim() !== SYSTEM_ADMIN.pin
  ) {
    return res.status(403).json({ error: 'Unauthorized Admin credentials' });
  }

  const targetId = req.params.officerId.toUpperCase();
  officers = officers.filter((o) => o.id.toUpperCase() !== targetId);
  res.json({ success: true, ...getPayload() });
});

// =========================================================================
// 2. MUNICIPAL CORPORATION OFFICER AUTH & DRIVER MANAGEMENT
// =========================================================================
app.post('/api/officer/login', (req, res) => {
  const { officerId, pin } = req.body;
  const officer = officers.find(
    (o) => o.id.toUpperCase() === String(officerId || '').trim().toUpperCase()
  );

  if (!officer || officer.pin !== String(pin || '').trim()) {
    return res.status(401).json({ error: 'Invalid Municipal Officer ID or PIN' });
  }

  officer.loggedIn = true;

  alertLogs.unshift({
    id: Date.now(),
    binId: 'OFFICER',
    type: 'RESET',
    message: `Officer ${officer.name} (${officer.id}) logged into Live Command`,
    timestamp: new Date().toISOString(),
  });

  const { pin: _hidden, ...safeOfficer } = officer;
  res.json({ success: true, officer: safeOfficer, ...getPayload() });
});

app.post('/api/officer/logout', (req, res) => {
  const { officerId } = req.body;
  const officer = officers.find(
    (o) => o.id.toUpperCase() === String(officerId || '').trim().toUpperCase()
  );

  if (officer) {
    officer.loggedIn = false;
    alertLogs.unshift({
      id: Date.now(),
      binId: 'OFFICER',
      type: 'RESET',
      message: `Officer ${officer.name} (${officer.id}) logged out`,
      timestamp: new Date().toISOString(),
    });
  }

  res.json({ success: true, ...getPayload() });
});

app.post('/api/officer/drivers', (req, res) => {
  const { officerId, id, name, truckNo, phone, zone, pin } = req.body;
  const officer = officers.find(
    (o) => o.id.toUpperCase() === String(officerId || '').trim().toUpperCase()
  );

  if (!officer || !officer.loggedIn) {
    return res.status(403).json({ error: 'Only logged-in Municipal Officers can add drivers' });
  }

  const cleanId = String(id || '').trim().toUpperCase();
  const cleanName = String(name || '').trim();
  const cleanTruck = String(truckNo || '').trim().toUpperCase();
  const cleanPin = String(pin || '').trim();

  if (!cleanId || !cleanName || !cleanTruck || !cleanPin) {
    return res.status(400).json({ error: 'Driver ID, Name, Truck No, and PIN are required' });
  }
  if (drivers.some((d) => d.id.toUpperCase() === cleanId)) {
    return res.status(409).json({ error: `Driver ID ${cleanId} already exists` });
  }

  const newDriver = {
    id: cleanId,
    pin: cleanPin,
    name: cleanName,
    truckNo: cleanTruck,
    phone: String(phone || '+91 98250 00000').trim(),
    zone: String(zone || officer.ward).trim(),
    status: 'OFF_DUTY',
    loggedIn: false,
    assignedBin: null,
    tripsToday: 0,
    createdBy: officer.id,
  };

  drivers.push(newDriver);

  alertLogs.unshift({
    id: Date.now(),
    binId: 'FLEET',
    type: 'RESET',
    message: `Officer ${officer.name} added Driver ${newDriver.name} (${newDriver.id} · ${newDriver.truckNo})`,
    timestamp: new Date().toISOString(),
  });

  res.json({ success: true, ...getPayload() });
});

app.delete('/api/officer/drivers/:driverId', (req, res) => {
  const { officerId } = req.body || {};
  const officer = officers.find(
    (o) => o.id.toUpperCase() === String(officerId || '').trim().toUpperCase()
  );

  if (!officer || !officer.loggedIn) {
    return res.status(403).json({ error: 'Only logged-in Municipal Officers can remove drivers' });
  }

  const targetId = req.params.driverId.toUpperCase();
  if (activeDispatch && activeDispatch.driverId.toUpperCase() === targetId) {
    return res.status(400).json({ error: 'Cannot remove a driver with an active dispatch' });
  }

  drivers = drivers.filter((d) => d.id.toUpperCase() !== targetId);
  res.json({ success: true, ...getPayload() });
});

// =========================================================================
// 3. SANITATION DRIVER LOGIN & LOGOUT
// =========================================================================
app.post('/api/driver/login', (req, res) => {
  const { driverId, pin } = req.body;
  const driver = drivers.find(
    (d) => d.id.toUpperCase() === String(driverId || '').trim().toUpperCase()
  );

  if (!driver || driver.pin !== String(pin || '').trim()) {
    return res.status(401).json({ error: 'Invalid Driver ID or PIN' });
  }

  driver.loggedIn = true;
  if (driver.status === 'OFF_DUTY') {
    driver.status = 'AVAILABLE';
  }

  alertLogs.unshift({
    id: Date.now(),
    binId: 'FLEET',
    type: 'RESET',
    message: `Driver ${driver.name} (${driver.truckNo}) logged in — On Duty`,
    timestamp: new Date().toISOString(),
  });

  const { pin: _hidden, ...safeDriver } = driver;
  res.json({ success: true, driver: safeDriver, ...getPayload() });
});

app.post('/api/driver/logout', (req, res) => {
  const { driverId } = req.body;
  const driver = drivers.find((d) => d.id === driverId);

  if (!driver) {
    return res.status(404).json({ error: 'Driver not found' });
  }

  if (activeDispatch && activeDispatch.driverId === driver.id) {
    return res.status(400).json({
      error: 'Complete your active pickup dispatch before logging out',
    });
  }

  driver.loggedIn = false;
  driver.status = 'OFF_DUTY';
  driver.assignedBin = null;

  alertLogs.unshift({
    id: Date.now(),
    binId: 'FLEET',
    type: 'RESET',
    message: `Driver ${driver.name} (${driver.truckNo}) logged out — Off Duty`,
    timestamp: new Date().toISOString(),
  });

  res.json({ success: true, ...getPayload() });
});

// =========================================================================
// 4. TELEMETRY UPDATE (ALERTS OFFICER ONLY — OFFICER ASSIGNS DRIVER)
// =========================================================================
app.post('/api/bin/update', (req, res) => {
  const { binId = 'BIN-101', isFull, distanceCm, source, location } = req.body;

  if (typeof isFull !== 'boolean') {
    return res.status(400).json({ error: 'isFull must be a boolean' });
  }

  if (source !== 'simulator') {
    hardwareNodes[binId] = hardwareNodes[binId] || {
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
    hardwareNodes[binId].lastEsp32Ping = Date.now();
  }

  const node = hardwareNodes[binId] || hardwareNodes['BIN-101'];
  const wasAlreadyFull = node.status === 'FULL';

  node.status = isFull ? 'FULL' : 'AVAILABLE';
  if (typeof distanceCm === 'number') node.distanceCm = distanceCm;
  node.greenLed = !isFull;
  node.redLed = isFull;
  node.lastUpdated = new Date().toISOString();

  // 1. BIN BECAME FULL -> NOTIFY CORPORATION OFFICER TO ASSIGN A DRIVER
  if (isFull && !wasAlreadyFull) {
    alertLogs.unshift({
      id: Date.now(),
      binId: node.binId,
      type: 'FULL_ALERT',
      message: `${node.binId} reached capacity (${node.distanceCm} cm remaining) — Awaiting Municipal Officer driver assignment`,
      timestamp: new Date().toISOString(),
    });
  }
  // 2. BIN EMPTIED -> CLOSE ACTIVE TICKET IF ASSIGNED & FREE DRIVER
  else if (!isFull && wasAlreadyFull) {
    if (activeDispatch && activeDispatch.binId === node.binId) {
      const assignedDrv = drivers.find((d) => d.id === activeDispatch.driverId);
      if (assignedDrv) {
        assignedDrv.status = assignedDrv.loggedIn ? 'AVAILABLE' : 'OFF_DUTY';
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

// =========================================================================
// 5. MUNICIPAL OFFICER ASSIGNS FULL BIN TO AN ON-DUTY DRIVER
// =========================================================================
app.post('/api/dispatch/assign', (req, res) => {
  const { officerId, driverId, binId = 'BIN-101' } = req.body;
  const officer = officers.find(
    (o) => o.id.toUpperCase() === String(officerId || '').trim().toUpperCase()
  );

  if (!officer || !officer.loggedIn) {
    return res
      .status(403)
      .json({ error: 'Only a logged-in Municipal Corporation Officer can assign drivers' });
  }

  const targetDriver = drivers.find((d) => d.id === driverId);
  const node = hardwareNodes[binId] || hardwareNodes['BIN-101'];

  if (!targetDriver) {
    return res.status(404).json({ error: 'Driver not found' });
  }
  if (!targetDriver.loggedIn) {
    return res.status(400).json({ error: 'Driver is currently logged out (Off Duty)' });
  }

  if (activeDispatch && activeDispatch.driverId !== driverId) {
    const prevDriver = drivers.find((d) => d.id === activeDispatch.driverId);
    if (prevDriver) {
      prevDriver.status = prevDriver.loggedIn ? 'AVAILABLE' : 'OFF_DUTY';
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
    assignedByOfficer: `${officer.name} (${officer.id})`,
    stage: 'EN_ROUTE',
    etaMins: 8,
    createdAt: activeDispatch?.createdAt || new Date().toISOString(),
  };

  alertLogs.unshift({
    id: Date.now(),
    binId: node.binId,
    type: 'FULL_ALERT',
    message: `Officer ${officer.name} assigned ${targetDriver.name} (${targetDriver.truckNo}) to ${node.binId}`,
    timestamp: new Date().toISOString(),
  });

  res.json({ success: true, ...getPayload() });
});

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
      assignedDrv.status = assignedDrv.loggedIn ? 'AVAILABLE' : 'OFF_DUTY';
      assignedDrv.assignedBin = null;
      assignedDrv.tripsToday += 1;
    }

    dispatchHistory.unshift({
      ...activeDispatch,
      stage: 'COMPLETED',
      completedAt: new Date().toISOString(),
    });
    activeDispatch = null;

    // Reset to empty state for a 20.0 cm dustbin (19.0 cm empty headroom)
    node.status = 'AVAILABLE';
    node.distanceCm = 19.0;
    node.greenLed = true;
    node.redLed = false;
    node.lastUpdated = new Date().toISOString();

    alertLogs.unshift({
      id: Date.now(),
      binId: node.binId,
      type: 'RESET',
      message: `Driver ${assignedDrv?.name || ''} cleared ${node.binId}`,
      timestamp: new Date().toISOString(),
    });
  }

  res.json({ success: true, ...getPayload() });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});