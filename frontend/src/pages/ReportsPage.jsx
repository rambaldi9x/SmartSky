import React, { useEffect, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { apiFetch } from '../api/client.js';
import GlassSelect from '../components/GlassSelect.jsx';
import { BaggageIcon, CoinIcon, QrMiniIcon, WrenchAiIcon } from '../components/Icons.jsx';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const TOPIC_BADGE_MAP = {
  QR: 'badge-green',
  BOOKING: 'badge-green',
  PASSENGER: 'badge-blue',
  BAGGAGE: 'badge-amber',
  AI: 'badge-indigo',
  IOT: 'badge-amber',
  MRO: 'badge-red',
  FLIGHT: 'badge-blue',
  AIRPORT: 'badge-blue',
  ROUTE: 'badge-blue',
  AIRCRAFT: 'badge-indigo',
  CREW: 'badge-green',
  ADMIN: 'badge-indigo',
  AUTH: 'badge-slate'
};

function getTopicBadgeClass(topic = '') {
  const upper = topic.toUpperCase();
  const matched = Object.keys(TOPIC_BADGE_MAP).find((k) => upper.startsWith(k + '_') || upper === k);
  return matched ? TOPIC_BADGE_MAP[matched] : 'badge-indigo';
}

function matchesTopicFilter(topic = '', filter = 'ALL') {
  if (filter === 'ALL') return true;
  const u = topic.toUpperCase();
  if (filter === 'QR') return u.startsWith('QR_') || u.startsWith('BOOKING_') || u.startsWith('PASSENGER_');
  if (filter === 'FLIGHT') return u.startsWith('FLIGHT_') || u.startsWith('AIRPORT_') || u.startsWith('ROUTE_');
  if (filter === 'CREW') return u.startsWith('CREW_') || u.startsWith('AIRCRAFT_');
  return u.startsWith(filter + '_');
}

export default function ReportsPage({ summary, logs = [], onRefresh }) {
  const [report, setReport] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [topicFilter, setTopicFilter] = useState('ALL');

  const reportSyncKey = `${summary?.totalFlights}-${summary?.totalTickets}-${summary?.checkedInTickets}-${summary?.totalRevenueVnd}-${summary?.totalBaggages}-${summary?.activeAlerts}`;

  useEffect(() => {
    let mounted = true;
    apiFetch('/analytics/report')
      .then((res) => {
        if (mounted) setReport(res);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [reportSyncKey]);

  const events = summary?.recentEvents || [];
  const filteredEvents = events.filter((ev) => {
    const matchTopic = matchesTopicFilter(ev.topic || '', topicFilter);
    const q = searchTerm.trim().toLowerCase();
    const matchQ =
      !q ||
      ev.message?.toLowerCase().includes(q) ||
      ev.key?.toLowerCase().includes(q) ||
      ev.topic?.toLowerCase().includes(q);
    return matchTopic && matchQ;
  });

  function handleExportCsv() {
    const header = 'Thoi_gian,Loai_su_kien,Tac_nhan,Chi_tiet\n';
    const rows = filteredEvents
      .map((e) => `"${e.time}","${e.topic}","${e.key}","${String(e.message || '').replace(/"/g, '""')}"`)
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SmartSky_Audit_Report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const routeColors = ['#4f46e5', '#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b'];
  const routeBarData = {
    labels: (summary?.revenueByRoute || []).map((r) => r.route),
    datasets: [
      {
        label: 'Doanh thu tuyến (Triệu VNĐ)',
        data: (summary?.revenueByRoute || []).map((r) => r.revenueMillion),
        backgroundColor: (summary?.revenueByRoute || []).map(
          (_, idx) => routeColors[idx % routeColors.length]
        ),
        borderRadius: 10
      }
    ]
  };

  const checkedInCount = report?.checkedInTickets ?? 0;
  const waitingCount = report?.waitingTickets ?? 0;
  const cancelledCount = report?.cancelledBookings ?? 0;
  const totalTicketBreakdown = checkedInCount + waitingCount + cancelledCount;

  const ticketDoughnutData = {
    labels: ['Đã Check-in QR', 'Chờ Check-in', 'Đã hủy'],
    datasets: [
      {
        data: totalTicketBreakdown > 0 ? [checkedInCount, waitingCount, cancelledCount] : [1, 0, 0],
        backgroundColor: ['#10b981', '#6366f1', '#cbd5e1'],
        borderWidth: 0,
        hoverOffset: 4
      }
    ]
  };

  return (
    <section className="space-y-5">
      {/* Executive Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Doanh thu Thương gia / Phổ thông</div>
            <div className="text-xl font-extrabold text-[#1e2438] mt-1">
              {report ? `${report.businessRevenueMillion} / ${report.economyRevenueMillion}` : '--'} tr
            </div>
            <div className="text-[11px] text-indigo-600 font-semibold mt-0.5">
              Tổng khách đăng ký: {report?.totalPassengers ?? '--'} hành khách
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20 flex-shrink-0">
            <CoinIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Tình trạng Check-in Vé QR</div>
            <div className="text-xl font-extrabold text-emerald-600 mt-1">
              {checkedInCount} Đã quét · {waitingCount} Chờ
            </div>
            <div className="text-[11px] text-slate-500 font-medium mt-0.5">
              Vé đã hủy: {cancelledCount} giao dịch
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 flex-shrink-0">
            <QrMiniIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Thống kê Hành lý RFID</div>
            <div className="text-xl font-extrabold text-[#1e2438] mt-1">
              {report?.totalBaggages ?? 0} kiện · {report?.totalBaggageWeightKg ?? 0} kg
            </div>
            <div className="text-[11px] text-amber-600 font-semibold mt-0.5">
              Kiện quá cước (&gt;23kg): {report?.overweightBaggages ?? 0} kiện
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20 flex-shrink-0">
            <BaggageIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Đội tàu &amp; AI Dự báo</div>
            <div className="text-xl font-extrabold text-[#1e2438] mt-1">
              {report?.readyAircrafts ?? 0}/{report?.totalAircrafts ?? 0} Tàu sẵn sàng
            </div>
            <div className="text-[11px] text-indigo-600 font-semibold mt-0.5">
              Hiệu suất TB: {report?.avgAircraftUtilPercent ?? 0}% · {report?.totalAiPredictions ?? 0} log AI
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-sky-500/20 flex-shrink-0">
            <WrenchAiIcon className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Charts Row: Route Revenue Bar + Ticket & Operations Breakdown Doughnut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-bold text-[#1e2438]">Biểu đồ Doanh thu theo Đường bay</h2>
              <p className="text-[11px] text-slate-500">Tổng hợp doanh thu vé hiệu lực theo từng chặng bay</p>
            </div>
            <button
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition whitespace-nowrap"
            >
              Làm mới số liệu
            </button>
          </div>
          <div className="relative h-64">
            <Bar
              data={routeBarData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                  y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,0.16)' } },
                  x: { grid: { display: false } }
                }
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-[#1e2438]">Cơ cấu Trạng thái Vé &amp; Check-in</h2>
              <p className="text-[11px] text-slate-500">Phân bổ vé QR theo trạng thái làm thủ tục</p>
            </div>
            <span className="badge badge-indigo">Tổng: {totalTicketBreakdown}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center my-auto">
            <div className="relative h-48 flex items-center justify-center">
              <Doughnut
                data={ticketDoughnutData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '66%',
                  plugins: { legend: { display: false } }
                }}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-extrabold text-[#1e2438]">{totalTicketBreakdown}</span>
                <span className="text-[10px] font-semibold text-slate-500 uppercase">Tổng vé</span>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-100 flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-emerald-900">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Đã Check-in
                </span>
                <span className="font-bold text-emerald-700">{checkedInCount}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-indigo-50/80 border border-indigo-100 flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-indigo-900">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                  Chờ Check-in
                </span>
                <span className="font-bold text-indigo-700">{waitingCount}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                  Đã hủy
                </span>
                <span className="font-bold text-slate-700">{cancelledCount}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Session Timeline + Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#1e2438]">Nhật ký phiên làm việc</h2>
            <span className="badge badge-blue">{logs.length} mục</span>
          </div>
          <ul className="divide-y divide-indigo-50 text-xs text-slate-700 max-h-80 overflow-y-auto pr-1">
            {logs.map((item, idx) => (
              <li key={idx} className="py-2.5 flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 flex-shrink-0" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-8 glass-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#1e2438]">
                Nhật ký Sự kiện Hệ thống (Audit Trail)
              </h2>
              <p className="text-[11px] text-slate-500">
                Lưu vết toàn bộ thao tác nghiệp vụ PostgreSQL và luồng sự kiện Kafka
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-44">
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Lọc sự kiện, tác nhân..."
                  className="input-glass py-1.5 text-xs"
                />
              </div>
              <div className="w-40">
                <GlassSelect
                  ariaLabel="Lọc loại sự kiện"
                  value={topicFilter}
                  onChange={(v) => setTopicFilter(v)}
                  triggerClassName="!py-1.5 text-xs"
                  options={[
                    { value: 'ALL', label: 'Tất cả loại' },
                    { value: 'QR', label: 'Vé QR / Booking' },
                    { value: 'AI', label: 'AI Dự báo' },
                    { value: 'IOT', label: 'Cảm biến IoT' },
                    { value: 'MRO', label: 'Bảo dưỡng MRO' },
                    { value: 'FLIGHT', label: 'Lịch bay & Cửa' },
                    { value: 'CREW', label: 'Tổ bay & Tàu bay' },
                    { value: 'BAGGAGE', label: 'Hành lý RFID' },
                    { value: 'AUTH', label: 'Xác thực' }
                  ]}
                />
              </div>
              <button
                onClick={handleExportCsv}
                className="btn-primary px-3.5 py-1.5 text-xs whitespace-nowrap"
              >
                Xuất CSV Báo cáo
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-xs text-left">
              <thead className="bg-indigo-50/70 text-slate-600 uppercase sticky top-0">
                <tr>
                  <th className="py-2.5 px-3 rounded-tl-lg whitespace-nowrap">Thời gian</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Mã sự kiện</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Tác nhân</th>
                  <th className="py-2.5 px-3 rounded-tr-lg">Nội dung chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-50">
                {filteredEvents.map((ev, idx) => (
                  <tr key={idx} className="hover:bg-indigo-50/40 transition">
                    <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">{ev.time}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`badge ${getTopicBadgeClass(ev.topic)}`}>{ev.topic}</span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">{ev.key}</td>
                    <td className="py-2.5 px-3 text-slate-700">{ev.message}</td>
                  </tr>
                ))}
                {filteredEvents.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      Không có bản ghi sự kiện phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
