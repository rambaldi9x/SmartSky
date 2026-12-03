import React, { useState } from 'react';
import { apiFetch } from '../api/client.js';

export default function MaintAiPage({
  aircrafts = [],
  flights = [],
  maintenance = [],
  aiLogs = [],
  perms = { runAiPredict: true, scheduleMaint: true, completeMaint: true },
  onRefresh,
  notify,
  onAddLog
}) {
  const [selectedFlightId, setSelectedFlightId] = useState('');
  const [weather, setWeather] = useState('Quang đãng');
  const [trafficDensity, setTrafficDensity] = useState('Thấp');
  const [groundPct, setGroundPct] = useState(80);

  const [aiResult, setAiResult] = useState({
    flightNo: 'SS804',
    delayProb: 68,
    riskLevel: 'Rủi ro Cao',
    recommendations: [
      'Điều động bổ sung ngay 01 xe tiếp nhiên liệu & đội bốc xếp ưu tiên.',
      'Điều chỉnh phương án mặt đất để giảm thời gian quay đầu.'
    ]
  });

  const [maintAircraftId, setMaintAircraftId] = useState('');
  const [checkType, setCheckType] = useState('A-Check (Định kỳ)');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));

  const effectiveFlightId = selectedFlightId || (flights[0]?.flightId ? String(flights[0].flightId) : '');
  const effectiveMaintAcId = maintAircraftId || aircrafts[0]?.aircraftId || '';

  async function handleRunAiPrediction() {
    if (!effectiveFlightId) {
      notify('Chưa có chuyến bay để chạy AI dự báo.', true);
      return;
    }

    try {
      const res = await apiFetch('/ai/predict-delay', {
        method: 'POST',
        body: JSON.stringify({
          flightId: Number(effectiveFlightId),
          weather,
          trafficDensity,
          groundPct: Number(groundPct)
        })
      });

      setAiResult(res);
      onAddLog?.(
        `AI dự báo chuyến ${res.flightNo}: xác suất trễ ${res.delayProb}% (${weather}/${trafficDensity}).`
      );
      notify(`AI hoàn tất phân tích ${res.flightNo}: Xác suất trễ ${res.delayProb}% (${res.riskLevel})`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi chạy mô hình AI dự báo', true);
    }
  }

  async function handleScheduleMaintenance(e) {
    e.preventDefault();
    if (!effectiveMaintAcId) return;

    try {
      await apiFetch('/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          aircraftId: effectiveMaintAcId,
          checkType,
          scheduledDate,
          notes: 'Khóa khai thác thương mại tự động theo BR-04'
        })
      });
      onAddLog?.(`Lập lịch ${checkType} cho tàu ${effectiveMaintAcId} (khóa khai thác tạm thời).`);
      notify(`Đã lập lịch bảo dưỡng cho tàu ${effectiveMaintAcId} và tự động khóa gán lịch bay!`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi lập lịch bảo dưỡng', true);
    }
  }

  async function handleCompleteMaintenance(m) {
    if (m.status === 'Hoàn tất') return;
    try {
      await apiFetch(`/maintenance/${m.maintId}/complete`, { method: 'POST' });
      onAddLog?.(`Hoàn tất bảo dưỡng #${m.maintId} cho tàu ${m.aircraft?.aircraftId} → Mở khóa Sẵn sàng (-300h).`);
      notify(`Tàu bay ${m.aircraft?.aircraftId} đã nghiệm thu CRS hoàn tất bảo dưỡng!`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi hoàn tất bảo dưỡng', true);
    }
  }

  const prob = aiResult.delayProb ?? 24;
  const badgeClass = prob >= 60 ? 'badge-red' : prob >= 30 ? 'badge-amber' : 'badge-green';
  const barClass = prob >= 60 ? 'bg-rose-500' : prob >= 30 ? 'bg-amber-500' : 'bg-emerald-500';

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* AI Delay Prediction */}
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-bold text-[#1e2438]">
              AI Dự báo Nguy cơ Trễ chuyến (UC-10)
            </h2>
            <span className="badge badge-indigo">Hybrid Model</span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            P = clamp(10 + W_thời_tiết + W_mật_độ + 0.35×(100 − Mặt_đất%), 5%, 96%)
          </p>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Chọn chuyến bay phân tích</label>
              <select
                value={effectiveFlightId}
                onChange={(e) => setSelectedFlightId(e.target.value)}
                className="input-glass"
              >
                {flights.map((f) => (
                  <option key={f.flightId} value={f.flightId}>
                    {f.flightNo} ({f.route?.originCode} → {f.route?.destCode} · {f.aircraft?.aircraftId})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Thời tiết tại sân bay</label>
                <select
                  value={weather}
                  onChange={(e) => setWeather(e.target.value)}
                  className="input-glass"
                >
                  <option value="Quang đãng">Quang đãng (+4%)</option>
                  <option value="Mưa vừa">Mưa vừa (+18%)</option>
                  <option value="Bão gió mạnh">Bão gió mạnh (+38%)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Mật độ không lưu</label>
                <select
                  value={trafficDensity}
                  onChange={(e) => setTrafficDensity(e.target.value)}
                  className="input-glass"
                >
                  <option value="Thấp">Thấp &lt; 60% (+3%)</option>
                  <option value="Trung bình">Trung bình 60–85% (+10%)</option>
                  <option value="Cao điểm">Cao điểm &gt; 85% (+22%)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tiến độ dịch vụ mặt đất (%):{' '}
                <span className="font-bold text-indigo-700">{groundPct}%</span>
              </label>
              <input
                type="range"
                min="20"
                max="100"
                value={groundPct}
                onChange={(e) => setGroundPct(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            {perms.runAiPredict && (
              <button onClick={handleRunAiPrediction} className="w-full btn-primary py-2.5 text-xs">
                Chạy mô hình AI Dự báo
              </button>
            )}

            <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#1e2438]">
                  Kết quả chuyến {aiResult.flightNo}:
                </span>
                <span className={`badge ${badgeClass}`}>
                  {prob}% · {aiResult.riskLevel}
                </span>
              </div>
              <div className="w-full bg-white rounded-full h-2.5 overflow-hidden">
                <div
                  className={`${barClass} h-2.5 rounded-full transition-all duration-300`}
                  style={{ width: `${prob}%` }}
                />
              </div>
              <ul className="text-slate-600 space-y-1 pt-1 list-disc list-inside">
                {(aiResult.recommendations || []).map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Maintenance Schedule */}
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-sm font-bold text-[#1e2438]">
              Quản lý Bảo dưỡng Tàu bay (UC-09 · BR-04/05)
            </h2>
            <span className="badge badge-amber">A/C-Check</span>
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Lập lịch sẽ tự động khóa tàu bay; Hoàn tất nghiệm thu mở khóa và trừ 300h chu kỳ.
          </p>

          {perms.scheduleMaint && (
            <form onSubmit={handleScheduleMaintenance} className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-4 text-xs">
              <select
                value={effectiveMaintAcId}
                onChange={(e) => setMaintAircraftId(e.target.value)}
                className="input-glass py-1.5"
              >
                {aircrafts.map((a) => (
                  <option key={a.aircraftId} value={a.aircraftId}>
                    {a.aircraftId} ({a.status})
                  </option>
                ))}
              </select>
              <select
                value={checkType}
                onChange={(e) => setCheckType(e.target.value)}
                className="input-glass py-1.5"
              >
                <option value="A-Check (Định kỳ)">A-Check (Định kỳ)</option>
                <option value="C-Check (Tổng thể)">C-Check (Tổng thể)</option>
                <option value="Kiểm tra động cơ IoT">Kiểm tra động cơ IoT</option>
              </select>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                required
                className="input-glass py-1.5"
              />
              <button type="submit" className="btn-primary px-3 py-1.5 text-xs">
                + Lập lịch
              </button>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-2.5 rounded-tl-lg">Tàu bay</th>
                  <th className="py-2.5 px-2.5">Loại bảo dưỡng</th>
                  <th className="py-2.5 px-2.5">Ngày dự kiến</th>
                  <th className="py-2.5 px-2.5">Trạng thái</th>
                  <th className="py-2.5 px-2.5 rounded-tr-lg">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-50">
                {maintenance.map((m) => {
                  const cls =
                    m.status === 'Hoàn tất'
                      ? 'badge-green'
                      : m.status === 'Đang bảo dưỡng'
                      ? 'badge-red'
                      : 'badge-amber';

                  return (
                    <tr key={m.maintId} className="hover:bg-indigo-50/40 transition">
                      <td className="py-2.5 px-2.5 font-mono font-bold text-[#1e2438]">
                        {m.aircraft?.aircraftId}
                      </td>
                      <td className="py-2.5 px-2.5">{m.checkType}</td>
                      <td className="py-2.5 px-2.5 whitespace-nowrap font-mono text-slate-500">
                        {m.scheduledDate}
                      </td>
                      <td className="py-2.5 px-2.5">
                        <span className={`badge ${cls}`}>{m.status}</span>
                      </td>
                      <td className="py-2.5 px-2.5">
                        {m.status === 'Hoàn tất' ? (
                          <span className="text-slate-400 font-medium">Đã đóng</span>
                        ) : perms.completeMaint ? (
                          <button
                            onClick={() => handleCompleteMaintenance(m)}
                            className="text-indigo-600 hover:underline font-semibold whitespace-nowrap"
                          >
                            Hoàn tất
                          </button>
                        ) : (
                          <span className="text-amber-700 text-[11px] font-medium whitespace-nowrap">
                            Chờ MRO nghiệm thu
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* AI Logs */}
      <div className="glass-card rounded-2xl p-5">
        <h2 className="text-sm font-bold text-[#1e2438] mb-3">
          Lịch sử Phân tích AI Dự báo Trễ chuyến (PostgreSQL)
        </h2>
        <div className="overflow-x-auto max-h-56">
          <table className="w-full text-xs text-left">
            <thead className="bg-indigo-50/70 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3 rounded-tl-lg">Chuyến bay</th>
                <th className="py-2.5 px-3">Thời tiết</th>
                <th className="py-2.5 px-3">Không lưu</th>
                <th className="py-2.5 px-3">Mặt đất</th>
                <th className="py-2.5 px-3">Xác suất trễ</th>
                <th className="py-2.5 px-3 rounded-tr-lg">Khuyến nghị hệ thống</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {aiLogs.map((log) => {
                const cls =
                  log.delayProb >= 60 ? 'badge-red' : log.delayProb >= 30 ? 'badge-amber' : 'badge-green';
                return (
                  <tr key={log.logId} className="hover:bg-indigo-50/40">
                    <td className="py-2.5 px-3 font-bold text-indigo-700">{log.flight?.flightNo}</td>
                    <td className="py-2.5 px-3">{log.weather}</td>
                    <td className="py-2.5 px-3">{log.trafficDensity}</td>
                    <td className="py-2.5 px-3">{log.groundPct}%</td>
                    <td className="py-2.5 px-3">
                      <span className={`badge ${cls}`}>
                        {log.delayProb}% · {log.riskLevel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{log.advice}</td>
                  </tr>
                );
              })}
              {aiLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-5 text-center text-slate-400">
                    Chưa có lịch sử dự báo AI.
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
