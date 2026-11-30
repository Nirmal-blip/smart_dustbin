import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Trash2,
  ArrowRight,
  Radio,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  MapPin,
  Truck,
  Cpu,
  Wifi,
  BellRing,
  ShieldCheck,
  SlidersHorizontal,
  Clock,
  LayoutDashboard,
  Home,
  ChevronRight,
  Phone,
  UserCheck,
  BarChart3,
  Navigation,
  Filter,
} from 'lucide-react';

const API_BASE = '/api/bin';

const BIN_HEIGHT_CM = 40.0;
const FULL_THRESHOLD_CM = 10.0;

const WARD_BINS = [
  {
    id: 'BIN-102',
    name: 'Station Road East',
    ward: 'Ward 12',
    x: 74,
    y: 28,
    fill: 42,
    distanceCm: 23.2,
    connected: true,
    lastCleared: '2h ago',
  },
  {
    id: 'BIN-103',
    name: 'Central Market North',
    ward: 'Ward 11',
    x: 24,
    y: 25,
    fill: 65,
    distanceCm: 14.0,
    connected: true,
    lastCleared: '4h ago',
  },
  {
    id: 'BIN-104',
    name: 'Civic Center West',
    ward: 'Ward 12',
    x: 22,
    y: 74,
    fill: 20,
    distanceCm: 32.0,
    connected: true,
    lastCleared: '1h ago',
  },
];

