import React, { useState } from 'react';
import { apiFetch } from '../api/client.js';

const BAG_STAGES = [
  'Đã Check-in quầy',
  'Qua băng chuyền BHS',
  'Đã lên hầm tàu bay',
  'Băng chuyền trả hành lý'
];

export default function BaggageIotPage({
  baggages = [],
  tickets = [],
  iotState = { running: true, sensors: [] },
  perms = { viewBaggageSection: true, manageBaggage: true, viewIotSection: true, controlIot: true },
  onToggleIot,
  onRefresh,
  notify,
  onAddLog
}) {
  const [selectedPnr, setSelectedPnr] = useState('');
  const [bagWeight, setBagWeight] = useState(18);
  const [ppbmWarning, setPpbmWarning] = useState('');

  const activeTickets = tickets.filter(
    (t) => t.checkinStatus !== 'Đã hủy' && t.booking?.status !== 'Đã hủy'
  );
  const effectivePnr = selectedPnr || activeTickets[0]?.booking?.pnrCode || '';
  const sensors = iotState.sensors || [];

  async function handleAddBaggage(e) {
    e.preventDefault();
    if (!effectivePnr) {
      notify('Chưa có mã PNR hợp lệ để gắn thẻ hành lý.', true);
      return;
    }
    const weightKg = Number(bagWeight);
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

      <div className={`grid grid-cols-1 ${perms.viewBaggageSection && perms.viewIotSection ? 'lg:grid-cols-2' : ''} gap-5`}>
        {perms.viewBaggageSection && (
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#1e2438]">
                Theo dõi Hành lý QR / RFID 4 chặng (UC-07)
              </h2>
              <span className="badge badge-indigo">Miễn cước: ≤ 23 kg</span>
            </div>

            <form onSubmit={handleAddBaggage} className="flex flex-wrap gap-2 mb-4 text-xs">
              <select
                value={effectivePnr}
                onChange={(e) => setSelectedPnr(e.target.value)}
                className="input-glass flex-1 min-w-[160px] py-1.5"
              >
                {activeTickets.map((t) => (
                  <option key={t.booking.pnrCode} value={t.booking.pnrCode}>
                    {t.booking.pnrCode} – {t.booking.passenger?.fullName} ({t.checkinStatus})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.5"
                min="1"
                max="50"
                value={bagWeight}
                onChange={(e) => setBagWeight(e.target.value)}
                className="input-glass w-20 py-1.5"
              />
              <button type="submit" className="btn-primary px-3.5 py-1.5 text-xs">
                + Gắn thẻ QR
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-2.5 rounded-tl-lg">Mã thẻ QR</th>
                    <th className="py-2.5 px-2.5">PNR</th>
                    <th className="py-2.5 px-2.5">Cân nặng</th>
                    <th className="py-2.5 px-2.5">Chặng hành trình</th>
                    <th className="py-2.5 px-2.5 rounded-tr-lg">Quét tiếp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-50">
                  {baggages.map((bg) => {
                    const stageIdx = Math.min(3, Math.max(0, bg.stageIdx ?? 0));
                    const over = bg.isOverweight || bg.weightKg > 23;
                    const doneAll = stageIdx >= 3;
                    return (
                      <tr key={bg.baggageTag} className="hover:bg-indigo-50/40 transition">
                        <td className="py-2.5 px-2.5">
                          <div className="font-mono font-bold text-indigo-700">{bg.baggageTag}</div>
                          <div className="text-[10px] font-mono text-slate-400">{bg.rfidEpc}</div>
                        </td>
                        <td className="py-2.5 px-2.5 font-mono font-semibold">{bg.booking?.pnrCode}</td>
                        <td className={`py-2.5 px-2.5 ${over ? 'text-rose-600 font-bold' : ''}`}>
                          <div>
                            {bg.weightKg} kg {over ? '(Quá cước)' : ''}
                          </div>
                          {over && (
                            <div className="text-[10px] font-medium text-rose-500">
                              +{Math.round((bg.weightKg - 23) * 200000).toLocaleString('vi-VN')} đ
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5">
                          <span className={`badge ${stageIdx >= 2 ? 'badge-green' : 'badge-blue'}`}>
                            {stageIdx + 1}/4 · {BAG_STAGES[stageIdx]}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5">
                          {doneAll ? (
                            <span className="text-emerald-600 font-semibold">✓ Hoàn tất</span>
                          ) : (
                            <button
                              onClick={() => handleNextStage(bg)}
                              className="text-indigo-600 hover:text-indigo-800 font-semibold whitespace-nowrap"
                            >
                              Quét tiếp →
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {baggages.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-5 text-center text-slate-400">
                        Chưa có hành lý nào được gắn thẻ QR.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {perms.viewIotSection && (
          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#1e2438]">
                  Dịch vụ Mặt đất &amp; Cảm biến IoT (UC-08)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Cập nhật 2,5s qua Kafka ground.iot · Ngưỡng cảnh báo động cơ &gt; 95°C
                </p>
              </div>
              {perms.controlIot && (
                <button
                  onClick={onToggleIot}
                  className="btn-primary px-3.5 py-1.5 text-xs whitespace-nowrap flex-shrink-0"
                >
                  {iotState.running ? 'Dừng luồng IoT' : 'Bật luồng IoT'}
                </button>
              )}
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 ${!perms.viewBaggageSection ? 'lg:grid-cols-4' : ''} gap-3 text-xs`}>
              {sensors.map((s) => {
                const isEngine = s.serviceType === 'ENGINE_TEMP';
                const maxVal = isEngine ? 110 : 100;
                const val = s.telemetryVal ?? 0;
                const threshold = s.alertThreshold ?? 100;
                const isAlert =
                  (isEngine && val > threshold) || (s.status && s.status.includes('Cảnh báo'));
                const pct = Math.min(100, Math.round((val / maxVal) * 100));

                return (
                  <div
                    key={s.sensorId}
                    className={`p-3.5 rounded-2xl border space-y-2 transition ${
                      isAlert
                        ? 'border-rose-200 bg-rose-50/75'
                        : 'border-indigo-100/80 bg-white/75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#1e2438]">{s.sensorName}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {s.sensorId} · Chuyến {s.flight?.flightNo || '--'}
                        </div>
                      </div>
                      <span className={`badge flex-shrink-0 ${isAlert ? 'badge-red' : 'badge-green'}`}>
                        {isAlert ? 'Cảnh báo!' : s.status}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between">
                      <span className={`text-xl font-extrabold ${isAlert ? 'text-rose-600' : 'text-indigo-700'}`}>
                        {val}
                        {s.unit}
                      </span>
                      <button
                        onClick={() => handleNormalizeSensor(s.sensorId)}
                        className="text-[11px] text-indigo-600 hover:underline font-semibold"
                      >
                        Chuẩn hóa
                      </button>
                    </div>

                    <div className="w-full bg-indigo-100 h-2 rounded-full overflow-hidden">
                      <div
                        className={`${isAlert ? 'bg-rose-500' : 'bg-indigo-600'} h-2 rounded-full transition-all duration-300`}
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
