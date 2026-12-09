import React, { useMemo, useState } from 'react';
import {
  ArcElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip
} from 'chart.js';
import { Doughnut, Line } from 'react-chartjs-2';
import GlassSelect from '../components/GlassSelect.jsx';
import {
  ClockIcon,
  CoinIcon,
  MapPinIcon,
  PlaneIcon,
  QrMiniIcon,
  SensorMiniIcon,
  SparkleIcon,
  TicketIcon,
  WrenchAiIcon
} from '../components/Icons.jsx';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

const AIRPORT_COORDS = {
  HAN: { x: 108, y: 42, labelX: 120, labelY: 42 },
  DAD: { x: 130, y: 126, labelX: 140, labelY: 129 },
  CXR: { x: 148, y: 174, labelX: 158, labelY: 177 },
  SGN: { x: 112, y: 206, labelX: 124, labelY: 208 },
  PQC: { x: 64, y: 214, labelX: 54, labelY: 230 },
  VCA: { x: 104, y: 234, labelX: 116, labelY: 238 }
};

const ROUTE_ARCS = [
  { from: 'HAN', to: 'DAD', curve: 'M 108 42 Q 104 88 130 126' },
  { from: 'HAN', to: 'CXR', curve: 'M 108 42 Q 100 112 148 174' },
  { from: 'HAN', to: 'SGN', curve: 'M 108 42 Q 70 132 112 206' },
  { from: 'HAN', to: 'PQC', curve: 'M 108 42 Q 44 132 64 214' },
  { from: 'HAN', to: 'VCA', curve: 'M 108 42 Q 66 150 104 234' },
  { from: 'SGN', to: 'DAD', curve: 'M 112 206 Q 134 166 130 126' },
  { from: 'SGN', to: 'CXR', curve: 'M 112 206 Q 134 196 148 174' }
];

const HUB_WEATHER = {
  HAN: { temp: '30°C', sky: 'Mây nhẹ', wind: '12 km/h' },
  SGN: { temp: '32°C', sky: 'Nắng ấm', wind: '14 km/h' },
  DAD: { temp: '29°C', sky: 'Gió biển', wind: '16 km/h' },
  CXR: { temp: '31°C', sky: 'Quang đãng', wind: '11 km/h' },
  PQC: { temp: '28°C', sky: 'Mưa nhẹ', wind: '18 km/h' },
  VCA: { temp: '31°C', sky: 'Ít mây', wind: '9 km/h' }
};

