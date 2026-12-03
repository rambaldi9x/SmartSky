import React, { useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';

const BUSINESS_ROWS = ['1', '2'];
const ECONOMY_ROWS = ['12', '14', '15'];
const LEFT_COLS = ['A', 'B', 'C'];
const RIGHT_COLS = ['D', 'E', 'F'];

const EXTRA_BAGGAGE_OPTIONS = [
  { kg: 15, fee: 250000, label: '+15 kg hành lý ký gửi (+250.000 đ)' },
  { kg: 20, fee: 320000, label: '+20 kg hành lý ký gửi (+320.000 đ)' },
  { kg: 30, fee: 480000, label: '+30 kg hành lý ký gửi (+480.000 đ)' }
];

function formatVnd(num) {
  if (!num) return '0 đ';
  return Number(num).toLocaleString('vi-VN') + ' đ';
}

export default function ManageBookingModal({
  ticket,
  flights = [],
  tickets = [],
  onClose,
  onRefresh,
  notify,
  onAddLog,
  onOpenQr
}) {
  const bk = ticket?.booking || {};
  const fl = bk.flight || {};
  const isCheckedIn = ticket?.checkinStatus === 'Đã Check-in';
  const isCanceled = ticket?.checkinStatus === 'Đã hủy' || bk.status === 'Đã hủy';

  const [tab, setTab] = useState(isCheckedIn ? 'BAGGAGE' : 'SEAT');
  const [newSeat, setNewSeat] = useState(bk.seatNo || '15A');
  const [newFlightId, setNewFlightId] = useState(fl.flightId ? String(fl.flightId) : '');
  const [newDepDate, setNewDepDate] = useState(
    bk.departureDate || new Date().toISOString().slice(0, 10)
  );
  const [addBagKg, setAddBagKg] = useState(15);
  const [submitting, setSubmitting] = useState(false);

  const occupiedSeats = useMemo(() => {
    const targetFid = tab === 'RESCHEDULE' ? newFlightId : fl.flightId;
    const set = new Set();
    tickets.forEach((t) => {
      const tb = t.booking;
      if (!tb || tb.status === 'Đã hủy' || t.checkinStatus === 'Đã hủy') return;
      if (tb.pnrCode === bk.pnrCode) return;
      if (String(tb.flight?.flightId) === String(targetFid) && tb.seatNo) {
        set.add(tb.seatNo.toUpperCase());
      }
    });
    return set;
  }, [tickets, tab, newFlightId, fl.flightId, bk.pnrCode]);

  if (!ticket) return null;

  const isFreeChange =
    bk.ticketType === 'Phổ thông Linh hoạt' || bk.cabinClass === 'Thương gia';
  const paxCount = (bk.adultCount ?? 1) + (bk.childCount ?? 0);
  const bagOption =
    EXTRA_BAGGAGE_OPTIONS.find((o) => o.kg === Number(addBagKg)) || EXTRA_BAGGAGE_OPTIONS[0];

  async function handleChangeSeat(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const updated = await apiFetch(`/bookings/${bk.pnrCode}/change-seat`, {
        method: 'POST',
        body: JSON.stringify({ seatNo: newSeat.trim().toUpperCase() })
      });
      onAddLog?.(`Đổi ghế vé ${bk.pnrCode} sang ${newSeat.trim().toUpperCase()}.`);
      notify(`Đã đổi ghế ${bk.pnrCode} sang ${newSeat.trim().toUpperCase()} & cấp lại QR mới!`);
      await onRefresh();
      onClose();
      onOpenQr?.(updated);
    } catch (err) {
      notify(err.message || 'Không thể đổi ghế', true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReschedule(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const updated = await apiFetch(`/bookings/${bk.pnrCode}/reschedule`, {
        method: 'POST',
        body: JSON.stringify({
          flightId: Number(newFlightId),
          departureDate: newDepDate,
          seatNo: newSeat.trim().toUpperCase()
        })
      });
      onAddLog?.(`Đổi lịch vé ${bk.pnrCode} sang ngày ${newDepDate}.`);
      notify(
        isFreeChange
          ? `Đổi lịch bay ${bk.pnrCode} miễn phí thành công & tái ký QR mới!`
          : `Đổi lịch bay ${bk.pnrCode} thành công (phí đổi 300.000 đ)!`
      );
      await onRefresh();
      onClose();
      onOpenQr?.(updated);
    } catch (err) {
      notify(err.message || 'Không thể đổi lịch bay', true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddBaggage(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch(`/bookings/${bk.pnrCode}/add-baggage`, {
        method: 'POST',
        body: JSON.stringify({ extraBaggageKg: Number(addBagKg) })
      });
      onAddLog?.(`Mua thêm +${addBagKg}kg hành lý cho vé ${bk.pnrCode}.`);
      notify(`Đã bổ sung +${addBagKg}kg hành lý ký gửi cho vé ${bk.pnrCode}!`);
      await onRefresh();
      onClose();
    } catch (err) {
      notify(err.message || 'Không thể mua thêm hành lý', true);
    } finally {
      setSubmitting(false);
    }
  }

  function renderSeatGrid() {
    return (
      <div className="p-3 rounded-2xl bg-slate-50 border border-indigo-100 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span className="text-[#1e2438]">Chọn ghế mới (Ghế hiện tại: {bk.seatNo})</span>
          <span className="text-indigo-700 font-bold">Đang chọn: {newSeat}</span>
        </div>
        {[...BUSINESS_ROWS, ...ECONOMY_ROWS].map((row) => {
          const isBiz = row === '1' || row === '2';
          return (
            <div key={row} className="grid grid-cols-[1fr_1fr_1fr_18px_1fr_1fr_1fr] gap-1 items-center">
              {LEFT_COLS.map((col) => {
                const code = `${row}${col}`;
                const taken = occupiedSeats.has(code);
                const selected = newSeat.toUpperCase() === code;
                return (
                  <button
                    key={code}
                    type="button"
                    disabled={taken}
                    onClick={() => setNewSeat(code)}
                    className={`py-1 rounded-lg text-[10px] font-mono font-bold border transition ${
                      taken
                        ? 'bg-rose-100 text-rose-400 border-rose-200 cursor-not-allowed line-through'
                        : selected
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                        : isBiz
                        ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                        : 'bg-white text-slate-700 border-indigo-100 hover:bg-indigo-50'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
              <div className="text-[9px] font-bold text-slate-400 text-center">{row}</div>
              {RIGHT_COLS.map((col) => {
                const code = `${row}${col}`;
                const taken = occupiedSeats.has(code);
                const selected = newSeat.toUpperCase() === code;
                return (
                  <button
                    key={code}
                    type="button"
                    disabled={taken}
                    onClick={() => setNewSeat(code)}
                    className={`py-1 rounded-lg text-[10px] font-mono font-bold border transition ${
                      taken
                        ? 'bg-rose-100 text-rose-400 border-rose-200 cursor-not-allowed line-through'
                        : selected
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                        : isBiz
                        ? 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                        : 'bg-white text-slate-700 border-indigo-100 hover:bg-indigo-50'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white/95 backdrop-blur-xl rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-indigo-100 space-y-4 text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-indigo-50 pb-3">
          <div>
            <span className="badge badge-indigo mb-1">Đặt chỗ của tôi · Self-Service</span>
            <h3 className="text-base font-extrabold text-[#1e2438]">
              Quản lý Đặt chỗ {bk.pnrCode}
            </h3>
            <p className="text-[11px] text-slate-500">
              {fl.flightNo} ({fl.route ? `${fl.route.originCode} → ${fl.route.destCode}` : '--'}) ·{' '}
              {bk.departureDate || fl.depTime} · {bk.ticketType || bk.cabinClass}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center transition"
          >
            ×
          </button>
        </div>

        {/* Booking Details Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-2xl bg-indigo-50/50 border border-indigo-100">
          <div>
            <div className="text-[10px] text-slate-400 font-semibold">Hành khách</div>
            <div className="font-bold text-[#1e2438]">
              {bk.adultCount ?? 1} NL
              {(bk.childCount ?? 0) > 0 ? `, ${bk.childCount} TE` : ''}
              {(bk.infantCount ?? 0) > 0 ? `, ${bk.infantCount} EB` : ''}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 font-semibold">Ghế hiện tại</div>
            <div className="font-mono font-bold text-indigo-700">{bk.seatNo}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 font-semibold">Hành lý</div>
            <div className="font-bold text-[#1e2438]">{bk.baggageKg ?? 7} kg</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 font-semibold">Tổng vé</div>
            <div className="font-bold text-emerald-700">{formatVnd(bk.fareVnd)}</div>
          </div>
        </div>

        {isCanceled ? (
          <div className="p-4 rounded-2xl bg-slate-100 text-slate-600 text-center font-semibold">
            Đặt chỗ này đã bị hủy, không hỗ trợ thay đổi trực tuyến.
          </div>
        ) : (
          <>
            {/* Action Tabs */}
            <div className="grid grid-cols-3 gap-1.5 bg-indigo-50/70 p-1 rounded-2xl">
              <button
                type="button"
                disabled={isCheckedIn}
                onClick={() => setTab('SEAT')}
                className={`py-2 rounded-xl font-bold transition ${
                  tab === 'SEAT'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-indigo-700 disabled:opacity-40'
                }`}
              >
                Đổi ghế ngồi
              </button>
              <button
                type="button"
                disabled={isCheckedIn}
                onClick={() => setTab('RESCHEDULE')}
                className={`py-2 rounded-xl font-bold transition ${
                  tab === 'RESCHEDULE'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-indigo-700 disabled:opacity-40'
                }`}
              >
                Đổi lịch / Chuyến
              </button>
              <button
                type="button"
                onClick={() => setTab('BAGGAGE')}
                className={`py-2 rounded-xl font-bold transition ${
                  tab === 'BAGGAGE'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-indigo-700'
                }`}
              >
                + Hành lý
              </button>
            </div>

            {tab === 'SEAT' && (
              <form onSubmit={handleChangeSeat} className="space-y-3">
                {renderSeatGrid()}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full btn-primary py-2.5 text-xs disabled:opacity-60"
                >
                  {submitting ? 'Đang cập nhật khóa ghế...' : `Xác nhận đổi sang ghế ${newSeat} & Cấp lại QR`}
                </button>
              </form>
            )}

            {tab === 'RESCHEDULE' && (
              <form onSubmit={handleReschedule} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">Chuyến bay mới</label>
                    <select
                      value={newFlightId}
                      onChange={(e) => setNewFlightId(e.target.value)}
                      className="input-glass py-1.5"
                    >
                      {flights.map((f) => (
                        <option key={f.flightId} value={f.flightId}>
                          {f.flightNo} ({f.route?.originCode}→{f.route?.destCode} · {f.depTime})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">Ngày bay mới</label>
                    <input
                      type="date"
                      value={newDepDate}
                      onChange={(e) => setNewDepDate(e.target.value)}
                      required
                      className="input-glass py-1.5"
                    />
                  </div>
                </div>
                {renderSeatGrid()}
                <div
                  className={`p-2.5 rounded-xl border text-[11px] font-semibold ${
                    isFreeChange
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {isFreeChange
                    ? `Gói ${bk.ticketType || bk.cabinClass}: Miễn phí đổi lịch bay (0 đ)`
                    : 'Gói Phổ thông Tiết kiệm: Phí đổi chuyến/ngày là 300.000 đ'}
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full btn-primary py-2.5 text-xs disabled:opacity-60"
                >
                  {submitting ? 'Đang đổi lịch bay...' : 'Xác nhận Đổi lịch bay & Tái ký vé QR'}
                </button>
              </form>
            )}

            {tab === 'BAGGAGE' && (
              <form onSubmit={handleAddBaggage} className="space-y-3">
                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">
                    Chọn gói hành lý ký gửi mua thêm ({paxCount} hành khách có ghế)
                  </label>
                  <select
                    value={addBagKg}
                    onChange={(e) => setAddBagKg(Number(e.target.value))}
                    className="input-glass py-2"
                  >
                    {EXTRA_BAGGAGE_OPTIONS.map((opt) => (
                      <option key={opt.kg} value={opt.kg}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-100 flex items-center justify-between">
                  <span className="text-slate-600 font-semibold">
                    Tổng chi phí bổ sung ({paxCount} × {formatVnd(bagOption.fee)})
                  </span>
                  <span className="text-sm font-extrabold text-indigo-700">
                    {formatVnd(bagOption.fee * paxCount)}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full btn-primary py-2.5 text-xs disabled:opacity-60"
                >
                  {submitting ? 'Đang cập nhật hành lý...' : `Xác nhận mua thêm +${addBagKg}kg hành lý`}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
