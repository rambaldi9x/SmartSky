import React, { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, clearSession, getStoredSession } from './api/client.js';
import { getInitials, getRolePolicy, ROLE_POLICIES } from './utils/rbac.js';
import Sidebar from './components/Sidebar.jsx';
import LoginPage from './components/LoginPage.jsx';
import LoginModal from './components/LoginModal.jsx';
import NotificationSettingsModal from './components/NotificationSettingsModal.jsx';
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
    'Quản lý mạng cảng hàng không chuẩn IATA, đường bay và điều phối lịch bay thời gian thực'
  ],
  fleet: [
    'Đội tàu bay & Tổ bay',
    'Theo dõi giờ bay tích lũy đội tàu bay và phân công phi công, tiếp viên theo chuẩn an toàn'
  ],
  passengers: [
    'Hành khách, Đặt chỗ & Vé QR',
    'Đặt vé trực tuyến giữ chỗ theo thời gian thực, cấp thẻ lên tàu QR và làm thủ tục nhanh'
  ],
  baggage_iot: [
    'Hành lý & Dịch vụ Mặt đất IoT',
    'Theo dõi hành trình kiện hành lý RFID 4 chặng và luồng cảm biến sân đỗ thời gian thực'
  ],
  maint_ai: [
    'Bảo dưỡng & AI Dự báo',
    'Lập lịch bảo dưỡng kỹ thuật tự động khóa tàu bay và AI dự báo nguy cơ trễ chuyến'
  ],
  reports: [
    'Báo cáo & Thống kê vận hành',
    'Tổng hợp hiệu quả khai thác, cơ cấu doanh thu và nhật ký kiểm toán hệ thống'
  ]
};

