import React, { useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';
import GlassSelect from '../components/GlassSelect.jsx';
import { BaggageIcon, ClockIcon, SensorMiniIcon, SparkleIcon } from '../components/Icons.jsx';

const BAG_STAGES = [
  'Đã Check-in quầy',
  'Qua băng chuyền BHS',
  'Đã lên hầm tàu bay',
  'Băng chuyền trả hành lý'
];

function getSensorTheme(serviceType, isAlert) {
  if (isAlert) {
    return {
      card: 'border-rose-200 bg-rose-50/80',
      iconWrap: 'from-rose-500 to-orange-500',
      bar: 'from-rose-500 to-orange-500',
      text: 'text-rose-600'
    };
  }
  switch (serviceType) {
    case 'FUEL':
      return {
        card: 'border-amber-200/80 bg-white/85',
        iconWrap: 'from-amber-500 to-orange-500',
        bar: 'from-amber-400 to-orange-500',
        text: 'text-amber-700'
      };
    case 'ENGINE_TEMP':
      return {
        card: 'border-indigo-100/90 bg-white/85',
        iconWrap: 'from-indigo-500 to-blue-600',
        bar: 'from-indigo-500 to-cyan-500',
        text: 'text-indigo-700'
      };
    case 'STAIR':
      return {
        card: 'border-sky-200/80 bg-white/85',
        iconWrap: 'from-sky-500 to-cyan-600',
        bar: 'from-sky-500 to-blue-600',
        text: 'text-sky-700'
      };
    default:
      return {
        card: 'border-emerald-200/80 bg-white/85',
        iconWrap: 'from-emerald-500 to-teal-600',
        bar: 'from-emerald-500 to-teal-500',
        text: 'text-emerald-700'
      };
  }
}

export default function BaggageIotPage({
  baggages = [],
  tickets = [],
  flights = [],
  iotState = { running: true, sensors: [] },
  perms = { viewBaggageSection: true, manageBaggage: true, viewIotSection: true, controlIot: true },
  onToggleIot,
  onRefresh,
  notify,
  onAddLog
}) {
  const [selectedPnr, setSelectedPnr] = useState('');
  const [bagWeight, setBagWeight] = useState('18');
  const [bagSearch, setBagSearch] = useState('');
  const [iotFlightFilter, setIotFlightFilter] = useState('ALL');
  const [ppbmWarning, setPpbmWarning] = useState('');

  const activeTickets = tickets.filter(
    (t) => t.checkinStatus !== 'Đã hủy' && t.booking?.status !== 'Đã hủy'
  );
  const effectivePnr = selectedPnr || activeTickets[0]?.booking?.pnrCode || '';
  const sensors = iotState.sensors || [];

  const filteredBaggages = useMemo(() => {
    const q = bagSearch.trim().toLowerCase();
    if (!q) return baggages;
    return baggages.filter(
      (b) =>
        b.baggageTag?.toLowerCase().includes(q) ||
        b.booking?.pnrCode?.toLowerCase().includes(q) ||
        b.rfidEpc?.toLowerCase().includes(q)
    );
  }, [baggages, bagSearch]);

  const filteredSensors = useMemo(() => {
    if (iotFlightFilter === 'ALL') return sensors;
    return sensors.filter((s) => String(s.flight?.flightId) === String(iotFlightFilter));
  }, [sensors, iotFlightFilter]);

  const summaryStats = useMemo(() => {
    const overweight = baggages.filter((b) => b.isOverweight || b.weightKg > 23).length;
    const delivered = baggages.filter((b) => (b.stageIdx ?? 0) >= 3).length;
    const alertSensors = sensors.filter((s) => {
      const isEngine = s.serviceType === 'ENGINE_TEMP';
      const val = s.telemetryVal ?? 0;
      const threshold = s.alertThreshold ?? 100;
      return (isEngine && val > threshold) || (s.status && s.status.includes('Cảnh báo'));
    }).length;
    return {
      totalBags: baggages.length,
      overweight,
      delivered,
      totalSensors: sensors.length,
      alertSensors
    };
  }, [baggages, sensors]);

  async function handleAddBaggage(e) {
    e.preventDefault();
    if (!effectivePnr) {
      notify('Chưa có mã PNR hợp lệ để gắn thẻ hành lý.', true);
      return;
    }
    const weightKg = parseFloat(bagWeight);
    if (Number.isNaN(weightKg) || weightKg < 0.5 || weightKg > 60) {
      notify('Trọng lượng hành lý hợp lệ từ 0,5 kg đến 60 kg.', true);
      return;
    }
    try {
      const created = await apiFetch('/baggage', {
        method: 'POST',
        body: JSON.stringify({ pnrCode: effectivePnr, weightKg })
      });
      onAddLog?.(`Gắn thẻ QR hành lý ${created.baggageTag} (${created.weightKg}kg) cho vé ${effectivePnr}.`);
      notify(
        created.isOverweight
          ? `Đã gắn ${created.baggageTag} – Cảnh báo hành lý quá cước (>23kg)!`
          : `Đã gắn thẻ QR hành lý ${created.baggageTag} thành công!`
      );
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi gắn thẻ hành lý QR', true);
    }
  }

  async function handleNextStage(bag) {
    if ((bag.stageIdx ?? 0) >= 3) {
      notify(`Kiện ${bag.baggageTag} đã hoàn tất 4/4 chặng hành trình!`, false);
      return;
    }
    try {
      const res = await apiFetch(`/baggage/${bag.baggageTag}/scan-next`, { method: 'POST' });
      const stageName = res.stageName || BAG_STAGES[res.baggage?.stageIdx ?? 0];
      if (res.ppbmAlert) {
        setPpbmWarning(res.ppbmAlert);
        notify(res.ppbmAlert, true);
      } else {
        setPpbmWarning('');
        notify(`Quét ${bag.baggageTag} → ${stageName}`);
      }
      onAddLog?.(`Quét QR hành lý ${bag.baggageTag} → ${stageName}.`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi quét bước tiếp theo', true);
    }
  }

  async function handleNormalizeSensor(sensorId) {
    try {
      await apiFetch(`/iot/sensors/${sensorId}/normalize`, { method: 'POST' });
      onAddLog?.(`Chuẩn hóa thiết bị IoT ${sensorId} về ngưỡng an toàn.`);
      notify(`Đã chuẩn hóa thiết bị IoT ${sensorId} thành công!`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi chuẩn hóa cảm biến IoT', true);
    }
  }

  return (
    <section className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Tổng kiện hành lý RFID</div>
            <div className="text-2xl font-extrabold text-[#1e2438] mt-1">{summaryStats.totalBags}</div>
            <div className="text-[11px] font-semibold text-indigo-600 mt-0.5">
              Hoàn tất 4 chặng: {summaryStats.delivered} kiện
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
            <BaggageIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Hành lý quá cước (&gt;23kg)</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{summaryStats.overweight}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              Phụ thu tiêu chuẩn 200.000đ/kg
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
            <ClockIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Thiết bị IoT sân đỗ</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{summaryStats.totalSensors}</div>
            <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
              {iotState.running ? 'Luồng cảm biến đang bật' : 'Luồng cảm biến đang tạm dừng'}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
            <SensorMiniIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Cảnh báo ngưỡng kỹ thuật</div>
            <div className={`text-2xl font-extrabold mt-1 ${summaryStats.alertSensors > 0 ? 'text-rose-600' : 'text-[#1e2438]'}`}>
              {summaryStats.alertSensors}
            </div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              {summaryStats.alertSensors > 0 ? 'Cần chuẩn hóa thiết bị ngay' : 'Mọi thông số nằm trong ngưỡng'}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-violet-500/20">
            <SparkleIcon className="w-5 h-5" />
          </div>
        </div>
      </div>

      {ppbmWarning && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-3.5 text-xs flex items-center justify-between gap-3 shadow-sm">
          <div className="font-semibold">Cảnh báo an ninh PPBM: {ppbmWarning}</div>
          <button
            onClick={() => setPpbmWarning('')}
            className="text-rose-600 hover:text-rose-900 font-bold text-sm px-2"
          >
            ×
          </button>
        </div>
      )}

      <div
        className={`grid grid-cols-1 ${
          perms.viewBaggageSection && perms.viewIotSection ? 'xl:grid-cols-12' : ''
        } gap-5 items-start`}
      >
        {perms.viewBaggageSection && (
          <div
            className={`glass-card rounded-2xl p-5 ${
              perms.viewIotSection ? 'xl:col-span-7' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold text-[#1e2438]">
                  Theo dõi Hành lý QR / RFID 4 chặng
                </h2>
                <p className="text-[11px] text-slate-500">
                  Đồng bộ kiểm soát an ninh PPBM và định vị từng điểm quét sân bay
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={bagSearch}
                  onChange={(e) => setBagSearch(e.target.value)}
                  placeholder="Tra cứu mã BAG / PNR..."
                  className="input-glass w-44 py-1 text-xs"
                />
                <span className="badge badge-indigo">Miễn cước: ≤ 23 kg</span>
              </div>
            </div>

            {perms.manageBaggage && (
              <form onSubmit={handleAddBaggage} className="flex flex-wrap items-center gap-2 mb-4 text-xs">
                <div className="flex-1 min-w-[200px]">
                  <select
                    value={effectivePnr}
                    onChange={(e) => setSelectedPnr(e.target.value)}
                    className="input-glass py-1.5"
                  >
                    {activeTickets.map((t) => (
                      <option key={t.booking.pnrCode} value={t.booking.pnrCode}>
                        {t.booking.pnrCode} – {t.booking.passenger?.fullName} ({t.checkinStatus})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="w-24 relative">
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="50"
                    value={bagWeight}
                    onChange={(e) => setBagWeight(e.target.value)}
                    className="input-glass py-1.5 pr-7 font-semibold"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400 font-semibold pointer-events-none">
                    kg
                  </span>
                </div>
                <button type="submit" className="btn-primary px-3.5 py-2 text-xs whitespace-nowrap">
                  + Gắn thẻ QR
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-2.5 rounded-tl-lg whitespace-nowrap">Mã thẻ QR</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">PNR</th>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">Cân nặng</th>
                    <th className="py-2.5 px-2.5">Hành trình 4 chặng</th>
                    <th className="py-2.5 px-2.5 rounded-tr-lg whitespace-nowrap">Quét tiếp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-50">
                  {filteredBaggages.map((bg) => {
                    const stageIdx = Math.min(3, Math.max(0, bg.stageIdx ?? 0));
                    const over = bg.isOverweight || bg.weightKg > 23;
                    const doneAll = stageIdx >= 3;
                    return (
                      <tr key={bg.baggageTag} className="hover:bg-indigo-50/40 transition">
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <div className="font-mono font-bold text-indigo-700">{bg.baggageTag}</div>
                          <div className="text-[10px] font-mono text-slate-400">{bg.rfidEpc}</div>
                        </td>
                        <td className="py-2.5 px-2.5 font-mono font-semibold whitespace-nowrap">
                          {bg.booking?.pnrCode}
                        </td>
                        <td className={`py-2.5 px-2.5 whitespace-nowrap ${over ? 'text-rose-600 font-bold' : ''}`}>
                          <div>
                            {bg.weightKg} kg {over ? '(Quá cước)' : ''}
                          </div>
                          {over && (
                            <div className="text-[10px] font-medium text-rose-500">
                              +{Math.round((bg.weightKg - 23) * 200000).toLocaleString('vi-VN')} đ
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 min-w-[190px]">
                          <div className="flex items-center gap-1 mb-1.5">
                            {[0, 1, 2, 3].map((step) => (
                              <React.Fragment key={step}>
                                <span
                                  className={`w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center ${
                                    step <= stageIdx
                                      ? doneAll
                                        ? 'bg-emerald-500 text-white'
                                        : 'bg-indigo-600 text-white'
                                      : 'bg-slate-200 text-slate-500'
                                  }`}
                                >
                                  {step + 1}
                                </span>
                                {step < 3 && (
                                  <span
                                    className={`flex-1 h-1 rounded-full ${
                                      step < stageIdx
                                        ? doneAll
                                          ? 'bg-emerald-400'
                                          : 'bg-indigo-400'
                                        : 'bg-slate-200'
                                    }`}
                                  />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                          <span className={`badge ${doneAll ? 'badge-green' : stageIdx >= 2 ? 'badge-indigo' : 'badge-blue'}`}>
                            {stageIdx + 1}/4 · {BAG_STAGES[stageIdx]}
                          </span>
                          {bg.updatedAt && (
                            <div className="text-[10px] font-mono text-slate-400 mt-1">
                              Quét lúc: {String(bg.updatedAt).replace('T', ' ').slice(0, 19)}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {doneAll ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                              ✓ Hoàn tất
                            </span>
                          ) : (
                            <button
                              onClick={() => handleNextStage(bg)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold transition whitespace-nowrap"
                            >
                              Quét tiếp →
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredBaggages.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        Không tìm thấy kiện hành lý nào phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {perms.viewIotSection && (
          <div
            className={`glass-card rounded-2xl p-5 ${
              perms.viewBaggageSection ? 'xl:col-span-5' : ''
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#1e2438]">
                  Dịch vụ Mặt đất &amp; Cảm biến IoT
                </h2>
                <p className="text-[11px] text-slate-500">
                  Đồng bộ trực tiếp mỗi 2,5 giây · Ngưỡng cảnh báo động cơ &gt; 95°C
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <GlassSelect
                  ariaLabel="Lọc IoT theo chuyến bay"
                  value={iotFlightFilter}
                  onChange={(v) => setIotFlightFilter(String(v))}
                  className="w-40"
                  triggerClassName="py-1 px-2.5 text-xs"
                  options={[
                    { value: 'ALL', label: 'Tất cả chuyến' },
                    ...flights.map((f) => ({
                      value: String(f.flightId),
                      label: `Chuyến ${f.flightNo}`
                    }))
                  ]}
                />
                {perms.controlIot && (
                  <button
                    onClick={onToggleIot}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap flex-shrink-0 transition shadow-sm ${
                      iotState.running
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {iotState.running ? 'Tạm dừng IoT' : 'Bật luồng IoT'}
                  </button>
                )}
              </div>
            </div>

            <div
              className={`grid grid-cols-1 ${
                !perms.viewBaggageSection ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2 xl:grid-cols-1'
              } gap-3 text-xs`}
            >
              {filteredSensors.map((s) => {
                const isEngine = s.serviceType === 'ENGINE_TEMP';
                const maxVal = isEngine ? 110 : 100;
                const val = s.telemetryVal ?? 0;
                const threshold = s.alertThreshold ?? 100;
                const isAlert =
                  (isEngine && val > threshold) || (s.status && s.status.includes('Cảnh báo'));
                const pct = Math.min(100, Math.round((val / maxVal) * 100));
                const theme = getSensorTheme(s.serviceType, isAlert);

                return (
                  <div
                    key={s.sensorId}
                    className={`p-3.5 rounded-2xl border space-y-2.5 transition ${theme.card}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl bg-gradient-to-br ${theme.iconWrap} text-white flex items-center justify-center flex-shrink-0 shadow-sm`}
                        >
                          <SensorMiniIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#1e2438] truncate">{s.sensorName}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {s.sensorId} · Chuyến {s.flight?.flightNo || '--'}
                          </div>
                        </div>
                      </div>
                      <span className={`badge flex-shrink-0 ${isAlert ? 'badge-red' : 'badge-green'}`}>
                        {isAlert ? 'Cảnh báo!' : s.status}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className={`text-xl font-extrabold ${theme.text}`}>
                          {val}
                          {s.unit}
                        </span>
                        <span className="text-[10px] font-medium text-slate-400">
                          Ngưỡng ≤ {threshold}
                          {s.unit}
                        </span>
                      </div>
                      <button
                        onClick={() => handleNormalizeSensor(s.sensorId)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[11px] text-indigo-700 font-semibold transition whitespace-nowrap"
                      >
                        Chuẩn hóa
                      </button>
                    </div>

                    <div className="w-full bg-slate-200/80 h-2 rounded-full overflow-hidden">
                      <div
                        className={`bg-gradient-to-r ${theme.bar} h-2 rounded-full transition-all duration-300`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
