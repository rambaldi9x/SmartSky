import React, { useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';
import GlassSelect from '../components/GlassSelect.jsx';
import { SparkleIcon, WrenchAiIcon } from '../components/Icons.jsx';

function getLocalTodayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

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

  const [aiResult, setAiResult] = useState(null);

  const [maintAircraftId, setMaintAircraftId] = useState('');
  const [checkType, setCheckType] = useState('A-Check (Định kỳ)');
  const [scheduledDate, setScheduledDate] = useState(() => getLocalTodayIso());
  const [maintFilter, setMaintFilter] = useState('ALL');

  const effectiveFlightId = selectedFlightId || (flights[0]?.flightId ? String(flights[0].flightId) : '');
  const effectiveMaintAcId = maintAircraftId || aircrafts[0]?.aircraftId || '';

  const filteredMaint = useMemo(() => {
    const list = maintenance.filter((m) => {
      if (maintFilter === 'ALL') return true;
      return m.status === maintFilter;
    });
    return [...list].sort((a, b) => {
      const aActive = a.status === 'Đang bảo dưỡng' ? 0 : 1;
      const bActive = b.status === 'Đang bảo dưỡng' ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      return (b.maintId || 0) - (a.maintId || 0);
    });
  }, [maintenance, maintFilter]);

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

  const latestLogResult = useMemo(() => {
    if (!aiLogs || aiLogs.length === 0) {
      return {
        flightNo: 'SS804',
        delayProb: 68,
        riskLevel: 'Rủi ro Cao',
        recommendations: [
          'Điều động bổ sung ngay 01 xe tiếp nhiên liệu & đội bốc xếp ưu tiên.',
          'Điều chỉnh phương án mặt đất để giảm thời gian quay đầu.'
        ]
      };
    }
    const latest = aiLogs[0];
    return {
      flightNo: latest.flight?.flightNo || 'SS804',
      delayProb: latest.delayProb ?? 68,
      riskLevel: latest.riskLevel || 'Rủi ro Cao',
      recommendations: (latest.advice || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
    };
  }, [aiLogs]);

  const activeAiResult = aiResult || latestLogResult;
  const prob = activeAiResult.delayProb ?? 24;
  const badgeClass = prob >= 60 ? 'badge-red' : prob >= 30 ? 'badge-amber' : 'badge-green';
  const strokeColor = prob >= 60 ? '#e11d48' : prob >= 30 ? '#f59e0b' : '#10b981';
  const ringR = 26;
  const ringC = 2 * Math.PI * ringR;
  const ringDash = (Math.min(100, Math.max(0, prob)) / 100) * ringC;

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* AI Delay Prediction Cockpit (5 cols) */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white flex items-center justify-center shadow-sm">
                  <SparkleIcon className="w-4 h-4" />
                </span>
                <h2 className="text-[15px] font-bold text-[#1e2438]">AI Dự báo Nguy cơ Trễ chuyến</h2>
              </div>
              <span className="badge badge-indigo">Hybrid Model</span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Đánh giá đa nhân tố: thời tiết sân bay, mật độ không lưu và tiến độ phục vụ mặt đất.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chọn chuyến bay phân tích</label>
                <GlassSelect
                  ariaLabel="Chọn chuyến bay phân tích"
                  value={effectiveFlightId}
                  onChange={(v) => setSelectedFlightId(String(v))}
                  options={flights.map((f) => ({
                    value: String(f.flightId),
                    label: `${f.flightNo} (${f.route?.originCode} → ${f.route?.destCode} · ${f.aircraft?.aircraftId})`
                  }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Thời tiết tại sân bay</label>
                  <GlassSelect
                    ariaLabel="Thời tiết tại sân bay"
                    value={weather}
                    onChange={(v) => setWeather(v)}
                    options={[
                      { value: 'Quang đãng', label: 'Quang đãng (+4%)' },
                      { value: 'Mưa vừa', label: 'Mưa vừa (+18%)' },
                      { value: 'Bão gió mạnh', label: 'Bão gió mạnh (+38%)' }
                    ]}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Mật độ không lưu</label>
                  <GlassSelect
                    ariaLabel="Mật độ không lưu"
                    value={trafficDensity}
                    onChange={(v) => setTrafficDensity(v)}
                    options={[
                      { value: 'Thấp', label: 'Thấp < 60% (+3%)' },
                      { value: 'Trung bình', label: 'Trung bình 60–85% (+10%)' },
                      { value: 'Cao điểm', label: 'Cao điểm > 85% (+22%)' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">Tiến độ dịch vụ mặt đất</label>
                  <span className="badge badge-indigo font-mono">{groundPct}%</span>
                </div>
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
                  Chạy phân tích AI Dự báo
                </button>
              )}
            </div>
          </div>

          {/* Gauge AI Output */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/80 border border-indigo-100 space-y-3">
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 flex items-center justify-center flex-shrink-0">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                  <circle cx="32" cy="32" r={ringR} stroke="#e2e8f0" strokeWidth="6" fill="none" />
                  <circle
                    cx="32"
                    cy="32"
                    r={ringR}
                    stroke={strokeColor}
                    strokeWidth="6"
                    strokeDasharray={`${ringDash} ${ringC}`}
                    strokeLinecap="round"
                    fill="none"
                  />
                </svg>
                <span className="absolute text-sm font-extrabold text-[#1e2438]">{prob}%</span>
              </div>
              <div>
                <div className="text-xs text-slate-500 font-medium">Chuyến bay {activeAiResult.flightNo}</div>
                <div className="mt-1">
                  <span className={`badge ${badgeClass}`}>{activeAiResult.riskLevel}</span>
                </div>
              </div>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
              {(activeAiResult.recommendations || []).map((rec, idx) => (
                <li key={idx}>{rec}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Maintenance Schedule (7 cols) */}
        <div className="lg:col-span-7 glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm">
                  <WrenchAiIcon className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-[15px] font-bold text-[#1e2438]">Quản lý Bảo dưỡng Tàu bay (MRO)</h2>
                  <p className="text-[11px] text-slate-500">
                    Lập lịch tự động khóa khai thác tàu bay · Hoàn tất CRS trừ 300h chu kỳ
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                {['ALL', 'Đang bảo dưỡng', 'Hoàn tất'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setMaintFilter(st)}
                    className={`px-2.5 py-1 rounded-xl font-semibold transition ${
                      maintFilter === st
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-indigo-50/70 text-slate-600 hover:bg-indigo-100'
                    }`}
                  >
                    {st === 'ALL' ? 'Tất cả' : st}
                  </button>
                ))}
              </div>
            </div>

            {perms.scheduleMaint && (
              <form onSubmit={handleScheduleMaintenance} className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tàu bay</label>
                  <GlassSelect
                    ariaLabel="Tàu bay bảo dưỡng"
                    value={effectiveMaintAcId}
                    onChange={(v) => setMaintAircraftId(v)}
                    triggerClassName="!py-1.5"
                    options={aircrafts.map((a) => ({
                      value: a.aircraftId,
                      label: `${a.aircraftId} (${a.status})`
                    }))}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hạng mục kiểm tra</label>
                  <GlassSelect
                    ariaLabel="Hạng mục kiểm tra"
                    value={checkType}
                    onChange={(v) => setCheckType(v)}
                    triggerClassName="!py-1.5"
                    options={[
                      { value: 'A-Check (Định kỳ)', label: 'A-Check (Định kỳ)' },
                      { value: 'C-Check (Tổng thể)', label: 'C-Check (Tổng thể)' },
                      { value: 'Kiểm tra động cơ IoT', label: 'Kiểm tra động cơ IoT' }
                    ]}
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Ngày dự kiến</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required
                    className="input-glass py-1.5"
                  />
                </div>
                <div className="sm:col-span-2 flex items-end">
                  <button type="submit" className="w-full btn-primary py-2 text-xs whitespace-nowrap">
                    + Lập lịch
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto max-h-80">
              <table className="w-full text-xs text-left">
                <thead className="bg-gradient-to-r from-indigo-50 to-sky-50 text-slate-600 uppercase sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3 rounded-tl-xl">Tàu bay</th>
                    <th className="py-2.5 px-3">Loại bảo dưỡng</th>
                    <th className="py-2.5 px-3">Ngày dự kiến</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    <th className="py-2.5 px-3 rounded-tr-xl">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-50">
                  {filteredMaint.map((m) => {
                    const cls =
                      m.status === 'Hoàn tất'
                        ? 'badge-green'
                        : m.status === 'Đang bảo dưỡng'
                        ? 'badge-red'
                        : 'badge-amber';

                    return (
                      <tr key={m.maintId} className="hover:bg-indigo-50/40 transition">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 font-mono font-bold text-[#1e2438]">
                            {m.aircraft?.aircraftId}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700">{m.checkType}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-500">
                          {m.scheduledDate}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`badge ${cls}`}>{m.status}</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {m.status === 'Hoàn tất' ? (
                            <span className="text-slate-400 font-medium">Đã đóng</span>
                          ) : perms.completeMaint ? (
                            <button
                              onClick={() => handleCompleteMaintenance(m)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold transition"
                            >
                              Nghiệm thu CRS
                            </button>
                          ) : (
                            <span className="text-amber-700 text-[11px] font-medium">
                              Chờ MRO nghiệm thu
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredMaint.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        Không có phiếu bảo dưỡng phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* AI Logs */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-bold text-[#1e2438]">
            Nhật ký Dự báo Trễ chuyến Hybrid AI
          </h2>
          <span className="badge badge-indigo">{aiLogs.length} lượt phân tích</span>
        </div>
        <div className="overflow-x-auto max-h-56">
          <table className="w-full text-xs text-left">
            <thead className="bg-indigo-50/70 text-slate-600 uppercase sticky top-0">
              <tr>
                <th className="py-2.5 px-3 rounded-tl-xl">Chuyến bay</th>
                <th className="py-2.5 px-3">Thời tiết</th>
                <th className="py-2.5 px-3">Không lưu</th>
                <th className="py-2.5 px-3">Mặt đất</th>
                <th className="py-2.5 px-3">Xác suất trễ</th>
                <th className="py-2.5 px-3 rounded-tr-xl">Khuyến nghị điều phối</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {aiLogs.map((log) => {
                const cls =
                  log.delayProb >= 60 ? 'badge-red' : log.delayProb >= 30 ? 'badge-amber' : 'badge-green';
                return (
                  <tr key={log.logId} className="hover:bg-indigo-50/40">
                    <td className="py-2.5 px-3 font-bold text-indigo-700 whitespace-nowrap">{log.flight?.flightNo}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{log.weather}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">{log.trafficDensity}</td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">{log.groundPct}%</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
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