export default function App() {
  const [view, setView] = useState('home'); // 'home' | 'dashboard' | 'dispatch' | 'analytics'
  const [bin, setBin] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [activeDispatch, setActiveDispatch] = useState(null);
  const [dispatchHistory, setDispatchHistory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [backendOnline, setBackendOnline] = useState(false);
  const [verifyingSeconds, setVerifyingSeconds] = useState(0);
  const [binFilter, setBinFilter] = useState('ALL'); // 'ALL' | 'CRITICAL' | 'OFFLINE'
  const timerRef = useRef(null);

  const syncPayload = (data) => {
    if (data.bin) setBin(data.bin);
    if (data.drivers) setDrivers(data.drivers);
    setActiveDispatch(data.activeDispatch || null);
    if (data.dispatchHistory) setDispatchHistory(data.dispatchHistory);
    if (data.logs) setLogs(data.logs);
  };

  const fetchStatus = async () => {
    try {
      const res = await fetch(API_BASE);
      const data = await res.json();
      syncPayload(data);
      setBackendOnline(true);
    } catch {
      setBackendOnline(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  const sendBinState = async (fullState, distanceCm) => {
    try {
      const res = await fetch(`${API_BASE}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          binId: 'BIN-101',
          isFull: fullState,
          distanceCm,
          source: 'simulator',
        }),
      });
      const data = await res.json();
      if (data.success) syncPayload(data);
    } catch (err) {
      console.error('Update failed:', err);
    }
  };

  const handleAssignDriver = async (driverId) => {
    try {
      const res = await fetch('/api/dispatch/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId }),
      });
      const data = await res.json();
      if (data.success) syncPayload(data);
    } catch (err) {
      console.error('Assign failed:', err);
    }
  };

  const handleDispatchStage = async (stage) => {
    try {
      const res = await fetch('/api/dispatch/stage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage }),
      });
      const data = await res.json();
      if (data.success) syncPayload(data);
    } catch (err) {
      console.error('Stage update failed:', err);
    }
  };

  const handleSimulateFill = () => {
    if (bin?.status === 'FULL' || verifyingSeconds > 0) return;
    let count = 5;
    setVerifyingSeconds(count);

    timerRef.current = setInterval(() => {
      count -= 1;
      setVerifyingSeconds(count);
      if (count <= 0) {
        clearInterval(timerRef.current);
        sendBinState(true, 7.5);
      }
    }, 1000);
  };

  const handleQuickDropTest = () => {
    if (bin?.status === 'FULL' || verifyingSeconds > 0) return;
    setVerifyingSeconds(5);
    setTimeout(() => setVerifyingSeconds(4), 1000);
    setTimeout(() => setVerifyingSeconds(0), 2000);
  };

  const handleEmptyBin = () => {
    clearInterval(timerRef.current);
    setVerifyingSeconds(0);
    sendBinState(false, 32.0);
  };

  const isFull = bin?.status === 'FULL';
  const esp32Connected = Boolean(bin?.esp32Connected);
  const distanceCm =
    typeof bin?.distanceCm === 'number' ? bin.distanceCm : isFull ? 8.0 : 30.0;

  const fillPercent = isFull
    ? 100
    : Math.min(
        95,
        Math.max(10, Math.round(((BIN_HEIGHT_CM - distanceCm) / BIN_HEIGHT_CM) * 100))
      );

  const alertCount = logs.filter((l) => l.type === 'FULL_ALERT').length;

  const allInventoryBins = [
    {
      id: bin?.binId || 'BIN-101',
      name: bin?.location || 'Sector 4 — Community Square',
      ward: 'Ward 12 (Live ESP32)',
      fill: esp32Connected ? fillPercent : 0,
      distanceCm,
      connected: esp32Connected,
      isFull,
      lastCleared: activeDispatch ? 'Pickup En Route' : 'Live Telemetry',
    },
    ...WARD_BINS.map((b) => ({ ...b, isFull: b.fill >= 90 })),
  ];

  const filteredBins = allInventoryBins.filter((item) => {
    if (binFilter === 'CRITICAL') return item.isFull;
    if (binFilter === 'OFFLINE') return !item.connected;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900 font-sans antialiased selection:bg-emerald-200">
      {/* Shared Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <button
            onClick={() => setView('home')}
            className="flex items-center gap-3 text-left cursor-pointer group shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm group-hover:bg-emerald-600 transition-colors">
              <Trash2 className="w-4 h-4" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900 block leading-none">
                CleanRoute
              </span>
              <span className="text-[11px] font-medium text-slate-500 mt-0.5 block">
                Municipal IoT Waste Telemetry
              </span>
            </div>
          </button>

          {/* Center 4-Tab Navigation Switcher */}
          <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80 overflow-x-auto">
            <button
              onClick={() => setView('home')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                view === 'home'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Home className="w-3.5 h-3.5" />
              Overview
            </button>

            <button
              onClick={() => setView('dashboard')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                view === 'dashboard'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Live Command
              {isFull && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              )}
            </button>

            <button
              onClick={() => setView('dispatch')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                view === 'dispatch'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              Driver Dispatch
              {activeDispatch && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                  1
                </span>
              )}
            </button>

            <button
              onClick={() => setView('analytics')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                view === 'analytics'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Bins & Analytics
            </button>
          </nav>

          {/* Right Live Hardware Connection Pill */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border ${
                !backendOnline
                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                  : esp32Connected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  !backendOnline
                    ? 'bg-amber-500'
                    : esp32Connected
                    ? 'bg-emerald-500 animate-pulse'
                    : 'bg-rose-500'
                }`}
              />
              {!backendOnline
                ? 'Connecting to Render...'
                : esp32Connected
                ? 'ESP32 Connected'
                : 'Dustbin Data Not Connected'}
            </div>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* VIEW 1: PRODUCT OVERVIEW                                          */}
      {/* ================================================================= */}
      {view === 'home' && (
        <main>
          <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
            <div
              className="absolute inset-0 opacity-[0.35] pointer-events-none"
              style={{
                backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            <div className="relative max-w-7xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="lg:col-span-7 space-y-6"
              >
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                  <Radio className="w-3.5 h-3.5 text-emerald-600" />
                  ESP32 + HC-SR04 Ultrasonic Smart Sanitation
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-slate-900 leading-[1.1]">
                  Automated municipal dispatch when bins reach{' '}
                  <span className="text-emerald-600">capacity.</span>
                </h1>

                <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                  CleanRoute pairs an HC-SR04 ultrasonic depth sensor with an ESP32 microcontroller and automated driver dispatch—eliminating overflowing public bins and unnecessary collection rounds.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <button
                    onClick={() => setView('dashboard')}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    Open Live Command
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setView('dispatch')}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold transition cursor-pointer"
                  >
                    <Truck className="w-4 h-4 text-emerald-600" />
                    Driver Dispatch Fleet
                  </button>
                </div>

                <div className="pt-6 grid grid-cols-3 gap-6 border-t border-slate-100 max-w-lg">
                  <div>
                    <p className="text-xl font-bold text-slate-900">&le; 10.0 cm</p>
                    <p className="text-xs text-slate-500 mt-0.5">Ultrasonic Trigger</p>
                  </div>
                  <div>
                    <p className="text-xl font-bold text-slate-900">5.0 sec</p>
                    <p className="text-xs text-slate-500 mt-0.5">False-Alarm Filter</p>
                  </div>
                  <div>
                    <p className="text-xl font-bold text-slate-900">Auto-Assign</p>
                    <p className="text-xs text-slate-500 mt-0.5">Driver Fleet Dispatch</p>
                  </div>
                </div>
              </motion.div>

              {/* Right Hero Interactive Live Preview Card */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="lg:col-span-5"
              >
                <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-6 shadow-xl shadow-slate-200/50 space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-mono font-semibold text-slate-500 uppercase">
                        Live Node Preview
                      </span>
                      <h3 className="text-base font-bold text-slate-900">
                        BIN-101 · Sector 4 Square
                      </h3>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                        !esp32Connected
                          ? 'bg-slate-100 text-slate-700 border-slate-300'
                          : isFull
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {!esp32Connected
                        ? 'Dustbin Data Not Connected'
                        : isFull
                        ? 'Full — Dispatched'
                        : 'Space Available'}
                    </span>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-center gap-6">
                    <div className="relative w-28 h-36 rounded-b-2xl rounded-t-md border-2 border-slate-800 bg-slate-50 overflow-hidden flex flex-col justify-end shrink-0">
                      <div className="absolute top-0 inset-x-0 flex flex-col items-center z-10">
                        <div className="px-2.5 py-1 rounded-b-md bg-slate-800 text-[8px] font-mono font-bold text-sky-300">
                          HC-SR04
                        </div>
                        <div
                          className={`w-0.5 h-5 ${
                            !esp32Connected
                              ? 'border-l-2 border-dashed border-slate-300'
                              : isFull
                              ? 'border-l-2 border-dashed border-rose-500'
                              : 'border-l-2 border-dashed border-sky-400'
                          }`}
                        />
                      </div>

                      <motion.div
                        animate={{ height: esp32Connected ? `${fillPercent}%` : '0%' }}
                        className={`w-full transition-colors ${
                          isFull ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                      />
                    </div>

                    <div className="space-y-3 text-xs flex-1">
                      <div>
                        <p className="text-slate-400">Ultrasonic Clearance</p>
                        <p className="font-mono font-semibold text-slate-800 mt-0.5">
                          {esp32Connected
                            ? `${distanceCm.toFixed(1)} cm (${isFull ? 'Threshold Reached' : 'Clear'})`
                            : 'No Sensor Signal'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Assigned Collection Unit</p>
                        <p className="font-semibold text-slate-800 mt-0.5">
                          {activeDispatch
                            ? `${activeDispatch.driverName} (${activeDispatch.truckNo})`
                            : 'Standby at Depot'}
                        </p>
                      </div>
                      <button
                        onClick={() => setView('dashboard')}
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline cursor-pointer pt-1"
                      >
                        Control in Live Dashboard
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                      <p className="font-bold text-slate-800">1. Measure</p>
                      <p className="text-slate-500 mt-0.5">HC-SR04 Echo</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                      <p className="font-bold text-slate-800">2. Verify</p>
                      <p className="text-slate-500 mt-0.5">5s ESP32 Timer</p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                      <p className="font-bold text-slate-800">3. Dispatch</p>
                      <p className="text-slate-500 mt-0.5">Driver Assigned</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>

          <section className="max-w-7xl mx-auto px-6 py-16 space-y-10">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                End-to-End Architecture
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                From ultrasonic depth sensing to automated driver dispatch.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Cpu className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  1. HC-SR04 Ultrasonic Depth
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Mounted beneath the bin lid on GPIO 5 (TRIG) and GPIO 18 (ECHO), the sensor tracks remaining headroom in centimeters and sends 5-second heartbeats.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  2. 5-Second Debounce Logic
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Verifies that clearance stays at or below 10.0 cm for 5 continuous seconds before switching Red LED (GPIO 23) on and alerting the cloud backend.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  3. Automated Fleet Dispatch
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Upon receiving a FULL alert, the backend automatically assigns the nearest available municipal truck and closes the ticket once the sensor confirms clearance.
                </p>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: LIVE COMMAND DASHBOARD                                    */}
      {/* ================================================================= */}
      {view === 'dashboard' && (
        <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
          {/* Top Summary Strip */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Hardware Node Status</span>
                <Wifi
                  className={`w-4 h-4 ${
                    esp32Connected ? 'text-emerald-600' : 'text-rose-500'
                  }`}
                />
              </div>
              <p
                className={`text-lg font-bold mt-2 ${
                  esp32Connected ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {esp32Connected ? 'Connected (Live)' : 'Not Connected'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {esp32Connected ? 'Receiving 5s ESP32 heartbeats' : 'Waiting for ESP32 power-on'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Assigned Vehicle</span>
                <Truck className={`w-4 h-4 ${isFull ? 'text-rose-600' : 'text-slate-400'}`} />
              </div>
              <p className="text-lg font-bold text-slate-900 mt-2">
                {activeDispatch ? activeDispatch.truckNo : 'Standby'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {activeDispatch
                  ? `${activeDispatch.driverName} · ETA ${activeDispatch.etaMins}m`
                  : 'All containers within capacity'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Dispatch Events Logged</span>
                <BellRing className="w-4 h-4 text-sky-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {String(alertCount).padStart(2, '0')}
              </p>
              <p className="text-xs text-slate-500 mt-1">ESP32 → Render Cloud API</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Verification Filter</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">5.0s</p>
              <p className="text-xs text-slate-500 mt-1">
                Threshold &le; {FULL_THRESHOLD_CM.toFixed(0)} cm clearance
              </p>
            </div>
          </section>

          {/* Main Dashboard Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-slate-900 text-white">
                      {bin?.binId || 'BIN-101'}
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        {bin?.location || 'Sector 4 — Community Square'}
                      </h2>
                      <p className="text-xs text-slate-500">
                        ESP32 DevKit · HC-SR04 Ultrasonic (TRIG 5 / ECHO 18)
                      </p>
                    </div>
                  </div>

                  {!esp32Connected && verifyingSeconds === 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      Dustbin Data Not Connected
                    </span>
                  ) : isFull ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                      Full — Driver Dispatched
                    </span>
                  ) : verifyingSeconds > 0 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      Verifying Depth ({verifyingSeconds}s)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                      Operational — Space Available
                    </span>
                  )}
                </div>

                {/* Visual Cross-Section + Hardware Specs */}
                <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-4 flex flex-col items-center">
                    <div className="relative w-36 h-44 rounded-b-2xl rounded-t-lg border-2 border-slate-800 bg-slate-50 overflow-hidden flex flex-col justify-end">
                      <div className="absolute top-0 inset-x-0 flex flex-col items-center z-10">
                        <span className="px-2.5 py-0.5 rounded-b-md bg-slate-800 text-[9px] font-mono font-semibold text-sky-300">
                          {esp32Connected || verifyingSeconds > 0
                            ? `HC-SR04 (${distanceCm.toFixed(1)} cm)`
                            : 'NO SENSOR DATA'}
                        </span>
                        <div
                          className={`w-0.5 h-6 ${
                            !esp32Connected && verifyingSeconds === 0
                              ? 'border-l-2 border-dashed border-slate-300'
                              : isFull || verifyingSeconds > 0
                              ? 'border-l-2 border-dashed border-rose-500'
                              : 'border-l-2 border-dashed border-sky-400'
                          }`}
                        />
                      </div>

                      <motion.div
                        animate={{
                          height:
                            !esp32Connected && verifyingSeconds === 0
                              ? '0%'
                              : isFull
                              ? '90%'
                              : verifyingSeconds > 0
                              ? '84%'
                              : `${fillPercent}%`,
                        }}
                        transition={{ type: 'spring', stiffness: 90, damping: 16 }}
                        className={`w-full flex items-start justify-center pt-2 text-[11px] font-bold text-white transition-colors ${
                          isFull
                            ? 'bg-rose-500'
                            : verifyingSeconds > 0
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                      >
                        {!esp32Connected && verifyingSeconds === 0
                          ? ''
                          : isFull
                          ? '100% FULL'
                          : verifyingSeconds > 0
                          ? 'CHECKING'
                          : `${fillPercent}%`}
                      </motion.div>
                    </div>
                  </div>

                  <div className="md:col-span-8 space-y-4">
                    <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
                      <div>
                        <p className="text-slate-500">HC-SR04 Distance (GPIO 5/18)</p>
                        <p className="font-mono font-semibold text-slate-900 mt-1">
                          {esp32Connected
                            ? `${distanceCm.toFixed(1)} cm (${isFull ? '<= 10 cm FULL' : 'Clear'})`
                            : 'Dustbin Data Not Connected'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Hardware Status LEDs</p>
                        <div className="flex items-center gap-3 mt-1 font-medium text-slate-800">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                esp32Connected && !isFull ? 'bg-emerald-500' : 'bg-slate-300'
                              }`}
                            />
                            Green (26)
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                esp32Connected && isFull ? 'bg-rose-600' : 'bg-slate-300'
                              }`}
                            />
                            Red (23)
                          </span>
                        </div>
                      </div>
                    </div>

                    {activeDispatch && (
                      <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold">
                            Active Dispatch {activeDispatch.ticketId}:
                          </span>{' '}
                          {activeDispatch.driverName} ({activeDispatch.truckNo}) ·{' '}
                          {activeDispatch.stage}
                        </div>
                        <button
                          onClick={() => setView('dispatch')}
                          className="font-bold underline text-rose-700 cursor-pointer"
                        >
                          Manage Driver →
                        </button>
                      </div>
                    )}

                    {verifyingSeconds > 0 && (
                      <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between font-medium">
                        <span>Confirming &le; 10 cm level before dispatching vehicle...</span>
                        <span className="font-mono font-bold">0{verifyingSeconds}s</span>
                      </div>
                    )}

                    <div className="pt-1">
                      <p className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5">
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Interactive Hardware Simulator
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={handleSimulateFill}
                          disabled={isFull || verifyingSeconds > 0}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-rose-600 disabled:opacity-40 text-white transition cursor-pointer"
                        >
                          Simulate Full Bin (5s)
                        </button>
                        <button
                          onClick={handleQuickDropTest}
                          disabled={isFull || verifyingSeconds > 0}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 disabled:opacity-40 text-slate-700 border border-slate-300 transition cursor-pointer"
                        >
                          Test 2s Trash Drop
                        </button>
                        <button
                          onClick={handleEmptyBin}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 transition cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Mark Emptied
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ward 12 Dispatch Map */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Ward 12 Collection Route Map
                    </h3>
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    {activeDispatch
                      ? `DISPATCHED: ${activeDispatch.truckNo} → BIN-101`
                      : 'FLEET STANDBY AT DEPOT'}
                  </span>
                </div>

                <div className="relative h-60 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden">
                  <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                      <pattern id="streetGrid" width="48" height="48" patternUnits="userSpaceOnUse">
                        <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                      </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill="url(#streetGrid)" />
                    <path
                      d="M 0 120 L 900 120 M 300 0 L 300 300 M 120 0 L 580 300"
                      stroke="#cbd5e1"
                      strokeWidth="4"
                      fill="none"
                    />
                  </svg>

                  <svg className="absolute inset-0 w-full h-full pointer-events-none">
                    <motion.path
                      d="M 15% 24% Q 36% 44%, 55% 58%"
                      fill="none"
                      stroke={isFull ? '#e11d48' : '#94a3b8'}
                      strokeWidth={isFull ? '3' : '1.5'}
                      strokeDasharray="6 6"
                      animate={{ strokeDashoffset: isFull ? [24, 0] : 0 }}
                      transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                    />
                  </svg>

                  <div
                    style={{ left: '15%', top: '24%' }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm"
                  >
                    <Truck className="w-3 h-3 text-emerald-400" />
                    DEPOT
                  </div>

                  {WARD_BINS.map((b) => (
                    <div
                      key={b.id}
                      style={{ left: `${b.x}%`, top: `${b.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                    >
                      <span className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white shadow-xs" />
                      <span className="mt-1 px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-[9px] font-mono text-slate-700">
                        {b.id}
                      </span>
                    </div>
                  ))}

                  <div
                    style={{ left: '55%', top: '58%' }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border-2 border-white shadow-md ${
                        !esp32Connected
                          ? 'bg-slate-400'
                          : isFull
                          ? 'bg-rose-600 animate-bounce'
                          : 'bg-emerald-600'
                      }`}
                    />
                    <span
                      className={`mt-1 px-2 py-0.5 rounded text-[10px] font-bold shadow-xs border ${
                        !esp32Connected
                          ? 'bg-slate-800 text-white border-slate-900'
                          : isFull
                          ? 'bg-rose-600 text-white border-rose-700'
                          : 'bg-white text-slate-800 border-slate-200'
                      }`}
                    >
                      BIN-101 {!esp32Connected ? '(OFFLINE)' : isFull ? '(FULL)' : ''}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 4 Columns: Municipal Dispatch Log */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Municipal Dispatch Log</h3>
                <span className="text-xs font-mono text-slate-400">{logs.length} events</span>
              </div>

              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                {logs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 space-y-1">
                    <p className="font-semibold text-slate-700">No alerts triggered yet</p>
                    <p>Connect your ESP32 sensor or click "Simulate Full Bin (5s)".</p>
                  </div>
                ) : (
                  logs.map((log) => (
                    <div key={log.id} className="p-4 text-xs space-y-1.5 hover:bg-slate-50/70">
                      <div className="flex items-center justify-between font-semibold">
                        <span
                          className={`inline-flex items-center gap-1.5 ${
                            log.type === 'FULL_ALERT' ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {log.type === 'FULL_ALERT' ? (
                            <AlertCircle className="w-3.5 h-3.5" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          )}
                          {log.type === 'FULL_ALERT' ? 'Municipal Alert Sent' : 'Bin Cleared'}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {new Date(log.timestamp).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-600 leading-relaxed">{log.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: DRIVER DISPATCH & FLEET MANAGEMENT                        */}
      {/* ================================================================= */}
      {view === 'dispatch' && (
        <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
          {/* Active Dispatch Ticket Banner */}
          {activeDispatch ? (
            <div className="bg-white border-2 border-rose-200 rounded-2xl p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-rose-600 text-white flex items-center justify-center">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                        {activeDispatch.ticketId}
                      </span>
                      <span className="text-xs font-semibold text-rose-600">
                        ACTIVE PICKUP DISPATCH
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                      {activeDispatch.binId} · {activeDispatch.location}
                    </h2>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeDispatch.stage === 'EN_ROUTE' && (
                    <button
                      onClick={() => handleDispatchStage('ON_SITE')}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      Mark Driver Arrived On-Site
                    </button>
                  )}
                  <button
                    onClick={() => handleDispatchStage('COMPLETED')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Confirm Bin Emptied & Close Ticket
                  </button>
                </div>
              </div>

              {/* 4-Step Live Trip Progress */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
                {[
                  { step: '1. Sensor Triggered', desc: `HC-SR04 <= 10 cm`, done: true },
                  {
                    step: '2. Truck Assigned',
                    desc: `${activeDispatch.truckNo}`,
                    done: true,
                  },
                  {
                    step: '3. Driver En Route',
                    desc:
                      activeDispatch.stage === 'ON_SITE'
                        ? 'Arrived at Bin'
                        : `ETA ~${activeDispatch.etaMins} mins`,
                    done: true,
                  },
                  {
                    step: '4. Emptied & Verified',
                    desc:
                      activeDispatch.stage === 'ON_SITE'
                        ? 'Clearing waste now'
                        : 'Awaiting clearance',
                    done: activeDispatch.stage === 'ON_SITE',
                  },
                ].map((s, i) => (
                  <div
                    key={i}
                    className={`p-3.5 rounded-xl border text-xs ${
                      s.done
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <p className="font-bold">{s.step}</p>
                    <p className="mt-0.5 opacity-80">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Navigation className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    No Active Emergency Pickups
                  </h2>
                  <p className="text-xs text-slate-500">
                    Fleet is on standby. Drivers are auto-dispatched the moment any bin hits capacity.
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  setView('dashboard');
                  setTimeout(handleSimulateFill, 300);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition cursor-pointer"
              >
                Test Auto-Dispatch Workflow
              </button>
            </div>
          )}

          {/* Driver Roster + Completed History */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 Columns: Driver Roster Cards */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Municipal Sanitation Driver Fleet
                  </h3>
                  <p className="text-xs text-slate-500">
                    Live vehicle availability & manual dispatch override
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500">
                  {drivers.filter((d) => d.status === 'AVAILABLE').length} / {drivers.length}{' '}
                  Available
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {drivers.map((drv) => (
                  <div
                    key={drv.id}
                    className="p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-slate-50/70"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center">
                        {drv.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">{drv.name}</p>
                          <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {drv.truckNo}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                          <span>{drv.zone}</span>
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {drv.phone}
                          </span>
                          <span>Trips Today: {drv.tripsToday}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                          drv.status === 'AVAILABLE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : drv.status === 'OFF_DUTY'
                            ? 'bg-slate-100 text-slate-500 border-slate-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {drv.status === 'AVAILABLE'
                          ? 'Available'
                          : drv.status === 'OFF_DUTY'
                          ? 'Off Duty'
                          : `Assigned (${drv.assignedBin})`}
                      </span>

                      {isFull && drv.status === 'AVAILABLE' && (
                        <button
                          onClick={() => handleAssignDriver(drv.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          Assign BIN-101
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 4 Columns: Completed Pickups */}
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Completed Pickups</h3>
                <span className="text-xs font-mono text-slate-400">
                  {dispatchHistory.length} closed
                </span>
              </div>

              <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                {dispatchHistory.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 space-y-1">
                    <p className="font-semibold text-slate-700">No completed trips yet</p>
                    <p>Completed bin clearances will appear here with timestamps.</p>
                  </div>
                ) : (
                  dispatchHistory.map((item) => (
                    <div key={item.ticketId} className="p-4 text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold text-slate-900">
                        <span>
                          {item.ticketId} · {item.binId}
                        </span>
                        <span className="text-emerald-700 font-semibold">CLEARED</span>
                      </div>
                      <p className="text-slate-600">
                        Driver: {item.driverName} ({item.truckNo})
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        Closed at{' '}
                        {new Date(item.completedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 4: ALL BINS INVENTORY & WARD ANALYTICS                       */}
      {/* ================================================================= */}
      {view === 'analytics' && (
        <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
          {/* Efficiency & SLA KPIs */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Avg Pickup Response</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">11.4 mins</p>
              <p className="text-xs text-emerald-600 font-medium mt-1">
                Target SLA &lt; 20 mins
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Route Fuel Reduction</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">~28%</p>
              <p className="text-xs text-slate-500 mt-1">
                On-demand vs fixed daily rounds
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Active Fleet Drivers</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                0{drivers.filter((d) => d.status !== 'OFF_DUTY').length}
              </p>
              <p className="text-xs text-slate-500 mt-1">Across Ward 11 & Ward 12</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500">Total Trips Completed</p>
              <p className="text-2xl font-bold text-slate-900 mt-2">
                {drivers.reduce((acc, d) => acc + d.tripsToday, 0)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Zero overflow incidents</p>
            </div>
          </section>

          {/* Ward Multi-Bin Inventory Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Ward Smart Bin Telemetry Directory
                </h3>
                <p className="text-xs text-slate-500">
                  Real-time ultrasonic headroom & sensor connectivity across ward nodes
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {['ALL', 'CRITICAL', 'OFFLINE'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setBinFilter(f)}
                    className={`px-3 py-1.5 rounded-lg font-semibold border transition cursor-pointer ${
                      binFilter === f
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f === 'ALL'
                      ? 'All Bins'
                      : f === 'CRITICAL'
                      ? 'Full / Critical'
                      : 'Not Connected'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 font-semibold">
                    <th className="py-3.5 px-6">Bin ID</th>
                    <th className="py-3.5 px-4">Location & Ward</th>
                    <th className="py-3.5 px-4">Sensor Connectivity</th>
                    <th className="py-3.5 px-4">Ultrasonic Clearance</th>
                    <th className="py-3.5 px-4">Capacity</th>
                    <th className="py-3.5 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBins.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-4 px-6 font-mono font-bold text-slate-900">
                        {item.id}
                      </td>
                      <td className="py-4 px-4">
                        <p className="font-semibold text-slate-900">{item.name}</p>
                        <p className="text-slate-500">{item.ward}</p>
                      </td>
                      <td className="py-4 px-4">
                        {item.connected ? (
                          <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            Connected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-rose-600 font-semibold">
                            <span className="w-2 h-2 rounded-full bg-rose-500" />
                            Dustbin Data Not Connected
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 font-mono text-slate-800">
                        {item.connected ? `${item.distanceCm.toFixed(1)} cm` : '—'}
                      </td>
                      <td className="py-4 px-4">
                        <div className="w-28 bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div
                            style={{ width: `${item.connected ? item.fill : 0}%` }}
                            className={`h-full ${
                              item.isFull ? 'bg-rose-500' : 'bg-emerald-500'
                            }`}
                          />
                        </div>
                        <span className="text-[11px] text-slate-500 mt-1 block">
                          {item.connected ? `${item.fill}%` : 'Offline'}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`px-2.5 py-1 rounded-full font-semibold border ${
                            !item.connected
                              ? 'bg-slate-100 text-slate-600 border-slate-200'
                              : item.isFull
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {!item.connected
                            ? 'Offline'
                            : item.isFull
                            ? 'Full — Dispatched'
                            : 'Normal'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </main>
      )}
    </div>
  );
}