function formatRevMillion(vnd) {
  return ((vnd || 0) / 1e6).toLocaleString('vi-VN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function classifyEvent(topic = '') {
  const t = topic.toUpperCase();
  if (t.startsWith('AI_')) return { tag: 'AI', cls: 'bg-indigo-100 text-indigo-700', Icon: SparkleIcon };
  if (t.includes('QR') || t.startsWith('BOOKING')) return { tag: 'QR', cls: 'bg-emerald-100 text-emerald-700', Icon: QrMiniIcon };
  if (t.startsWith('IOT') || t.startsWith('BAG')) return { tag: 'IoT', cls: 'bg-amber-100 text-amber-700', Icon: SensorMiniIcon };
  if (t.startsWith('MRO')) return { tag: 'Bảo dưỡng', cls: 'bg-orange-100 text-orange-700', Icon: WrenchAiIcon };
  return { tag: 'Hệ thống', cls: 'bg-slate-100 text-slate-700', Icon: PlaneIcon };
}

const otpTargetPlugin = {
  id: 'otpTargetLine',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea || !scales.y) return;
    const y85 = scales.y.getPixelForValue(85);

    ctx.save();
    // Dashed target line at 85%
    ctx.beginPath();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#7c6ef6';
    ctx.lineWidth = 1.4;
    ctx.moveTo(chartArea.left, y85);
    ctx.lineTo(chartArea.right, y85);
    ctx.stroke();
    ctx.setLineDash([]);

    // Value labels above each point + rounded pill on last point
    const meta = chart.getDatasetMeta(0);
    const data = chart.data.datasets[0]?.data || [];
    ctx.font = '600 11px "Be Vietnam Pro", sans-serif';
    ctx.textAlign = 'center';

    meta.data.forEach((pt, idx) => {
      const val = Math.round(Number(data[idx] ?? 0));
      if (idx === meta.data.length - 1) {
        const label = `${val}%`;
        const w = 44;
        const h = 21;
        const x = Math.min(chartArea.right - w / 2, pt.x);
        const y = Math.min(chartArea.bottom - h - 2, pt.y + 8);
        ctx.fillStyle = '#5356e4';
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y, w, h, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x, y + h / 2 + 0.5);
      } else {
        ctx.fillStyle = '#334155';
        ctx.textAlign = idx === 0 ? 'left' : 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${val}%`, idx === 0 ? pt.x + 2 : pt.x, pt.y - 7);
      }
    });
    ctx.restore();
  }
};

export default function DashboardPage({
  summary,
  airports = [],
  routes = [],
  flights = [],
  onNavigateTab,
  allowedTabs = []
}) {
  const [selectedHubCode, setSelectedHubCode] = useState('HAN');

  const routeShares = useMemo(() => {
    if (summary?.routeShares?.length) return summary.routeShares;
    return (summary?.revenueByRoute || []).map((r) => ({
      route: r.route,
      revenueMillion: r.revenueMillion,
      sharePercent: 0
    }));
  }, [summary]);

  const topRoutes = useMemo(() => routeShares.slice(0, 3), [routeShares]);
  const selectedHubAirport = useMemo(
    () => airports.find((a) => a.airportCode === selectedHubCode) || airports[0] || {
      airportCode: 'HAN',
      name: 'Cảng HKQT Nội Bài',
      city: 'Hà Nội',
      status: 'Hoạt động'
    },
    [airports, selectedHubCode]
  );

  if (!summary) {
    return (
      <div className="glass-card rounded-3xl p-10 text-center text-sm font-medium text-indigo-700">
        Đang đồng bộ dữ liệu thời gian thực từ Spring Boot 3 & PostgreSQL...
      </div>
    );
  }

  const otpVal = Number(summary.otpPercent ?? 80);
  const clampedOtp = Math.max(0, Math.min(100, Math.round(otpVal)));
  const ringRadius = 21;
  const ringCircum = 2 * Math.PI * ringRadius;
  const ringDash = (clampedOtp / 100) * ringCircum;

  const otpDays = summary.otpTrend7Days?.map((d) => d.day) || ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'Hôm nay'];
  const otpValues = summary.otpTrend7Days?.map((d) => d.otp) || [88, 91, 86, 93, 89, 90, otpVal];

  const lineData = {
    labels: otpDays,
    datasets: [
      {
        label: 'OTP thực tế (%)',
        data: otpValues,
        borderColor: '#5b5ce6',
        borderWidth: 2.5,
        backgroundColor: (ctx) => {
          const chart = ctx.chart;
          const { chartArea, ctx: c } = chart;
          if (!chartArea) return 'rgba(99, 102, 241, 0.18)';
          const grad = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          grad.addColorStop(0, 'rgba(99, 102, 241, 0.28)');
          grad.addColorStop(1, 'rgba(139, 92, 246, 0.03)');
          return grad;
        },
        fill: true,
        tension: 0.28,
        pointRadius: 4.5,
        pointHoverRadius: 6,
        pointBorderWidth: 2,
        pointBorderColor: '#ffffff',
        pointBackgroundColor: '#5b5ce6'
      }
    ]
  };

  const donutRoutes = routeShares.filter((r) => Number(r.revenueMillion) > 0);
  const effectiveDonut = donutRoutes.length > 0 ? donutRoutes.slice(0, 4) : [
    { route: 'HAN → SGN', revenueMillion: 6.05, sharePercent: 50 },
    { route: 'HAN → DAD', revenueMillion: 4.2, sharePercent: 34.7 },
    { route: 'HAN → PQC', revenueMillion: 1.85, sharePercent: 15.3 }
  ];
  const DONUT_COLORS = ['#6d5dfc', '#7c96f8', '#9eb6fa', '#c5d4fc'];

  const donutData = {
    labels: effectiveDonut.map((r) => r.route.replace('→', '–')),
    datasets: [
      {
        data: effectiveDonut.map((r) => r.revenueMillion),
        backgroundColor: DONUT_COLORS.slice(0, effectiveDonut.length),
        borderWidth: 3,
        borderColor: '#ffffff',
        hoverOffset: 5
      }
    ]
  };

  const totalRevMillionDisplay = formatRevMillion(summary.totalRevenueVnd);
  const hubWeather = HUB_WEATHER[selectedHubAirport.airportCode] || HUB_WEATHER.HAN;
  const upcoming = summary.upcomingFlights?.length
    ? summary.upcomingFlights.slice(0, 3)
    : flights.slice(0, 3).map((f) => ({
        flightId: f.flightId,
        flightNo: f.flightNo,
        origin: f.route?.originCode,
        dest: f.route?.destCode,
        depTime: f.depTime,
        status: f.status
      }));

  const recentEvents = (summary.recentEvents || []).slice(0, 4);
  const aiBox = summary.aiHighlight || {
    flightNo: 'SS804',
    destCode: 'DAD',
    delayProb: 68,
    advice: 'Đề xuất: điều chỉnh phương án mặt đất để giảm thời gian quay đầu.'
  };

  const statusPill = (status) => {
    if (status === 'Đúng giờ') return { cls: 'badge-green', dot: 'bg-emerald-500' };
    if (status === 'Đang lên tàu') return { cls: 'badge-blue', dot: 'bg-indigo-600' };
    if (status === 'Trễ chuyến') return { cls: 'badge-red', dot: 'bg-amber-600' };
    return { cls: 'badge-slate', dot: 'bg-slate-400' };
  };

  const canNav = (tab) => allowedTabs.includes(tab);

  return (
    <section className="space-y-4">
      {/* Row 1: 4 Crisp KPI Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1 */}
        <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <PlaneIcon className="w-4 h-4" />
              </span>
              <span className="text-[13px] font-semibold text-slate-600">Tổng chuyến bay</span>
            </div>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="text-[28px] font-extrabold text-[#1c2341] leading-none">
                {summary.totalFlights}
              </div>
              <div className="text-[11.5px] font-semibold text-emerald-600 mt-2">
                ▲ {airports.length || 6} cảng · {routes.length || 6} tuyến
              </div>
            </div>
            <svg className="w-20 h-9 text-indigo-500" viewBox="0 0 80 36" fill="none">
              <path
                d="M4 28 C 16 26, 22 14, 34 21 C 46 28, 56 12, 76 15"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ClockIcon className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-semibold text-slate-600">Tỷ lệ đúng giờ (OTP)</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-[28px] font-extrabold text-[#1c2341] leading-none">
                {clampedOtp}%
              </div>
              <div className="text-[11.5px] font-semibold text-emerald-600 mt-2">
                {clampedOtp >= 85 ? '▲ Đạt mục tiêu (≥ 85%)' : '● Mục tiêu hãng: 85%'}
              </div>
            </div>
            <div className="relative w-14 h-14 flex items-center justify-center flex-shrink-0">
              <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
                <circle cx="28" cy="28" r={ringRadius} stroke="#e2e8f0" strokeWidth="5.5" fill="none" />
                <circle
                  cx="28"
                  cy="28"
                  r={ringRadius}
                  stroke={clampedOtp >= 85 ? '#10b981' : '#0f9f7a'}
                  strokeWidth="5.5"
                  strokeDasharray={`${ringDash} ${ringCircum}`}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <span className="absolute text-[11px] font-extrabold text-[#1c2341]">{clampedOtp}%</span>
            </div>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
              <CoinIcon className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-semibold text-slate-600">Doanh thu</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[26px] font-extrabold text-[#1c2341] leading-none">
                  {totalRevMillionDisplay}
                </span>
                <span className="text-xs font-semibold text-slate-500">triệu đồng</span>
              </div>
              <div className="text-[11.5px] font-semibold text-emerald-600 mt-2">
                ▲ {summary.activeAlerts} cảnh báo kỹ thuật
              </div>
            </div>
            <div className="flex items-end gap-1 h-9 pb-0.5">
              {[38, 52, 65, 76, 88, 100].map((h, i) => (
                <span
                  key={i}
                  style={{ height: `${h}%` }}
                  className={`w-1.5 rounded-t ${i < 2 ? 'bg-indigo-200' : i < 4 ? 'bg-teal-300' : 'bg-emerald-500'}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <TicketIcon className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-semibold text-slate-600">Vé đã phát hành</span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <div className="text-[28px] font-extrabold text-[#1c2341] leading-none">
                {summary.totalTickets}
              </div>
              <div className="text-[11.5px] font-semibold text-emerald-600 mt-2">
                ▲ {summary.checkedInTickets || 0} đã Check-in QR
              </div>
            </div>
            <svg className="w-20 h-9 text-violet-500" viewBox="0 0 80 36" fill="none">
              <path
                d="M4 27 C 18 28, 28 12, 42 20 C 54 27, 64 10, 76 14"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Row 2: 3-Column Bento Grid (Vietnam Map + OTP Chart + Airport Hub & Upcoming) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Map + Active Routes (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <PlaneIcon className="w-4 h-4 text-indigo-600" />
              <h2 className="text-[14.5px] font-bold text-[#1e2438]">Mạng bay &amp; Sân bay chính</h2>
            </div>
            {canNav('operations') && (
              <button
                onClick={() => onNavigateTab('operations')}
                className="text-slate-400 hover:text-indigo-600 font-bold text-sm px-1 transition"
                title="Mở Sân bay & Lịch bay"
              >
                ›
              </button>
            )}
          </div>

          <div className="grid grid-cols-12 gap-2 items-center flex-1">
            {/* Interactive Stylized Vietnam Flight Map */}
            <div className="col-span-7 flex items-center justify-center">
              <svg viewBox="0 0 205 260" className="w-full max-h-[215px]">
                <defs>
                  <linearGradient id="vnLand" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#c7d2fe" />
                    <stop offset="100%" stopColor="#a5b4fc" />
                  </linearGradient>
                  <radialGradient id="globeBg" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#eef2ff" />
                    <stop offset="100%" stopColor="#e2e8f0" stopOpacity="0.45" />
                  </radialGradient>
                </defs>
                <circle cx="102" cy="134" r="95" fill="url(#globeBg)" />
                {/* Stylized Vietnam landmass S-curve */}
                <path
                  d="M94 18 L122 22 L134 42 L118 68 L119 96 L138 124 L156 154 L154 184 L134 210 L106 238 L92 232 L98 202 L116 178 L114 142 L96 102 L90 66 L76 40 Z"
                  fill="url(#vnLand)"
                  opacity="0.72"
                />
                {/* Dashed Animated Flight Arcs */}
                {ROUTE_ARCS.map((arc, i) => (
                  <path
                    key={i}
                    d={arc.curve}
                    fill="none"
                    stroke="#5b5ce6"
                    strokeWidth="1.5"
                    strokeDasharray="3.5 3.5"
                    opacity="0.78"
                  />
                ))}
                {/* Airport Nodes */}
                {Object.entries(AIRPORT_COORDS).map(([code, pos]) => {
                  const active = code === selectedHubAirport.airportCode;
                  return (
                    <g
                      key={code}
                      className="cursor-pointer"
                      onClick={() => setSelectedHubCode(code)}
                    >
                      {active && (
                        <circle cx={pos.x} cy={pos.y} r="9" fill="#6366f1" opacity="0.22" />
                      )}
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={active ? 5 : 4}
                        fill={active ? '#4f46e5' : '#6366f1'}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                      {code === 'HAN' ? (
                        <g>
                          <rect x={pos.labelX - 4} y={pos.labelY - 12} width="38" height="19" rx="6" fill="#5356e4" />
                          <text x={pos.labelX + 15} y={pos.labelY + 1} textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="700">
                            HAN
                          </text>
                        </g>
                      ) : (
                        <text
                          x={pos.labelX}
                          y={pos.labelY}
                          fill="#1e2438"
                          fontSize="10"
                          fontWeight="700"
                        >
                          {code}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Top Active Routes Progress */}
            <div className="col-span-5 space-y-3">
              <div className="text-[12px] font-bold text-[#1e2438]">Tuyến bay khai thác</div>
              {(topRoutes.length > 0 ? topRoutes : [
                { route: 'HAN → SGN', revenueMillion: 6.05, sharePercent: 50 },
                { route: 'HAN → DAD', revenueMillion: 4.2, sharePercent: 35 },
                { route: 'HAN → PQC', revenueMillion: 1.85, sharePercent: 15 }
              ]).map((rt, idx) => {
                const pct = Math.round(Number(rt.sharePercent || 0));
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#1e2438] truncate">
                        {String(rt.route).replace('→', '–')}
                      </span>
                      <span className="font-semibold text-slate-500">{pct}%</span>
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      {Number(rt.revenueMillion).toLocaleString('vi-VN', { minimumFractionDigits: 2 })} triệu đ
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-indigo-100/80 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-400"
                        style={{ width: `${Math.max(8, Math.min(100, pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Daily OTP Line Chart (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs font-bold">
                📈
              </span>
              <h2 className="text-[14.5px] font-bold text-[#1e2438]">Tỷ lệ đúng giờ (OTP) theo ngày</h2>
            </div>
            {canNav('reports') && (
              <button
                onClick={() => onNavigateTab('reports')}
                className="text-slate-400 hover:text-indigo-600 font-bold text-sm px-1 transition"
                title="Xem báo cáo chi tiết"
              >
                ›
              </button>
            )}
          </div>

          <div className="relative h-48">
            <Line
              data={lineData}
              plugins={[otpTargetPlugin]}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                layout: { padding: { top: 22, right: 12 } },
                plugins: {
                  legend: { display: false },
                  tooltip: {
                    backgroundColor: '#1e2438',
                    padding: 8,
                    cornerRadius: 8
                  }
                },
                scales: {
                  y: {
                    min: 70,
                    max: 100,
                    ticks: {
                      stepSize: 5,
                      font: { size: 10, family: 'Be Vietnam Pro' },
                      color: '#64748b',
                      callback: (v) => `${v}%`
                    },
                    grid: { color: 'rgba(148, 163, 184, 0.16)' },
                    border: { display: false }
                  },
                  x: {
                    ticks: {
                      font: { size: 10.5, weight: '600', family: 'Be Vietnam Pro' },
                      color: '#475569'
                    },
                    grid: { display: false },
                    border: { display: false }
                  }
                }
              }}
            />
          </div>

          <div className="mt-2 pt-2 border-t border-indigo-50 flex items-center justify-center gap-5 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-0.5 bg-indigo-600 inline-block relative">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 absolute -top-[2px] left-1" />
              </span>
              OTP thực tế
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-violet-500 inline-block" />
              Mục tiêu (85%)
            </span>
          </div>
        </div>

        {/* Hub Weather & Upcoming Flights Card (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl overflow-hidden flex flex-col justify-between">
          {/* Illustrated Airport Terminal Header */}
          <div className="relative p-3.5 bg-gradient-to-br from-sky-100 via-indigo-50 to-blue-100 border-b border-white/80 overflow-hidden">
            {/* Terminal SVG Silhouette */}
            <svg
              className="pointer-events-none absolute right-0 bottom-0 h-28 w-44 opacity-50"
              viewBox="0 0 220 120"
              fill="none"
            >
              <path d="M10 112 Q 95 62 215 92 L215 116 L10 116 Z" fill="#93c5fd" />
              <path d="M22 112 Q 95 72 205 96" stroke="#3b82f6" strokeWidth="2.2" />
              <rect x="172" y="20" width="9" height="80" fill="#64748b" opacity="0.55" />
              <polygon points="160,20 192,20 187,30 165,30" fill="#475569" opacity="0.7" />
              <rect x="174" y="8" width="4" height="12" fill="#475569" opacity="0.6" />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#1e2438] truncate">
                <MapPinIcon className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                <span className="truncate">
                  {selectedHubAirport.name} ({selectedHubAirport.airportCode})
                </span>
              </div>
              <div className="w-20 flex-shrink-0">
                <GlassSelect
                  ariaLabel="Chọn cảng hàng không"
                  value={selectedHubAirport.airportCode}
                  onChange={(v) => setSelectedHubCode(v)}
                  triggerClassName="!py-0.5 !px-2 !text-[11px] font-bold !rounded-lg !bg-white/90 text-indigo-700"
                  options={(airports.length ? airports : [{ airportCode: 'HAN' }, { airportCode: 'SGN' }, { airportCode: 'DAD' }]).map((ap) => ({
                    value: ap.airportCode,
                    label: ap.airportCode
                  }))}
                />
              </div>
            </div>

            <div className="relative z-10 mt-2 flex items-center gap-2">
              <span
                className={`badge ${
                  selectedHubAirport.status === 'Hoạt động' ? 'badge-green' : 'badge-red'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${selectedHubAirport.status === 'Hoạt động' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                {selectedHubAirport.status || 'Đang hoạt động'}
              </span>
            </div>

            <div className="relative z-10 mt-3 flex items-baseline gap-2.5 text-[#1e2438]">
              <span className="text-2xl font-extrabold">{hubWeather.temp}</span>
              <span className="text-xs font-medium text-slate-600">{hubWeather.sky}</span>
              <span className="text-xs font-medium text-slate-500 ml-2">💨 {hubWeather.wind}</span>
            </div>
          </div>

          {/* Upcoming Flights List */}
          <div className="p-3.5 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-bold text-[#1e2438]">Chuyến bay sắp tới</h3>
              {canNav('operations') && (
                <button
                  onClick={() => onNavigateTab('operations')}
                  className="text-[11.5px] font-semibold text-indigo-600 hover:text-indigo-800 transition"
                >
                  Xem tất cả →
                </button>
              )}
            </div>

            <div className="divide-y divide-indigo-50/80 text-xs">
              {upcoming.map((fl) => {
                const st = statusPill(fl.status);
                return (
                  <div
                    key={fl.flightId || fl.flightNo}
                    onClick={() => canNav('operations') && onNavigateTab('operations')}
                    className="py-2 flex items-center justify-between gap-2 cursor-pointer hover:bg-indigo-50/40 rounded-lg px-1.5 -mx-1.5 transition"
                  >
                    <span className="font-bold text-[#1e2438] w-14">{fl.flightNo}</span>
                    <span className="text-slate-600 font-medium flex-1">
                      {fl.origin} → {fl.dest}
                    </span>
                    <span className="font-mono text-slate-500 text-[11px]">{fl.depTime}</span>
                    <span className={`badge ${st.cls}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {fl.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: 3-Column Bento Grid (Donut Chart + System Activity + AI Violet Card) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Donut Revenue Share (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-5 h-5 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
              ◔
            </span>
            <h2 className="text-[14.5px] font-bold text-[#1e2438]">Cơ cấu doanh thu theo tuyến</h2>
          </div>

          <div className="grid grid-cols-12 gap-3 items-center my-auto">
            <div className="col-span-6 relative h-40 flex items-center justify-center">
              <Doughnut
                data={donutData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '58%',
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      backgroundColor: '#1e2438',
                      cornerRadius: 8
                    }
                  }
                }}
              />
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[17px] font-extrabold text-[#1c2341] leading-tight">
                  {totalRevMillionDisplay}
                </span>
                <span className="text-[10px] font-medium text-slate-500">triệu đồng</span>
              </div>
            </div>

            <div className="col-span-6 space-y-2.5 text-xs">
              {effectiveDonut.map((item, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-sm mt-1 flex-shrink-0"
                    style={{ backgroundColor: DONUT_COLORS[idx] }}
                  />
                  <div className="min-w-0 leading-tight">
                    <div className="font-bold text-[#1e2438] truncate">
                      {String(item.route).replace('→', '–')}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {Number(item.revenueMillion).toLocaleString('vi-VN', { minimumFractionDigits: 2 })} tr (
                      {item.sharePercent}%)
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live System Activity Feed (4 cols) */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
                ☰
              </span>
              <h2 className="text-[14.5px] font-bold text-[#1e2438]">Hoạt động hệ thống</h2>
            </div>
            {canNav('reports') && (
              <button
                onClick={() => onNavigateTab('reports')}
                className="text-[11.5px] font-semibold text-indigo-600 hover:text-indigo-800 transition"
              >
                Xem chi tiết →
              </button>
            )}
          </div>

          <div className="divide-y divide-indigo-50/70 text-xs flex-1">
            {recentEvents.map((ev, idx) => {
              const meta = classifyEvent(ev.topic);
              const Icon = meta.Icon;
              return (
                <div key={idx} className="py-2.5 flex items-start gap-2.5">
                  <span className="font-mono text-[11px] text-slate-400 mt-0.5 w-11 flex-shrink-0">
                    {String(ev.time || '').slice(0, 5)}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold inline-flex items-center gap-1 flex-shrink-0 ${meta.cls}`}>
                    <Icon className="w-3 h-3" />
                    {meta.tag}
                  </span>
                  <span className="text-slate-700 leading-snug line-clamp-2" title={ev.message}>
                    {ev.message}
                  </span>
                </div>
              );
            })}
            {recentEvents.length === 0 && (
              <div className="py-8 text-center text-slate-400">Chưa có sự kiện nào được ghi nhận.</div>
            )}
          </div>
        </div>

        {/* AI Forecast & Recommendation Highlight Card (4 cols) */}
        <div className="lg:col-span-4 ai-violet-card rounded-2xl p-5 text-white relative overflow-hidden flex flex-col justify-between min-h-[210px]">
          {/* Layered Translucent Glass Diamonds Illustration */}
          <svg
            className="pointer-events-none absolute -left-4 -bottom-4 w-44 h-44 opacity-25"
            viewBox="0 0 180 180"
            fill="none"
          >
            <polygon points="90,26 154,60 90,94 26,60" fill="#ffffff" opacity="0.55" />
            <polygon points="90,54 154,88 90,122 26,88" fill="#ffffff" opacity="0.4" />
            <polygon points="90,82 154,116 90,150 26,116" fill="#ffffff" opacity="0.28" />
          </svg>

          <div className="relative z-10 flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-white/20 backdrop-blur flex items-center justify-center">
              <SparkleIcon className="w-4 h-4 text-white" />
            </span>
            <h2 className="text-[15px] font-bold tracking-tight">AI Dự báo &amp; Gợi ý</h2>
          </div>

          <div className="relative z-10 my-3 pl-16 sm:pl-20 space-y-1.5">
            <p className="text-[13.5px] font-medium leading-relaxed text-white/95">
              Nguy cơ trễ chuyến{' '}
              <strong className="font-extrabold underline decoration-white/50">
                {aiBox.flightNo}
              </strong>{' '}
              là <strong className="text-base font-extrabold">{aiBox.delayProb}%</strong>.
            </p>
            <p className="text-xs text-indigo-100 leading-relaxed">{aiBox.advice}</p>
          </div>

          <div className="relative z-10 flex items-center justify-between pt-1">
            <span className="text-[11px] font-semibold bg-white/15 px-2.5 py-1 rounded-full">
              {aiBox.riskLevel || 'Mô hình Hybrid AI'}
            </span>
            {canNav('maint_ai') && (
              <button
                onClick={() => onNavigateTab('maint_ai')}
                aria-label="Mở phân hệ AI Dự báo"
                className="w-9 h-9 rounded-full bg-white text-indigo-600 hover:scale-105 font-extrabold shadow-lg flex items-center justify-center transition"
              >
                →
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