function getTabMeta(tab, role) {
  if (tab === 'operations' && role === 'PASSENGER') {
    return [
      'Lịch bay & Cửa khởi hành',
      'Tra cứu lịch trình chuyến bay, giờ cất/hạ cánh và cửa khởi hành theo thời gian thực'
    ];
  }
  if (tab === 'operations' && role === 'GROUND') {
    return [
      'Điều phối Lịch bay & Cửa khởi hành',
      'Theo dõi lịch bay hiện hành và cập nhật trạng thái lên tàu tại cửa khởi hành'
    ];
  }
  if (tab === 'passengers' && role === 'PASSENGER') {
    return [
      'Đặt vé & Thẻ lên tàu QR',
      'Đặt vé trực tuyến, chọn ghế theo sơ đồ khoang và sử dụng thẻ lên tàu điện tử'
    ];
  }
  return TAB_META[tab] || TAB_META.dashboard;
}

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export default function App() {
  const [session, setSession] = useState(() => getStoredSession());
  const policy = getRolePolicy(session);

  const [activeTab, setActiveTab] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('tab');
    const initialPolicy = getRolePolicy(getStoredSession());
    if (!initialPolicy) return 'dashboard';
    if (param && initialPolicy.allowedTabs.includes(param)) return param;
    return initialPolicy.defaultTab;
  });

  const [showLogin, setShowLogin] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showNotifSettings, setShowNotifSettings] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [notifFeed, setNotifFeed] = useState({ unreadCount: 0, settings: null, items: [] });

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
  const [tickets, setTickets] = useState([]);
  const [baggages, setBaggages] = useState([]);
  const [iotState, setIotState] = useState({ running: true, sensors: [] });
  const [maintenance, setMaintenance] = useState([]);
  const [aiLogs, setAiLogs] = useState([]);

  const [activityLogs, setActivityLogs] = useState([
    'Phiên làm việc JWT SmartSky đã sẵn sàng.'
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
    if (policy && !policy.allowedTabs.includes(activeTab)) {
      setActiveTab(policy.defaultTab);
    }
  }, [policy, activeTab]);

  useEffect(() => {
    if (!session) return undefined;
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
  }, [session]);

  const loadAllData = useCallback(async () => {
    if (!session) return;
    try {
      const [
        sumData, apData, rtData, acData, flData,
        crData, asgData, tkData, bagData,
        iotData, mroData, aiData, notifData
      ] = await Promise.all([
        apiFetch('/analytics/dashboard'),
        apiFetch('/airports'),
        apiFetch('/routes'),
        apiFetch('/aircrafts'),
        apiFetch('/flights'),
        apiFetch('/crew'),
        apiFetch('/crew/assignments'),
        apiFetch('/tickets'),
        apiFetch('/baggage'),
        apiFetch('/iot/sensors'),
        apiFetch('/maintenance'),
        apiFetch('/ai/logs'),
        apiFetch('/notifications/me').catch(() => ({ unreadCount: 0, settings: null, items: [] }))
      ]);

      setBackendOnline(true);
      setSummary(sumData);
      setAirports(apData);
      setRoutes(rtData);
      setAircrafts(acData);
      setFlights(flData);
      setCrew(crData);
      setAssignments(asgData);
      setTickets(tkData);
      setBaggages(bagData);
      setIotState(iotData);
      setMaintenance(mroData);
      setAiLogs(aiData);
      if (notifData) setNotifFeed(notifData);
    } catch {
      setBackendOnline(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      loadAllData();
    }
  }, [session, loadAllData]);

  useEffect(() => {
    if (!session) return undefined;
    const timer = setInterval(async () => {
      try {
        const [sumData, iotData, notifData] = await Promise.all([
          apiFetch('/analytics/dashboard'),
          apiFetch('/iot/sensors'),
          apiFetch('/notifications/me').catch(() => null)
        ]);
        setBackendOnline(true);
        setSummary(sumData);
        setIotState(iotData);
        if (notifData) setNotifFeed(notifData);
      } catch {
        setBackendOnline(false);
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [session]);

  async function handleSaveNotifSettings(newSettings) {
    try {
      const updated = await apiFetch('/notifications/settings', {
        method: 'PUT',
        body: JSON.stringify(newSettings)
      });
      setNotifFeed(updated);
      notify(`Đã lưu cài đặt thông báo riêng cho tài khoản @${session?.username}!`);
    } catch (err) {
      notify(err.message || 'Lỗi lưu cài đặt thông báo', true);
    }
  }

  async function handleMarkAllNotifRead() {
    try {
      const updated = await apiFetch('/notifications/read-all', { method: 'POST' });
      setNotifFeed(updated);
    } catch {
      // ignore read-all error
    }
  }

  useEffect(() => {
    if (!session) return undefined;
    let idleTimer;
    const resetTimer = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        clearSession();
        setSession(null);
        notify('Phiên làm việc JWT đã hết hạn sau 30 phút không thao tác (UC-01 A2).', true);
      }, IDLE_TIMEOUT_MS);
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer));
    resetTimer();
    return () => {
      clearTimeout(idleTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [session, notify]);

  async function handleToggleIot() {
    if (!policy?.perms.controlIot) {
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
    setShowNotifMenu(false);
    setShowSearch(false);
  }

  function handleAuthenticated(data) {
    setSession(data);
    setShowLogin(false);
    setSelectedTicket(null);
    setShowProfileMenu(false);
    const nextPolicy = ROLE_POLICIES[data.role] || ROLE_POLICIES.PASSENGER;
    setActiveTab(nextPolicy.defaultTab);
    notify(`Xin chào ${data.fullName} · Đã kích hoạt phân hệ theo quyền ${data.role}!`);
    addLog(`Đăng nhập thành công tài khoản ${data.username} (${data.role}).`);
  }

  // Gate entire workspace behind real JWT authentication when not logged in
  if (!session || !policy) {
    return (
      <>
        <LoginPage onLoginSuccess={handleAuthenticated} />
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 max-w-md text-xs font-medium px-4 py-3 rounded-2xl shadow-2xl border flex items-center justify-between gap-3 ${
              toast.isError
                ? 'bg-rose-700 text-white border-rose-800'
                : 'bg-[#1e2438] text-white border-indigo-900'
            }`}
          >
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)} className="text-slate-300 hover:text-white font-bold text-base leading-none">
              ×
            </button>
          </div>
        )}
      </>
    );
  }

  const currentMeta = getTabMeta(activeTab, session.role);
  const displayName = session.fullName?.replace(/\s*\([^)]*\)\s*$/, '') || session.username;
  const initials = getInitials(session.fullName, session.role);
  const unreadCount = notifFeed?.unreadCount ?? 0;
  const userNotifItems = notifFeed?.items || [];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row text-[#1e2438]">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        session={session}
        backendOnline={backendOnline}
      />

      <main className="flex-1 flex flex-col min-w-0 relative overflow-x-clip">
        <div className="relative">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-56 overflow-hidden">
            <div
              className="absolute inset-0 opacity-75"
              style={{
                background:
                  'linear-gradient(125deg, rgba(226, 236, 255, 0.72) 0%, rgba(208, 224, 255, 0.45) 50%, rgba(196, 214, 255, 0.2) 100%)'
              }}
            />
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
                <path d="M180 140c25-18 60-20 92-8 25-22 68-22 102-4 22-14 58-10 86 6v66H150l30-60z" fill="#ffffff" opacity="0.52" />
                <path d="M98 76 C 145 78, 250 104, 390 124 L 408 112 L 424 114 L 395 142 C 285 138, 160 116, 102 92 C 91 88, 89 76, 98 76 Z" fill="url(#planeBody)" />
                <path d="M352 118 L 394 42 L 424 44 L 392 126 Z" fill="url(#tailWing)" />
                <path d="M214 102 L 106 164 L 138 172 L 260 114 Z" fill="#cbd5e1" opacity="0.92" />
                <path d="M214 102 L 106 164 L 120 166 L 238 106 Z" fill="#f8fafc" />
                <path d="M254 104 L 320 68 L 342 71 L 284 109 Z" fill="#dbeafe" />
                <ellipse cx="190" cy="144" rx="14" ry="9" fill="#64748b" />
                <rect x="184" y="135" width="32" height="18" rx="8" fill="#e2e8f0" />
                <path d="M126 84 L 336 122" stroke="#475569" strokeWidth="2.4" strokeDasharray="3.5 3.5" opacity="0.7" />
                <path d="M104 79 L 116 80 L 114 85 L 102 83 Z" fill="#334155" opacity="0.8" />
              </svg>
            )}
          </div>

          <div className="relative z-20 px-5 lg:px-7 pt-4 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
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
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${iotState.running ? 'bg-emerald-500 live-dot' : 'bg-slate-400'}`} />
                    IoT Live: {iotState.running ? 'Đang chạy' : 'Tắt'}
                  </button>
                )}
              </div>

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
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl border border-indigo-100 p-3.5 z-50 text-xs space-y-2.5">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-indigo-50">
                        <div>
                          <div className="font-bold text-[#1e2438]">Thông báo của @{session.username}</div>
                          <div className="text-[10.5px] text-slate-400">Lọc theo cài đặt tài khoản</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={handleMarkAllNotifRead}
                              className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[10.5px] transition"
                            >
                              Đã đọc ({unreadCount})
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setShowNotifMenu(false);
                              setShowNotifSettings(true);
                            }}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[10.5px] transition"
                          >
                            Cài đặt
                          </button>
                        </div>
                      </div>
                      <div className="max-h-64 overflow-y-auto divide-y divide-indigo-50">
                        {userNotifItems.slice(0, 8).map((ev, i) => (
                          <div key={ev.id || i} className="py-2 space-y-0.5 flex items-start gap-2">
                            <span
                              className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                                ev.unread ? 'bg-indigo-600' : 'bg-slate-200'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                                <span className="font-bold text-indigo-600">{ev.topic}</span>
                                <span>{ev.time}</span>
                              </div>
                              <div className="text-slate-700 leading-snug">{ev.message}</div>
                            </div>
                          </div>
                        ))}
                        {userNotifItems.length === 0 && (
                          <div className="py-5 text-center text-slate-400">
                            Chưa có thông báo nào phù hợp với bộ lọc tài khoản của bạn.
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowNotifMenu(false);
                          setShowNotifSettings(true);
                        }}
                        className="w-full py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] transition"
                      >
                        Tùy chỉnh loại thông báo nhận tới
                      </button>
                    </div>
                  )}
                </div>

                {/* Clean Authenticated User Menu (NO quick-switch / NO displayed credentials) */}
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
                      {initials}
                    </span>
                    <span className="text-xs text-slate-500 font-bold">▾</span>
                  </button>

                  {showProfileMenu && (
                    <div className="absolute right-0 mt-2 w-64 bg-white/95 backdrop-blur-xl rounded-2xl shadow-xl border border-indigo-100 p-3.5 z-50 text-xs space-y-3">
                      <div className="pb-2.5 border-b border-indigo-50 space-y-1">
                        <div className="font-bold text-[#1e2438] text-sm">{displayName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">@{session.username}</div>
                        <span className={`badge ${policy.badgeClass}`}>{policy.label}</span>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            setShowNotifSettings(true);
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-left transition"
                        >
                          Cài đặt thông báo cá nhân
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false);
                            setShowLogin(true);
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-left transition"
                        >
                          Đổi tài khoản làm việc
                        </button>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-left transition"
                        >
                          Đăng xuất tài khoản
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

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

        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 max-w-md text-xs font-medium px-4 py-3 rounded-2xl shadow-2xl border flex items-center justify-between gap-3 ${
              toast.isError
                ? 'bg-rose-700 text-white border-rose-800'
                : 'bg-[#1e2438] text-white border-indigo-900'
            }`}
          >
            <span>{toast.msg}</span>
            <button onClick={() => setToast(null)} className="text-slate-300 hover:text-white font-bold text-base leading-none">
              ×
            </button>
          </div>
        )}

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
              iotState={iotState}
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
              session={session}
              notify={notify}
              onAddLog={addLog}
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
          onLoginSuccess={handleAuthenticated}
          onClose={() => setShowLogin(false)}
        />
      )}

      <NotificationSettingsModal
        isOpen={showNotifSettings}
        session={session}
        settings={notifFeed?.settings}
        onSave={handleSaveNotifSettings}
        onClose={() => setShowNotifSettings(false)}
      />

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
