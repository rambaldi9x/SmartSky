import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, clearSession, getStoredSession, saveSession } from './api/client.js';
import { getRolePolicy, QUICK_USERS, ROLE_POLICIES } from './utils/rbac.js';
import Sidebar from './components/Sidebar.jsx';
import LoginModal from './components/LoginModal.jsx';
import QrTicketModal from './components/QrTicketModal.jsx';
import GlobalSearchModal from './components/GlobalSearchModal.jsx';
import { BellIcon, SearchIcon } from './components/Icons.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import OperationsPage from './pages/OperationsPage.jsx';
import FleetCrewPage from './pages/FleetCrewPage.jsx';
import BookingQrPage from './pages/BookingQrPage.jsx';
import BaggageIotPage from './pages/BaggageIotPage.jsx';
import MaintAiPage from './pages/MaintAiPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';

const TAB_META = {
  dashboard: [
    'Tổng quan khai thác hàng không',
    'Giám sát toàn diện hoạt động bay, hành khách, doanh thu và vận hành mặt đất.'
  ],
  operations: [
    'Sân bay, Đường bay & Lịch bay',
    'Quản lý danh mục cảng hàng không chuẩn IATA, mạng đường bay và điều phối lịch bay'
  ],
  fleet: [
    'Đội tàu bay & Tổ bay',
    'Theo dõi giờ bay tích lũy đội tàu bay và phân công phi công, tiếp viên (FDP ≤ 100h)'
  ],
  passengers: [
    'Hành khách, Đặt chỗ & Vé QR',
    'Đặt vé trực tuyến khóa ghế Redis, sinh mã QR HMAC-SHA256 và quét Check-in tức thời'
  ],
  baggage_iot: [
    'Hành lý & Dịch vụ Mặt đất IoT',
    'Theo dõi hành trình kiện hành lý RFID 4 chặng và luồng cảm biến IoT thời gian thực'
  ],
  maint_ai: [
    'Bảo dưỡng & AI Dự báo',
    'Lập lịch bảo dưỡng A/C-Check tự động khóa tàu bay và mô hình Hybrid AI dự báo trễ chuyến'
  ],
  reports: [
    'Báo cáo & Thống kê vận hành',
    'Tổng hợp hiệu quả khai thác, phân tích hạng vé và nhật ký giám sát ATTT Cấp độ 3'
  ]
};

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export default function App() {
  const [session, setSession] = useState(() => getStoredSession());
  const policy = getRolePolicy(session);

  const [activeTab, setActiveTab] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    const initialPolicy = getRolePolicy(getStoredSession());
    if (param && initialPolicy.allowedTabs.includes(param)) return param;
    return initialPolicy.defaultTab;
  });

  const [showLogin, setShowLogin] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [toast, setToast] = useState(null);
  const [backendOnline, setBackendOnline] = useState(true);

  const [summary, setSummary] = useState(null);
  const [airports, setAirports] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [aircrafts, setAircrafts] = useState([]);
  const [flights, setFlights] = useState([]);
  const [crew, setCrew] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [passengers, setPassengers] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [baggages, setBaggages] = useState([]);
  const [iotState, setIotState] = useState({ running: true, sensors: [] });
  const [maintenance, setMaintenance] = useState([]);
  const [aiLogs, setAiLogs] = useState([]);

  const [activityLogs, setActivityLogs] = useState([
    'Hệ thống SmartSky khởi chạy Full-Stack với 11 phân hệ nghiệp vụ & 10 Use Case.'
  ]);

  const toastTimerRef = useRef(null);

  const addLog = useCallback((msg) => {
    const ts = new Date().toTimeString().slice(0, 5);
    setActivityLogs((prev) => [`${ts} · ${msg}`, ...prev.slice(0, 14)]);
  }, []);

  const notify = useCallback((msg, isError = false) => {
    setToast({ msg, isError });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    if (!policy.allowedTabs.includes(activeTab)) {
      setActiveTab(policy.defaultTab);
    }
  }, [policy, activeTab]);

  // Ctrl + K global search shortcut
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowSearch((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShowSearch(false);
        setShowNotifMenu(false);
        setShowProfileMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      const [
        sumData, apData, rtData, acData, flData,
        crData, asgData, paxData, tkData, bagData,
        iotData, mroData, aiData
      ] = await Promise.all([
        apiFetch('/analytics/dashboard'),
        apiFetch('/airports'),
        apiFetch('/routes'),
        apiFetch('/aircrafts'),
        apiFetch('/flights'),
        apiFetch('/crew'),
        apiFetch('/crew/assignments'),
        apiFetch('/passengers'),
        apiFetch('/tickets'),
        apiFetch('/baggage'),
        apiFetch('/iot/sensors'),
        apiFetch('/maintenance'),
        apiFetch('/ai/logs')
      ]);

      setBackendOnline(true);
      setSummary(sumData);
      setAirports(apData);
      setRoutes(rtData);
      setAircrafts(acData);
      setFlights(flData);
      setCrew(crData);
      setAssignments(asgData);
      setPassengers(paxData);
      setTickets(tkData);
      setBaggages(bagData);
      setIotState(iotData);
      setMaintenance(mroData);
      setAiLogs(aiData);
    } catch {
      setBackendOnline(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const [sumData, iotData] = await Promise.all([
          apiFetch('/analytics/dashboard'),
          apiFetch('/iot/sensors')
        ]);
        setBackendOnline(true);
        setSummary(sumData);
        setIotState(iotData);
      } catch {
        setBackendOnline(false);
      }
    }, 2500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!session) return undefined;
    let idleTimer;
    const resetTimer = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        clearSession();
        setSession(null);
        setActiveTab(ROLE_POLICIES.DEMO.defaultTab);
        notify('Phiên làm việc JWT đã hết hạn sau 30 phút không thao tác (UC-01 A2).', true);
        addLog('Phiên JWT tự động đăng xuất do hết 30 phút không tương tác.');
      }, IDLE_TIMEOUT_MS);
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));
    resetTimer();
    return () => {
      clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [session, notify, addLog]);

  async function handleToggleIot() {
    if (!policy.perms.controlIot) {
      notify('Vai trò hiện tại không có quyền điều khiển cảm biến IoT.', true);
      return;
    }
    try {
      const nextRunning = !iotState.running;
      const res = await apiFetch(`/iot/toggle?enabled=${nextRunning}`, { method: 'POST' });
      setIotState((prev) => ({ ...prev, running: res.running }));
      notify(res.running ? 'Đã bật mô phỏng cảm biến IoT (chu kỳ 2,5s)!' : 'Đã tạm dừng luồng cảm biến IoT.');
      addLog(res.running ? 'Bật luồng cảm biến IoT mô phỏng.' : 'Tắt luồng cảm biến IoT mô phỏng.');
      loadAllData();
    } catch (err) {
      notify(err.message || 'Lỗi chuyển trạng thái IoT', true);
    }
  }

  async function handleCheckinQr(qrOrPnr, gate = 'G04') {
    try {
      const updated = await apiFetch('/qr/checkin', {
        method: 'POST',
        body: JSON.stringify({ qrOrPnr, gate })
      });
      const pnr = updated.booking?.pnrCode || qrOrPnr;
      const paxName = updated.booking?.passenger?.fullName || 'Hành khách';
      notify(`Check-in QR thành công cho ${paxName} (${pnr})!`);
      addLog(`Xác nhận Check-in QR vé ${pnr} (${paxName}) tại cửa ${gate}.`);
      setSelectedTicket(updated);
      await loadAllData();
      return true;
    } catch (err) {
      notify(err.message || 'Lỗi Check-in QR', true);
      return false;
    }
  }

  function handleLogout() {
    clearSession();
    setSession(null);
    setSelectedTicket(null);
    setShowProfileMenu(false);
    setActiveTab(ROLE_POLICIES.DEMO.defaultTab);
    notify('Đã đăng xuất phiên JWT. Hệ thống trở về chế độ Demo.');
    addLog('Người dùng đăng xuất phiên làm việc JWT.');
  }

  const [switchingRole, setSwitchingRole] = useState(false);

  async function handleQuickSwitchUser(username) {
    if (switchingRole) return;
    if (username === 'DEMO') {
      handleLogout();
      return;
    }
    if (session?.username === username) {
      setShowProfileMenu(false);
      return;
    }

    setSwitchingRole(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password: 'SmartSky@2026' })
      });
      saveSession(data);
      setSession(data);
      setSelectedTicket(null);
      setShowProfileMenu(false);
      const nextPolicy = ROLE_POLICIES[data.role] || ROLE_POLICIES.DEMO;
      setActiveTab(nextPolicy.defaultTab);
      notify(`Đã chuyển sang ${data.fullName} · Giao diện ${data.role}!`);
      addLog(`Chuyển nhanh phiên RBAC sang ${data.username} (${data.role}).`);
      await loadAllData();
    } catch (err) {
      notify(err.message || 'Không thể chuyển vai trò. Vui lòng đăng nhập lại.', true);
      setShowLogin(true);
    } finally {
      setSwitchingRole(false);
    }
  }

  const currentMeta = TAB_META[activeTab] || TAB_META[policy.defaultTab];
  const currentQuickUser = QUICK_USERS.find((u) => u.role === (session?.role || 'DEMO')) || QUICK_USERS[5];
  const displayName = session?.fullName?.replace(/\s*\([^)]*\)\s*$/, '') || 'Nhóm 8';
  const unreadCount = summary?.activeAlerts || 0;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-[#1e2438]">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        session={session}
        backendOnline={backendOnline}
        onOpenLogin={() => setShowLogin(true)}
      />

      <main className="flex-1 flex flex-col min-w-0 relative overflow-x-clip">
        {/* Atmospheric Hero Sky & Illustrated Airplane Backdrop (visible gently across top area matching mockup) */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden">
            <div
              className="absolute inset-0 opacity-75"
              style={{
                background:
                  'linear-gradient(125deg, rgba(226, 236, 255, 0.72) 0%, rgba(208, 224, 255, 0.45) 50%, rgba(196, 214, 255, 0.2) 100%)'
              }}
            />
            {/* Illustrated Modern Commercial Jet SVG upper-right matching mockup */}
            {activeTab === 'dashboard' && (
              <svg
                className="hidden md:block absolute -top-2 right-0 w-[440px] h-[200px] opacity-90"
                viewBox="0 0 460 200"
                fill="none"
              >
                <defs>
                  <linearGradient id="planeBody" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="65%" stopColor="#e2e8f8" />
                    <stop offset="100%" stopColor="#c7d2fe" />
                  </linearGradient>
                  <linearGradient id="tailWing" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" />
                    <stop offset="100%" stopColor="#818cf8" />
                  </linearGradient>
                </defs>
                {/* Soft clouds */}
                <path d="M180 140c25-18 60-20 92-8 25-22 68-22 102-4 22-14 58-10 86 6v66H150l30-60z" fill="#ffffff" opacity="0.52" />
                {/* Fuselage nose pointing lower-left/left-center cleanly */}
                <path d="M98 76 C 145 78, 250 104, 390 124 L 408 112 L 424 114 L 395 142 C 285 138, 160 116, 102 92 C 91 88, 89 76, 98 76 Z" fill="url(#planeBody)" />
                {/* Tail Fin */}
                <path d="M352 118 L 394 42 L 424 44 L 392 126 Z" fill="url(#tailWing)" />
                {/* Left Wing swept forward-back */}
                <path d="M214 102 L 106 164 L 138 172 L 260 114 Z" fill="#cbd5e1" opacity="0.92" />
                <path d="M214 102 L 106 164 L 120 166 L 238 106 Z" fill="#f8fafc" />
                {/* Far Wing */}
                <path d="M254 104 L 320 68 L 342 71 L 284 109 Z" fill="#dbeafe" />
                {/* Jet Engine */}
                <ellipse cx="190" cy="144" rx="14" ry="9" fill="#64748b" />
                <rect x="184" y="135" width="32" height="18" rx="8" fill="#e2e8f0" />
                {/* Windows strip */}
                <path d="M126 84 L 336 122" stroke="#475569" strokeWidth="2.4" strokeDasharray="3.5 3.5" opacity="0.7" />
                {/* Cockpit */}
                <path d="M104 79 L 116 80 L 114 85 L 102 83 Z" fill="#334155" opacity="0.8" />
              </svg>
            )}
          </div>

          {/* Top Navigation Bar + Greeting Hero */}
          <div className="relative z-20 px-5 lg:px-7 pt-4 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Left subtle telemetry status */}
              <div className="flex flex-wrap items-center gap-2">
                <span className={`badge ${policy.badgeClass}`} data-testid="active-role-badge">
                  {policy.shortLabel}
                </span>
                {policy.perms.controlIot && (
                  <button
                    onClick={handleToggleIot}
                    className={`badge cursor-pointer transition ${
                      iotState.running ? 'badge-green hover:bg-emerald-200' : 'badge-slate hover:bg-slate-200'
                    }`}
                    title="Nhấn để Bật / Tạm dừng mô phỏng IoT 2,5s"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${iotState.running ? 'bg-emerald-500 live-dot' : 'bg-slate-400'}`} />
                    IoT Live: {iotState.running ? 'Đang chạy' : 'Tắt'}
                  </button>
                )}
              </div>

              {/* Right Global Search Pill + Notification Bell + Avatar Dropdown matching mockup */}
              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => setShowSearch(true)}
                  className="flex items-center justify-between gap-4 bg-white/85 hover:bg-white backdrop-blur-md border border-white shadow-sm rounded-full px-4 py-2 text-xs text-slate-500 w-56 sm:w-72 transition"
                >
                  <span className="flex items-center gap-2 truncate">
                    <SearchIcon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                    <span className="truncate">Tìm chuyến bay, hành khách, mã đặt chỗ...</span>
                  </span>
                  <kbd className="hidden sm:inline-block whitespace-nowrap flex-shrink-0 px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-500 rounded">
                    Ctrl + K
                  </kbd>
                </button>

                {/* Notification Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifMenu((p) => !p);
                      setShowProfileMenu(false);
                    }}
                    className="w-9 h-9 rounded-full bg-white/85 hover:bg-white border border-white shadow-sm flex items-center justify-center text-slate-600 relative transition"
                    title="Thông báo & Cảnh báo"
                  >
                    <BellIcon className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white absolute top-1.5 right-1.5" />
                    )}
                  </button>

                  {showNotifMenu && (
                    <div className="absolute right-0 mt-2 w-80 bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl border border-indigo-100 p-3 z-50 text-xs">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-indigo-50">
                        <span className="font-bold text-[#1e2438]">Cảnh báo &amp; Sự kiện mới</span>
                        <span className="badge badge-indigo">{unreadCount} cảnh báo</span>
                      </div>
                      <div className="max-h-60 overflow-y-auto divide-y divide-indigo-50">
                        {(summary?.recentEvents || []).slice(0, 6).map((ev, i) => (
                          <div key={i} className="py-2 space-y-0.5">
                            <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                              <span className="font-bold text-indigo-600">{ev.topic}</span>
                              <span>{ev.time}</span>
                            </div>
                            <div className="text-slate-700 leading-snug">{ev.message}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Avatar Dropdown & 1-click Role Switcher */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu((p) => !p);
                      setShowNotifMenu(false);
                    }}
                    className="flex items-center gap-1.5 bg-white/85 hover:bg-white border border-white shadow-sm rounded-full pl-1 pr-2.5 py-1 transition"
                  >
                    <span className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-600 to-violet-500 text-white text-[11px] font-bold flex items-center justify-center">
                      {currentQuickUser.initials}
                    </span>
                    <span className="text-xs text-slate-500 font-bold">▾</span>
                  </button>

                  {showProfileMenu && (
                    <div
                      className="absolute right-0 mt-2 w-72 bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl border border-indigo-100 p-3 z-50 text-xs space-y-2.5"
                      data-testid="quick-role-switcher"
                    >
                      <div className="pb-2 border-b border-indigo-50">
                        <div className="font-bold text-[#1e2438] text-sm">{displayName}</div>
                        <div className="text-[11px] text-slate-500">{policy.label}</div>
                      </div>

                      <div>
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                          Chuyển nhanh vai trò RBAC
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {QUICK_USERS.map((u) => {
                            const isCurrent = (session?.role || 'DEMO') === u.role;
                            return (
                              <button
                                key={u.role}
                                type="button"
                                data-quick-role={u.role}
                                disabled={switchingRole}
                                onClick={() => handleQuickSwitchUser(u.username)}
                                className={`px-2.5 py-1.5 rounded-xl font-semibold text-[11px] text-left border transition truncate ${
                                  isCurrent
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                    : 'bg-slate-50 hover:bg-indigo-50 text-slate-700 border-slate-200'
                                }`}
                              >
                                {u.short}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-1 border-t border-indigo-50 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            setShowLogin(true);
                          }}
                          className="flex-1 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold transition"
                        >
                          Đăng nhập JWT
                        </button>
                        {session && (
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold transition"
                          >
                            Đăng xuất
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Hero Greeting Title Block matching mockup */}
            <div className="mt-4 max-w-2xl">
              <div className="text-xs font-semibold text-[#5a668a]">
                Chào mừng quay trở lại, {displayName}
              </div>
              <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#1e2438] tracking-tight mt-0.5 leading-tight">
                {currentMeta[0]}
              </h1>
              <p className="text-[13px] text-[#5c6784] mt-1">{currentMeta[1]}</p>
            </div>
          </div>
        </div>

        {/* Toast feedback */}
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 max-w-md text-xs font-medium px-4 py-3 rounded-2xl shadow-2xl border flex items-center justify-between gap-3 ${
              toast.isError
                ? 'bg-rose-700 text-white border-rose-800'
                : 'bg-[#1e2438] text-white border-indigo-900'
            }`}
          >
            <span>{toast.msg}</span>
            <button
              onClick={() => setToast(null)}
              className="text-slate-300 hover:text-white font-bold text-base leading-none"
            >
              ×
            </button>
          </div>
        )}

        {/* Active Module View */}
        <div className="px-5 lg:px-7 pb-7 pt-2 flex-1 relative z-10">
          {activeTab === 'dashboard' && policy.allowedTabs.includes('dashboard') && (
            <DashboardPage
              summary={summary}
              airports={airports}
              routes={routes}
              flights={flights}
              allowedTabs={policy.allowedTabs}
              onNavigateTab={setActiveTab}
            />
          )}
          {activeTab === 'operations' && policy.allowedTabs.includes('operations') && (
            <OperationsPage
              airports={airports}
              routes={routes}
              aircrafts={aircrafts}
              flights={flights}
              perms={policy.perms}
              onRefresh={loadAllData}
              notify={notify}
              onAddLog={addLog}
            />
          )}
          {activeTab === 'fleet' && policy.allowedTabs.includes('fleet') && (
            <FleetCrewPage
              aircrafts={aircrafts}
              crew={crew}
              flights={flights}
              assignments={assignments}
              perms={policy.perms}
              onRefresh={loadAllData}
              notify={notify}
              onAddLog={addLog}
            />
          )}
          {activeTab === 'passengers' && policy.allowedTabs.includes('passengers') && (
            <BookingQrPage
              flights={flights}
              tickets={tickets}
              session={session}
              perms={policy.perms}
              onOpenQrModal={setSelectedTicket}
              onCheckinQr={handleCheckinQr}
              onRefresh={loadAllData}
              notify={notify}
              onAddLog={addLog}
            />
          )}
          {activeTab === 'baggage_iot' && policy.allowedTabs.includes('baggage_iot') && (
            <BaggageIotPage
              baggages={baggages}
              tickets={tickets}
              iotState={iotState}
              perms={policy.perms}
              onToggleIot={handleToggleIot}
              onRefresh={loadAllData}
              notify={notify}
              onAddLog={addLog}
            />
          )}
          {activeTab === 'maint_ai' && policy.allowedTabs.includes('maint_ai') && (
            <MaintAiPage
              aircrafts={aircrafts}
              flights={flights}
              maintenance={maintenance}
              aiLogs={aiLogs}
              perms={policy.perms}
              onRefresh={loadAllData}
              notify={notify}
              onAddLog={addLog}
            />
          )}
          {activeTab === 'reports' && policy.allowedTabs.includes('reports') && (
            <ReportsPage
              summary={summary}
              logs={activityLogs}
              onRefresh={loadAllData}
            />
          )}
        </div>
      </main>

      <GlobalSearchModal
        isOpen={showSearch}
        onClose={() => setShowSearch(false)}
        onNavigate={setActiveTab}
        allowedTabs={policy.allowedTabs}
      />

      {showLogin && (
        <LoginModal
          onLoginSuccess={(data) => {
            setSession(data);
            setShowLogin(false);
            setSelectedTicket(null);
            const nextPolicy = ROLE_POLICIES[data.role] || ROLE_POLICIES.DEMO;
            setActiveTab(nextPolicy.defaultTab);
            notify(`Xin chào ${data.fullName} · Đã kích hoạt phân hệ theo quyền ${data.role}!`);
            addLog(`Đăng nhập thành công tài khoản ${data.username} (${data.role}).`);
            loadAllData();
          }}
          onClose={() => setShowLogin(false)}
        />
      )}

      <QrTicketModal
        ticket={selectedTicket}
        canCheckin={policy.perms.checkinQr}
        onClose={() => setSelectedTicket(null)}
        onCheckin={(qrPayload) =>
          handleCheckinQr(qrPayload, selectedTicket?.booking?.flight?.gate || 'G04')
        }
      />
    </div>
  );
}
