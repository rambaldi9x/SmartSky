import React, { useEffect, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { apiFetch } from '../api/client.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function ReportsPage({ summary, logs = [], onRefresh }) {
  const [report, setReport] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [topicFilter, setTopicFilter] = useState('ALL');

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
  }, [summary]);

  const events = summary?.recentEvents || [];
  const filteredEvents = events.filter((ev) => {
    const matchTopic = topicFilter === 'ALL' || (ev.topic || '').includes(topicFilter);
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

  const routeBarData = {
    labels: (summary?.revenueByRoute || []).map((r) => r.route),
    datasets: [
      {
        label: 'Doanh thu tuyến (Triệu VNĐ)',
        data: (summary?.revenueByRoute || []).map((r) => r.revenueMillion),
        backgroundColor: '#5b5ce6',
        borderRadius: 8
      }
    ]
  };

  return (
    <section className="space-y-5">
      {/* Executive Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Doanh thu Hạng Thương gia / Phổ thông</div>
          <div className="text-xl font-extrabold text-[#1e2438] mt-1.5">
            {report ? `${report.businessRevenueMillion} / ${report.economyRevenueMillion}` : '--'} triệu
          </div>
          <div className="text-[11px] text-indigo-600 font-semibold mt-1">
            Tổng khách đăng ký: {report?.totalPassengers ?? '--'} hành khách
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Tình trạng Check-in Vé QR</div>
          <div className="text-xl font-extrabold text-emerald-600 mt-1.5">
            {report?.checkedInTickets ?? 0} Đã Check-in · {report?.waitingTickets ?? 0} Chờ
          </div>
          <div className="text-[11px] text-slate-500 font-medium mt-1">
            Vé đã hủy: {report?.cancelledBookings ?? 0} giao dịch
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Thống kê Hành lý RFID (IATA 753)</div>
          <div className="text-xl font-extrabold text-[#1e2438] mt-1.5">
            {report?.totalBaggages ?? 0} kiện · {report?.totalBaggageWeightKg ?? 0} kg
          </div>
          <div className="text-[11px] text-amber-600 font-semibold mt-1">
            Kiện quá cước (&gt;23kg): {report?.overweightBaggages ?? 0} kiện
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs font-semibold text-slate-500">Đội tàu &amp; AI Dự báo</div>
          <div className="text-xl font-extrabold text-[#1e2438] mt-1.5">
            {report?.readyAircrafts ?? 0}/{report?.totalAircrafts ?? 0} Tàu sẵn sàng
          </div>
          <div className="text-[11px] text-indigo-600 font-semibold mt-1">
            Hiệu suất giờ bay TB: {report?.avgAircraftUtilPercent ?? 0}% · {report?.totalAiPredictions ?? 0} log AI
          </div>
        </div>
      </div>

      {/* Bar Chart + Local Session Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#1e2438]">Biểu đồ So sánh Doanh thu theo Đường bay</h2>
            <button
              onClick={onRefresh}
              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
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

        <div className="lg:col-span-5 glass-card rounded-2xl p-5">
          <h2 className="text-sm font-bold text-[#1e2438] mb-3">Nhật ký thao tác phiên làm việc</h2>
          <ul className="divide-y divide-indigo-50 text-xs text-slate-700 max-h-64 overflow-y-auto">
            {logs.map((item, idx) => (
              <li key={idx} className="py-2.5 flex items-start gap-2.5">
                <span className="w-2 h-2 rounded-full bg-indigo-500 mt-1 flex-shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Full Audit Trail Table & Export */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-bold text-[#1e2438]">
              Nhật ký Giám sát ATTT Cấp độ 3 &amp; Sự kiện Kafka (Audit Trail)
            </h2>
            <p className="text-xs text-slate-500">Lưu vết toàn bộ thao tác nghiệp vụ PostgreSQL + Kafka Streams</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Lọc sự kiện, tác nhân..."
              className="input-glass w-48 py-1.5 text-xs"
            />
            <select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              className="input-glass w-36 py-1.5 text-xs"
            >
              <option value="ALL">Tất cả loại</option>
              <option value="QR">Vé QR / Booking</option>
              <option value="AI">AI Dự báo</option>
              <option value="IOT">Cảm biến IoT</option>
              <option value="MRO">Bảo dưỡng MRO</option>
              <option value="FLIGHT">Lịch bay</option>
            </select>
            <button onClick={handleExportCsv} className="btn-primary px-3.5 py-1.5 text-xs">
              Xuất CSV Báo cáo
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-80">
          <table className="w-full text-xs text-left">
            <thead className="bg-indigo-50/70 text-slate-600 uppercase sticky top-0">
              <tr>
                <th className="py-2.5 px-3 rounded-tl-lg">Thời gian</th>
                <th className="py-2.5 px-3">Mã sự kiện</th>
                <th className="py-2.5 px-3">Tác nhân</th>
                <th className="py-2.5 px-3 rounded-tr-lg">Nội dung chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {filteredEvents.map((ev, idx) => (
                <tr key={idx} className="hover:bg-indigo-50/40 transition">
                  <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">{ev.time}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="badge badge-indigo">{ev.topic}</span>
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
    </section>
  );
}
