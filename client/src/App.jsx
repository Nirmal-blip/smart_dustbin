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
  Wifi,
  BellRing,
  ShieldCheck,
  SlidersHorizontal,
  Clock,
  LayoutDashboard,
  Home,
  UserCheck,
  BarChart3,
  Filter,
  LogIn,
  LogOut,
  KeyRound,
  UserCircle2,
  Building2,
  UserPlus,
  ShieldAlert,
  Trash,
  Lock,
} from 'lucide-react';

const API_BASE = '/api/bin';
const BIN_HEIGHT_CM = 20.0;
const FULL_THRESHOLD_CM = 5.0;

export default function App() {
  const [view, setView] = useState('home'); // 'home' | 'dashboard' | 'officerPortal' | 'driverPortal' | 'analytics' | 'hiddenAdmin'
  const [bin, setBin] = useState(null);
  const [connectedBins, setConnectedBins] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [activeDispatch, setActiveDispatch] = useState(null);
  const [dispatchHistory, setDispatchHistory] = useState([]);
  const [logs, setLogs] = useState([]);
  const [backendOnline, setBackendOnline] = useState(false);
  const [verifyingSeconds, setVerifyingSeconds] = useState(0);
  const [binFilter, setBinFilter] = useState('ALL');
  const [selectedDriverToAssign, setSelectedDriverToAssign] = useState('');

  // 1. Hidden Admin Auth State (accessible ONLY via #admin URL hash)
  const [adminSession, setAdminSession] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('cleanroute_admin') || 'null');
    } catch {
      return null;
    }
  });
  const [adminIdInput, setAdminIdInput] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');

  const [newOfficer, setNewOfficer] = useState({
    id: '',
    name: '',
    designation: 'Ward Sanitation Officer',
    ward: 'Ward 12 · Ahmedabad',
    phone: '',
    pin: '',
  });

  // 2. Municipal Corporation Officer Auth State
  const [loggedInOfficerId, setLoggedInOfficerId] = useState(
    () => localStorage.getItem('cleanroute_officer_id') || ''
  );
  const [officerIdInput, setOfficerIdInput] = useState('AMC-01');
  const [officerPinInput, setOfficerPinInput] = useState('1111');
  const [officerError, setOfficerError] = useState('');
  const [officerSuccess, setOfficerSuccess] = useState('');

  const [newDriver, setNewDriver] = useState({
    id: '',
    name: '',
    truckNo: '',
    phone: '',
    zone: 'Ward 12 · Sector 4',
    pin: '',
  });

  // 3. Sanitation Driver Auth State
  const [loggedInDriverId, setLoggedInDriverId] = useState(
    () => localStorage.getItem('cleanroute_driver_id') || ''
  );
  const [driverIdInput, setDriverIdInput] = useState('DRV-01');
  const [driverPinInput, setDriverPinInput] = useState('1234');
  const [driverError, setDriverError] = useState('');

  const timerRef = useRef(null);

  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#admin' || window.location.pathname === '/admin') {
        setView('hiddenAdmin');
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  const syncPayload = (data) => {
    if (data.bin) setBin(data.bin);
    setConnectedBins(Array.isArray(data.connectedBins) ? data.connectedBins : []);
    if (data.officers) setOfficers(data.officers);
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

  const currentOfficer =
    officers.find((o) => o.id === loggedInOfficerId && o.loggedIn) || null;

  const currentDriver =
    drivers.find((d) => d.id === loggedInDriverId && d.loggedIn) || null;

  const availableLoggedInDrivers = drivers.filter(
    (d) => d.loggedIn && d.status === 'AVAILABLE'
  );

  useEffect(() => {
    if (
      availableLoggedInDrivers.length > 0 &&
      !availableLoggedInDrivers.some((d) => d.id === selectedDriverToAssign)
    ) {
      setSelectedDriverToAssign(availableLoggedInDrivers[0].id);
    }
  }, [drivers]);

  // -------- ADMIN HANDLERS --------
  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setAdminError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId: adminIdInput, pin: adminPinInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'Invalid credentials');
      } else {
        const sessionObj = {
          id: adminIdInput.trim().toUpperCase(),
          pin: adminPinInput.trim(),
          name: data.admin.name,
        };
        setAdminSession(sessionObj);
        sessionStorage.setItem('cleanroute_admin', JSON.stringify(sessionObj));
        syncPayload(data);
      }
    } catch {
      setAdminError('Unable to reach server');
    }
  };

  const handleAdminLogout = () => {
    setAdminSession(null);
    sessionStorage.removeItem('cleanroute_admin');
    setAdminIdInput('');
    setAdminPinInput('');
    window.location.hash = '';
    setView('home');
  };

  const handleCreateOfficer = async (e) => {
    e.preventDefault();
    setAdminError('');
    setAdminSuccess('');
    try {
      const res = await fetch('/api/admin/officers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId: adminSession.id,
          adminPin: adminSession.pin,
          ...newOfficer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error || 'Failed to create officer');
      } else {
        syncPayload(data);
        setAdminSuccess(
          `Municipal Officer ${newOfficer.name} (${newOfficer.id.toUpperCase()}) added.`
        );
        setNewOfficer({
          id: '',
          name: '',
          designation: 'Ward Sanitation Officer',
          ward: 'Ward 12 · Ahmedabad',
          phone: '',
          pin: '',
        });
      }
    } catch {
      setAdminError('Server connection error');
    }
  };

  const handleDeleteOfficer = async (officerId) => {
    setAdminError('');
    try {
      const res = await fetch(`/api/admin/officers/${officerId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminId: adminSession.id,
          adminPin: adminSession.pin,
        }),
      });
      const data = await res.json();
      if (res.ok) syncPayload(data);
    } catch {
      setAdminError('Failed to remove officer');
    }
  };

  // -------- MUNICIPAL OFFICER HANDLERS --------
  const handleOfficerLogin = async (e) => {
    e.preventDefault();
    setOfficerError('');
    try {
      const res = await fetch('/api/officer/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officerId: officerIdInput, pin: officerPinInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOfficerError(data.error || 'Officer login failed');
      } else {
        setLoggedInOfficerId(data.officer.id);
        localStorage.setItem('cleanroute_officer_id', data.officer.id);
        syncPayload(data);
        setView('dashboard');
      }
    } catch {
      setOfficerError('Unable to reach server');
    }
  };

  const handleOfficerLogout = async () => {
    if (!currentOfficer) return;
    try {
      const res = await fetch('/api/officer/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officerId: currentOfficer.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setLoggedInOfficerId('');
        localStorage.removeItem('cleanroute_officer_id');
        syncPayload(data);
        setView('home');
      }
    } catch {
      setOfficerError('Logout failed');
    }
  };

  const handleCreateDriver = async (e) => {
    e.preventDefault();
    setOfficerError('');
    setOfficerSuccess('');
    try {
      const res = await fetch('/api/officer/drivers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          officerId: currentOfficer.id,
          ...newDriver,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOfficerError(data.error || 'Failed to add driver');
      } else {
        syncPayload(data);
        setOfficerSuccess(
          `Driver ${newDriver.name} (${newDriver.id.toUpperCase()}) added to fleet.`
        );
        setNewDriver({
          id: '',
          name: '',
          truckNo: '',
          phone: '',
          zone: currentOfficer.ward,
          pin: '',
        });
      }
    } catch {
      setOfficerError('Server error while adding driver');
    }
  };

  const handleDeleteDriver = async (driverId) => {
    setOfficerError('');
    try {
      const res = await fetch(`/api/officer/drivers/${driverId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ officerId: currentOfficer.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOfficerError(data.error || 'Cannot remove driver');
      } else {
        syncPayload(data);
      }
    } catch {
      setOfficerError('Failed to remove driver');
    }
  };

  // -------- DRIVER HANDLERS --------
  const handleDriverLogin = async (e) => {
    e.preventDefault();
    setDriverError('');
    try {
      const res = await fetch('/api/driver/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId: driverIdInput, pin: driverPinInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDriverError(data.error || 'Driver login failed');
      } else {
        setLoggedInDriverId(data.driver.id);
        localStorage.setItem('cleanroute_driver_id', data.driver.id);
        syncPayload(data);
      }
    } catch {
      setDriverError('Unable to reach server');
    }
  };

  const handleDriverLogout = async () => {
    if (!currentDriver) return;
    setDriverError('');
    try {
      const res = await fetch('/api/driver/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ driverId: currentDriver.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDriverError(data.error || 'Logout blocked');
      } else {
        setLoggedInDriverId('');
        localStorage.removeItem('cleanroute_driver_id');
        syncPayload(data);
      }
    } catch {
      setDriverError('Unable to reach server');
    }
  };

  // -------- TELEMETRY & OFFICER DISPATCH HANDLERS --------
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
    if (!currentOfficer || !driverId) return;
    setOfficerError('');
    try {
      const res = await fetch('/api/dispatch/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          officerId: currentOfficer.id,
          driverId,
          binId: 'BIN-101',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOfficerError(data.error || 'Assignment failed');
      } else {
        syncPayload(data);
      }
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
        sendBinState(true, 4.0); // 4.0 cm remaining out of 20.0 cm -> FULL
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
    sendBinState(false, 19.0); // 19.0 cm remaining out of 20.0 cm -> Empty (~5%)
  };

  const isFull = bin?.status === 'FULL';
  const esp32Connected = Boolean(bin?.esp32Connected);
  const hasRealDistance = typeof bin?.distanceCm === 'number';
  const distanceCm = hasRealDistance ? bin.distanceCm : 0;

  // Accurate fill calculation for 20.0 cm total dustbin height
  const calcFillPercent = (node) => {
    if (node.status === 'FULL') return 100;
    if (typeof node.distanceCm !== 'number') return 0;

    const filledHeight = BIN_HEIGHT_CM - node.distanceCm;
    const rawPercent = Math.round((filledHeight / BIN_HEIGHT_CM) * 100);
    return Math.min(100, Math.max(0, rawPercent));
  };

  const calcFilledCm = (node) => {
    if (typeof node?.distanceCm !== 'number') return 0;
    return Math.min(BIN_HEIGHT_CM, Math.max(0, BIN_HEIGHT_CM - node.distanceCm));
  };

  const fillPercent = bin ? calcFillPercent(bin) : 0;
  const filledCm = bin ? calcFilledCm(bin) : 0;
  const alertCount = logs.filter((l) => l.type === 'FULL_ALERT').length;

  const filteredConnectedBins = connectedBins.filter((item) => {
    if (binFilter === 'CRITICAL') return item.status === 'FULL';
    return true;
  });

  const driverAssignedTask =
    currentDriver && activeDispatch?.driverId === currentDriver.id
      ? activeDispatch
      : null;

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900 font-sans antialiased selection:bg-emerald-200">
      {/* Top Navigation Bar (Admin route is intentionally hidden) */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => {
              window.location.hash = '';
              setView('home');
            }}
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

            {currentOfficer && (
              <>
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
                  onClick={() => setView('analytics')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    view === 'analytics'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  Connected Bins ({connectedBins.length})
                </button>
              </>
            )}

            <button
              onClick={() => setView('officerPortal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                view === 'officerPortal'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              {currentOfficer ? `Officer: ${currentOfficer.id}` : 'Corporation Officer'}
            </button>

            <button
              onClick={() => setView('driverPortal')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                view === 'driverPortal'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCircle2 className="w-3.5 h-3.5" />
              {currentDriver ? `Driver: ${currentDriver.id}` : 'Driver Login'}
            </button>
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {currentOfficer ? (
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
                  ? 'Connecting...'
                  : esp32Connected
                  ? 'ESP32 Connected'
                  : 'Dustbin Data Not Connected'}
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                <Lock className="w-3.5 h-3.5 text-slate-500" />
                Officer Login Required for Live Telemetry
              </span>
            )}
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* HIDDEN VIEW: SYSTEM ADMINISTRATOR PORTAL (ONLY VIA #admin)        */}
      {/* ================================================================= */}
      {view === 'hiddenAdmin' && (
        <main className="max-w-5xl mx-auto px-6 py-10">
          {!adminSession ? (
            <div className="bg-slate-900 text-white border border-slate-800 rounded-2xl p-8 max-w-md mx-auto shadow-xl space-y-6">
              <div className="space-y-1.5 text-center">
                <div className="w-12 h-12 rounded-2xl bg-rose-600/20 border border-rose-500/40 text-rose-400 flex items-center justify-center mx-auto mb-3">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-mono uppercase tracking-widest text-rose-400">
                  Restricted System Route
                </span>
                <h2 className="text-xl font-bold">System Administrator Login</h2>
                <p className="text-xs text-slate-400">
                  Authenticate to provision Municipal Corporation Officers.
                </p>
              </div>

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Admin ID
                  </label>
                  <input
                    type="text"
                    value={adminIdInput}
                    onChange={(e) => setAdminIdInput(e.target.value)}
                    placeholder="ADMIN-01"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Security PIN
                  </label>
                  <input
                    type="password"
                    value={adminPinInput}
                    onChange={(e) => setAdminPinInput(e.target.value)}
                    placeholder="••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-sm font-mono text-white focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>

                {adminError && (
                  <p className="text-xs font-semibold text-rose-300 bg-rose-950/80 border border-rose-800 px-3 py-2 rounded-lg">
                    {adminError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  Unlock Admin Console
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[11px] font-mono text-emerald-400 uppercase">
                      Hidden Admin Console · {adminSession.id}
                    </span>
                    <h2 className="text-lg font-bold">{adminSession.name}</h2>
                  </div>
                </div>

                <button
                  onClick={handleAdminLogout}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  Admin Logout
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Add Municipal Corporation Officer
                    </h3>
                  </div>

                  <form onSubmit={handleCreateOfficer} className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Officer ID *
                        </label>
                        <input
                          type="text"
                          placeholder="AMC-02"
                          value={newOfficer.id}
                          onChange={(e) =>
                            setNewOfficer({ ...newOfficer, id: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                          required
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Login PIN *
                        </label>
                        <input
                          type="text"
                          placeholder="2222"
                          value={newOfficer.pin}
                          onChange={(e) =>
                            setNewOfficer({ ...newOfficer, pin: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Officer Full Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Rajeshwar Desai"
                        value={newOfficer.name}
                        onChange={(e) =>
                          setNewOfficer({ ...newOfficer, name: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        required
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Designation
                      </label>
                      <input
                        type="text"
                        value={newOfficer.designation}
                        onChange={(e) =>
                          setNewOfficer({ ...newOfficer, designation: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Assigned Ward / Corporation Zone
                      </label>
                      <input
                        type="text"
                        value={newOfficer.ward}
                        onChange={(e) =>
                          setNewOfficer({ ...newOfficer, ward: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Official Phone
                      </label>
                      <input
                        type="text"
                        placeholder="+91 98250 12345"
                        value={newOfficer.phone}
                        onChange={(e) =>
                          setNewOfficer({ ...newOfficer, phone: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>

                    {adminError && (
                      <p className="text-rose-600 font-semibold">{adminError}</p>
                    )}
                    {adminSuccess && (
                      <p className="text-emerald-700 font-semibold">{adminSuccess}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-semibold transition cursor-pointer"
                    >
                      Register Corporation Officer
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Registered Municipal Corporation Officers ({officers.length})
                    </h3>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {officers.map((off) => (
                      <div
                        key={off.id}
                        className="p-5 flex items-center justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                              {off.id}
                            </span>
                            <p className="text-sm font-bold text-slate-900">{off.name}</p>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            {off.designation} · {off.ward} · {off.phone}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                              off.loggedIn
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                          >
                            {off.loggedIn ? 'Active Session' : 'Offline'}
                          </span>

                          {off.id !== 'AMC-01' && (
                            <button
                              onClick={() => handleDeleteOfficer(off.id)}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Remove Officer"
                            >
                              <Trash className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 1: PRODUCT OVERVIEW (NO LIVE DUSTBIN DATA EXPOSED TO PUBLIC) */}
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
                  ESP32 + HC-SR04 Ultrasonic Smart Sanitation ({BIN_HEIGHT_CM} cm Bin)
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-slate-900 leading-[1.1]">
                  Role-based municipal waste telemetry &{' '}
                  <span className="text-emerald-600">controlled dispatch.</span>
                </h1>

                <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                  Live ESP32 dustbin fill levels are restricted exclusively to authenticated Municipal Corporation Officers, who inspect bin capacity and assign pickup dispatches directly to on-duty drivers.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <button
                    onClick={() =>
                      setView(currentOfficer ? 'dashboard' : 'officerPortal')
                    }
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
                  >
                    <Building2 className="w-4 h-4" />
                    {currentOfficer
                      ? 'Open Officer Live Command'
                      : 'Corporation Officer Login'}
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    onClick={() => setView('driverPortal')}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold transition cursor-pointer"
                  >
                    <LogIn className="w-4 h-4 text-emerald-600" />
                    Driver Shift Login
                  </button>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="lg:col-span-5"
              >
                <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-6 shadow-xl shadow-slate-200/50 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Operational Workflow
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <p className="font-bold text-slate-900">
                        1. Municipal Corporation Officer Login
                      </p>
                      <p className="text-slate-600 mt-1">
                        Only logged-in Corporation Officers view live ESP32 ultrasonic dustbin readings (0–{BIN_HEIGHT_CM} cm scale), manage drivers, and assign full bins.
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <p className="font-bold text-slate-900">
                        2. Officer Assigns Driver on Full Alert
                      </p>
                      <p className="text-slate-600 mt-1">
                        When HC-SR04 clearance drops to &le; {FULL_THRESHOLD_CM.toFixed(1)} cm, the Officer selects an on-duty driver and dispatches them to the bin.
                      </p>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                      <p className="font-bold text-slate-900">
                        3. Driver Executes & Confirms Pickup
                      </p>
                      <p className="text-slate-600 mt-1">
                        The assigned driver receives the task in their Driver Portal, empties the bin, and closes the dispatch ticket.
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </section>
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 2: LIVE COMMAND DASHBOARD (MUNICIPAL OFFICER ONLY)           */}
      {/* ================================================================= */}
      {view === 'dashboard' && (
        <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
          {!currentOfficer ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 max-w-md mx-auto text-center space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Restricted to Municipal Corporation Officers
              </h2>
              <p className="text-xs text-slate-500">
                Live dustbin telemetry and driver dispatch controls can only be accessed after logging in as a Municipal Corporation Officer.
              </p>
              <button
                onClick={() => setView('officerPortal')}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Building2 className="w-4 h-4" />
                Go to Corporation Officer Login
              </button>
            </div>
          ) : (
            <>
              {/* Officer Context Banner */}
              <div className="bg-slate-900 text-white rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Building2 className="w-5 h-5 text-emerald-400" />
                  <div className="text-xs">
                    <span className="font-bold text-sm block">
                      Live Command — {currentOfficer.ward}
                    </span>
                    <span className="text-slate-400">
                      Logged in as {currentOfficer.name} ({currentOfficer.id}) · Bin Height: {BIN_HEIGHT_CM} cm
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setView('officerPortal')}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Manage Drivers ({drivers.length})
                  </button>
                  <button
                    onClick={handleOfficerLogout}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Logout
                  </button>
                </div>
              </div>

              {/* KPI Summary Row */}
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
                    {esp32Connected
                      ? `${connectedBins.length} active ESP32 node(s)`
                      : 'Dustbin Data Not Connected'}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-medium">Current Fill Level</span>
                    <Trash2 className={`w-4 h-4 ${isFull ? 'text-rose-600' : 'text-emerald-600'}`} />
                  </div>
                  <p className="text-lg font-bold text-slate-900 mt-2">
                    {esp32Connected && hasRealDistance
                      ? `${fillPercent}% (${filledCm.toFixed(1)} / ${BIN_HEIGHT_CM} cm)`
                      : '—'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {esp32Connected && hasRealDistance
                      ? `Empty gap: ${distanceCm.toFixed(1)} cm`
                      : 'Waiting for sensor ping'}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-medium">Dispatch Assignment</span>
                    <Truck
                      className={`w-4 h-4 ${
                        activeDispatch
                          ? 'text-emerald-600'
                          : isFull
                          ? 'text-rose-600'
                          : 'text-slate-400'
                      }`}
                    />
                  </div>
                  <p className="text-lg font-bold text-slate-900 mt-2">
                    {activeDispatch
                      ? activeDispatch.truckNo
                      : isFull
                      ? 'Action Required'
                      : 'Standby'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {activeDispatch
                      ? `${activeDispatch.driverName} (${activeDispatch.stage})`
                      : isFull
                      ? 'Select driver below to assign'
                      : `${availableLoggedInDrivers.length} driver(s) available`}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <div className="flex items-center justify-between text-slate-500">
                    <span className="text-xs font-medium">Full Cutoff Threshold</span>
                    <Clock className="w-4 h-4 text-amber-600" />
                  </div>
                  <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                    &le; {FULL_THRESHOLD_CM.toFixed(1)} cm
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Out of {BIN_HEIGHT_CM.toFixed(0)} cm max bin height
                  </p>
                </div>
              </section>

              {/* Main Live Dustbin + Officer Driver Assignment Panel */}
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
                            Max Height: {BIN_HEIGHT_CM} cm · HC-SR04 Ultrasonic (TRIG 5 / ECHO 18)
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
                          {activeDispatch
                            ? `Assigned to ${activeDispatch.driverName}`
                            : 'Full — Assign Driver'}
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

                    <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      {/* Ultrasonic 20 cm Tank Gauge */}
                      <div className="md:col-span-4 flex flex-col items-center">
                        <div className="relative w-36 h-44 rounded-b-2xl rounded-t-lg border-2 border-slate-800 bg-slate-50 overflow-hidden flex flex-col justify-end">
                          <div className="absolute top-0 inset-x-0 flex flex-col items-center z-10">
                            <span className="px-2.5 py-0.5 rounded-b-md bg-slate-800 text-[9px] font-mono font-semibold text-sky-300">
                              {(esp32Connected && hasRealDistance) || verifyingSeconds > 0
                                ? `GAP: ${distanceCm.toFixed(1)} cm`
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
                                  ? '92%'
                                  : verifyingSeconds > 0
                                  ? '80%'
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
                        <span className="text-[11px] font-mono text-slate-500 mt-2">
                          0 cm — {BIN_HEIGHT_CM} cm Capacity
                        </span>
                      </div>

                      {/* Sensor Metrics & Officer Driver Assignment Box */}
                      <div className="md:col-span-8 space-y-4">
                        <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
                          <div>
                            <p className="text-slate-500">Trash Level / Empty Gap</p>
                            <p className="font-mono font-semibold text-slate-900 mt-1">
                              {esp32Connected && hasRealDistance
                                ? `${filledCm.toFixed(1)} cm full · ${distanceCm.toFixed(1)} cm gap`
                                : 'Dustbin Data Not Connected'}
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500">Hardware Status LEDs</p>
                            <div className="flex items-center gap-3 mt-1 font-medium text-slate-800">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full ${
                                    esp32Connected && !isFull
                                      ? 'bg-emerald-500'
                                      : 'bg-slate-300'
                                  }`}
                                />
                                Green (26)
                              </span>
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full ${
                                    esp32Connected && isFull
                                      ? 'bg-rose-600'
                                      : 'bg-slate-300'
                                  }`}
                                />
                                Red (23)
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* OFFICER ACTION: ASSIGN DRIVER WHEN BIN IS FULL */}
                        {isFull && !activeDispatch && (
                          <div className="p-4 rounded-xl bg-rose-50 border-2 border-rose-300 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-rose-800 uppercase">
                                Bin Full Alert — Officer Action Required
                              </span>
                            </div>
                            <p className="text-xs text-rose-900">
                              Select an on-duty sanitation driver to dispatch for{' '}
                              <span className="font-bold">{bin?.binId || 'BIN-101'}</span>:
                            </p>

                            {availableLoggedInDrivers.length === 0 ? (
                              <p className="text-xs font-semibold text-rose-700 bg-white p-2.5 rounded-lg border border-rose-200">
                                No drivers are currently logged in. Ask a driver to sign in via the Driver Login tab.
                              </p>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={selectedDriverToAssign}
                                  onChange={(e) =>
                                    setSelectedDriverToAssign(e.target.value)
                                  }
                                  className="px-3 py-2 rounded-lg border border-rose-300 bg-white text-xs font-semibold text-slate-900 flex-1 min-w-[200px]"
                                >
                                  {availableLoggedInDrivers.map((drv) => (
                                    <option key={drv.id} value={drv.id}>
                                      {drv.id} — {drv.name} ({drv.truckNo})
                                    </option>
                                  ))}
                                </select>

                                <button
                                  onClick={() =>
                                    handleAssignDriver(selectedDriverToAssign)
                                  }
                                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                                >
                                  <UserCheck className="w-4 h-4" />
                                  Assign to Driver
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {/* ACTIVE DISPATCH STATUS BANNER */}
                        {activeDispatch && (
                          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold">
                                Dispatched ({activeDispatch.ticketId}):{' '}
                                {activeDispatch.driverName} ({activeDispatch.truckNo})
                              </span>
                              <span className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-200/70 text-emerald-900">
                                {activeDispatch.stage}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {activeDispatch.stage === 'EN_ROUTE' && (
                                <button
                                  onClick={() => handleDispatchStage('ON_SITE')}
                                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold cursor-pointer"
                                >
                                  Mark Driver On-Site
                                </button>
                              )}
                              <button
                                onClick={() => handleDispatchStage('COMPLETED')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer"
                              >
                                Confirm Emptied & Close Ticket
                              </button>
                            </div>
                          </div>
                        )}

                        {verifyingSeconds > 0 && (
                          <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between font-medium">
                            <span>
                              Confirming &le; {FULL_THRESHOLD_CM.toFixed(1)} cm gap before raising Officer Full Alert...
                            </span>
                            <span className="font-mono font-bold">0{verifyingSeconds}s</span>
                          </div>
                        )}

                        <div className="pt-1">
                          <p className="text-xs font-medium text-slate-500 mb-2 flex items-center gap-1.5">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            Interactive Hardware Simulator (20 cm Bin)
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

                  {/* Live Hardware Dispatch Map */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-emerald-600" />
                        <h3 className="text-sm font-bold text-slate-900">
                          Ward 12 Live Node Dispatch Map
                        </h3>
                      </div>
                      <span className="text-xs font-mono text-slate-500">
                        {activeDispatch
                          ? `DISPATCHED: ${activeDispatch.truckNo} → ${activeDispatch.binId}`
                          : esp32Connected
                          ? 'NODE ONLINE · FLEET STANDBY AT DEPOT'
                          : 'WAITING FOR ESP32 NODE CONNECTION'}
                      </span>
                    </div>

                    <div className="relative h-60 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden">
                      <svg
                        className="absolute inset-0 w-full h-full"
                        xmlns="http://www.w3.org/2000/svg"
                      >
                        <defs>
                          <pattern
                            id="streetGrid"
                            width="48"
                            height="48"
                            patternUnits="userSpaceOnUse"
                          >
                            <path
                              d="M 48 0 L 0 0 0 48"
                              fill="none"
                              stroke="#e2e8f0"
                              strokeWidth="1"
                            />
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

                      {esp32Connected && (
                        <svg className="absolute inset-0 w-full h-full pointer-events-none">
                          <motion.path
                            d="M 18% 28% Q 42% 46%, 64% 62%"
                            fill="none"
                            stroke={isFull ? '#e11d48' : '#10b981'}
                            strokeWidth={isFull ? '3' : '2'}
                            strokeDasharray="6 6"
                            animate={{ strokeDashoffset: isFull ? [24, 0] : 0 }}
                            transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                          />
                        </svg>
                      )}

                      <div
                        style={{ left: '18%', top: '28%' }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-slate-900 text-white text-[10px] font-bold flex items-center gap-1 shadow-sm"
                      >
                        <Truck className="w-3 h-3 text-emerald-400" />
                        DEPOT
                      </div>

                      {esp32Connected ? (
                        <div
                          style={{ left: '64%', top: '62%' }}
                          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
                        >
                          <span
                            className={`w-4 h-4 rounded-full border-2 border-white shadow-md ${
                              isFull ? 'bg-rose-600 animate-bounce' : 'bg-emerald-600'
                            }`}
                          />
                          <span
                            className={`mt-1 px-2.5 py-0.5 rounded text-[10px] font-bold shadow-xs border ${
                              isFull
                                ? 'bg-rose-600 text-white border-rose-700'
                                : 'bg-white text-slate-800 border-slate-200'
                            }`}
                          >
                            {bin?.binId || 'BIN-101'} · {fillPercent}% ({distanceCm.toFixed(1)} cm gap){' '}
                            {isFull ? '(FULL)' : ''}
                          </span>
                        </div>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="px-3 py-1.5 rounded-lg bg-white/95 border border-slate-300 text-xs font-semibold text-slate-600 shadow-xs">
                            Dustbin Data Not Connected — No active nodes on map
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Municipal Activity Log */}
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">
                      Municipal Activity Log
                    </h3>
                    <span className="text-xs font-mono text-slate-400">
                      {logs.length} events
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                    {logs.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500 space-y-1">
                        <p className="font-semibold text-slate-700">No events logged yet</p>
                        <p>Connect your ESP32 sensor or simulate a full bin.</p>
                      </div>
                    ) : (
                      logs.map((log) => (
                        <div
                          key={log.id}
                          className="p-4 text-xs space-y-1.5 hover:bg-slate-50/70"
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span
                              className={`inline-flex items-center gap-1.5 ${
                                log.type === 'FULL_ALERT'
                                  ? 'text-rose-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {log.type === 'FULL_ALERT' ? (
                                <AlertCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              {log.type === 'FULL_ALERT'
                                ? 'Dispatch Alert'
                                : 'System Event'}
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
            </>
          )}
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 3: MUNICIPAL CORPORATION OFFICER PORTAL (LOGIN + ADD DRIVER) */}
      {/* ================================================================= */}
      {view === 'officerPortal' && (
        <main className="max-w-7xl mx-auto px-6 py-8">
          {!currentOfficer ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md mx-auto shadow-sm space-y-6">
              <div className="space-y-1.5 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-3">
                  <Building2 className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  Municipal Corporation Officer Login
                </h2>
                <p className="text-xs text-slate-500">
                  Sign in to access Live Command dustbin telemetry, add sanitation drivers, and assign pickup dispatches.
                </p>
              </div>

              <form onSubmit={handleOfficerLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Officer ID
                  </label>
                  <input
                    type="text"
                    value={officerIdInput}
                    onChange={(e) => setOfficerIdInput(e.target.value)}
                    placeholder="e.g. AMC-01"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:border-emerald-600"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Officer PIN
                  </label>
                  <input
                    type="password"
                    value={officerPinInput}
                    onChange={(e) => setOfficerPinInput(e.target.value)}
                    placeholder="••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:border-emerald-600"
                    required
                  />
                </div>

                {officerError && (
                  <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                    {officerError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  Login & Open Live Command
                </button>
              </form>

              <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
                Default Officer: <span className="font-mono font-bold text-slate-800">AMC-01</span> · PIN{' '}
                <span className="font-mono font-bold text-slate-800">1111</span>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
                    <Building2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">
                        {currentOfficer.name}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Officer Active · {currentOfficer.id}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {currentOfficer.designation} · {currentOfficer.ward}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    onClick={() => setView('dashboard')}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    Go to Live Command
                  </button>

                  <button
                    onClick={handleOfficerLogout}
                    className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Officer Logout
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Add New Sanitation Driver
                    </h3>
                  </div>

                  <form onSubmit={handleCreateDriver} className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Driver ID *
                        </label>
                        <input
                          type="text"
                          placeholder="DRV-03"
                          value={newDriver.id}
                          onChange={(e) =>
                            setNewDriver({ ...newDriver, id: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                          required
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Shift PIN *
                        </label>
                        <input
                          type="text"
                          placeholder="3456"
                          value={newDriver.pin}
                          onChange={(e) =>
                            setNewDriver({ ...newDriver, pin: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Driver Full Name *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Mahesh Parmar"
                        value={newDriver.name}
                        onChange={(e) =>
                          setNewDriver({ ...newDriver, name: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        required
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Garbage Truck Number *
                      </label>
                      <input
                        type="text"
                        placeholder="GJ-01-MC-518"
                        value={newDriver.truckNo}
                        onChange={(e) =>
                          setNewDriver({ ...newDriver, truckNo: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                        required
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Assigned Zone
                      </label>
                      <input
                        type="text"
                        value={newDriver.zone}
                        onChange={(e) =>
                          setNewDriver({ ...newDriver, zone: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Driver Phone
                      </label>
                      <input
                        type="text"
                        placeholder="+91 98250 63918"
                        value={newDriver.phone}
                        onChange={(e) =>
                          setNewDriver({ ...newDriver, phone: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                    </div>

                    {officerError && (
                      <p className="text-rose-600 font-semibold">{officerError}</p>
                    )}
                    {officerSuccess && (
                      <p className="text-emerald-700 font-semibold">{officerSuccess}</p>
                    )}

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white font-semibold transition cursor-pointer"
                    >
                      Add Driver to Fleet
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Sanitation Driver Roster ({drivers.length})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Assign on-duty drivers when a bin reaches capacity
                      </p>
                    </div>
                    <span className="text-xs font-mono text-slate-500">
                      {drivers.filter((d) => d.loggedIn).length} On Duty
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
                                {drv.id} · {drv.truckNo}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              {drv.zone} · {drv.phone} · Trips: {drv.tripsToday}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                              !drv.loggedIn
                                ? 'bg-slate-100 text-slate-500 border-slate-200'
                                : drv.status === 'AVAILABLE'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {!drv.loggedIn
                              ? 'Logged Out'
                              : drv.status === 'AVAILABLE'
                              ? 'On Duty · Available'
                              : `Assigned (${drv.assignedBin})`}
                          </span>

                          {isFull && drv.loggedIn && drv.status === 'AVAILABLE' && (
                            <button
                              onClick={() => handleAssignDriver(drv.id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Assign BIN-101
                            </button>
                          )}

                          <button
                            onClick={() => handleDeleteDriver(drv.id)}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Remove Driver"
                          >
                            <Trash className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 4: SANITATION DRIVER LOGIN / LOGOUT PORTAL                   */}
      {/* ================================================================= */}
      {view === 'driverPortal' && (
        <main className="max-w-4xl mx-auto px-6 py-10">
          {!currentDriver ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md mx-auto shadow-sm space-y-6">
              <div className="space-y-1.5 text-center">
                <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center mx-auto mb-3">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Driver Shift Login</h2>
                <p className="text-xs text-slate-500">
                  Sign in with the Driver ID and PIN issued by your Municipal Corporation Officer to receive pickup assignments.
                </p>
              </div>

              <form onSubmit={handleDriverLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Driver ID
                  </label>
                  <input
                    type="text"
                    value={driverIdInput}
                    onChange={(e) => setDriverIdInput(e.target.value)}
                    placeholder="e.g. DRV-01"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:border-emerald-600"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    4-Digit Shift PIN
                  </label>
                  <input
                    type="password"
                    value={driverPinInput}
                    onChange={(e) => setDriverPinInput(e.target.value)}
                    placeholder="••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:border-emerald-600"
                    required
                  />
                </div>

                {driverError && (
                  <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                    {driverError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  Login & Start Shift
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white font-bold text-base flex items-center justify-center">
                    {currentDriver.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">
                        {currentDriver.name}
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        On Duty · Logged In
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono">
                      ID: {currentDriver.id} · Vehicle: {currentDriver.truckNo} ·{' '}
                      {currentDriver.zone}
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleDriverLogout}
                  className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  Driver Logout (End Shift)
                </button>
              </div>

              {driverError && (
                <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-4 py-3 rounded-xl">
                  {driverError}
                </p>
              )}

              {driverAssignedTask ? (
                <div className="bg-white border-2 border-rose-300 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-bold">
                      ASSIGNED BY OFFICER · {driverAssignedTask.ticketId}
                    </span>
                    <span className="font-mono text-xs text-rose-700 font-bold">
                      Stage: {driverAssignedTask.stage}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {driverAssignedTask.binId} — {driverAssignedTask.location}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Assigned by {driverAssignedTask.assignedByOfficer}. Proceed to bin location and confirm clearance once emptied.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2">
                    {driverAssignedTask.stage === 'EN_ROUTE' && (
                      <button
                        onClick={() => handleDispatchStage('ON_SITE')}
                        className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition cursor-pointer"
                      >
                        I Have Arrived at Dustbin
                      </button>
                    )}
                    <button
                      onClick={() => handleDispatchStage('COMPLETED')}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Mark Dustbin Emptied
                    </button>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900">
                    You Are On Duty — Awaiting Officer Assignment
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Your Municipal Corporation Officer will assign you a bin when capacity is reached. Trips completed today:{' '}
                    <span className="font-bold text-slate-900">
                      {currentDriver.tripsToday}
                    </span>
                    .
                  </p>
                </div>
              )}
            </div>
          )}
        </main>
      )}

      {/* ================================================================= */}
      {/* VIEW 5: CONNECTED BINS ONLY (MUNICIPAL OFFICER ONLY)              */}
      {/* ================================================================= */}
      {view === 'analytics' && currentOfficer && (
        <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Live Connected Smart Bins (20 cm Capacity · Officer View)
                </h3>
                <p className="text-xs text-slate-500">
                  Displays only hardware nodes actively streaming ESP32 heartbeats
                </p>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {['ALL', 'CRITICAL'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setBinFilter(f)}
                    className={`px-3 py-1.5 rounded-lg font-semibold border transition cursor-pointer ${
                      binFilter === f
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f === 'ALL' ? `All Connected (${connectedBins.length})` : 'Full / Critical'}
                  </button>
                ))}
              </div>
            </div>

            {filteredConnectedBins.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <div className="w-11 h-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                  <Wifi className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-slate-900">
                  Dustbin Data Not Connected
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  No ESP32 dustbin nodes are currently sending telemetry. Power on your ESP32 board to see live ultrasonic readings here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 font-semibold">
                      <th className="py-3.5 px-6">Bin ID</th>
                      <th className="py-3.5 px-4">Location</th>
                      <th className="py-3.5 px-4">Connection</th>
                      <th className="py-3.5 px-4">Empty Gap / Trash Height</th>
                      <th className="py-3.5 px-4">Fill Level</th>
                      <th className="py-3.5 px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredConnectedBins.map((item) => {
                      const pct = calcFillPercent(item);
                      const filled = calcFilledCm(item);
                      const full = item.status === 'FULL';
                      return (
                        <tr key={item.binId} className="hover:bg-slate-50/70">
                          <td className="py-4 px-6 font-mono font-bold text-slate-900">
                            {item.binId}
                          </td>
                          <td className="py-4 px-4 font-semibold text-slate-900">
                            {item.location}
                          </td>
                          <td className="py-4 px-4">
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                              ESP32 Connected
                            </span>
                          </td>
                          <td className="py-4 px-4 font-mono text-slate-800">
                            {typeof item.distanceCm === 'number'
                              ? `${item.distanceCm.toFixed(1)} cm gap · ${filled.toFixed(1)} / ${BIN_HEIGHT_CM} cm`
                              : '—'}
                          </td>
                          <td className="py-4 px-4">
                            <div className="w-28 bg-slate-100 h-2 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${pct}%` }}
                                className={`h-full ${full ? 'bg-rose-500' : 'bg-emerald-500'}`}
                              />
                            </div>
                            <span className="text-[11px] text-slate-500 mt-1 block">
                              {pct}%
                            </span>
                          </td>
                          <td className="py-4 px-6">
                            <span
                              className={`px-2.5 py-1 rounded-full font-semibold border ${
                                full
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {full ? 'Full — Officer Dispatch' : 'Space Available'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      )}
    </div>
  );
}