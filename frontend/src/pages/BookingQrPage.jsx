import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';

const SEAT_ROWS = ['1', '2', '12', '14', '15'];
const SEAT_COLS = ['A', 'B', 'C', 'D', 'E', 'F'];

function formatVnd(num) {
  if (!num) return '0 đ';
  return Number(num).toLocaleString('vi-VN') + ' đ';
}

function maskIdCard(idCard, showFull) {
  if (!idCard) return '--';
  if (showFull || idCard.length <= 4) return idCard;
  return '••••••••' + idCard.slice(-4);
}

export default function BookingQrPage({
  flights = [],
  tickets = [],
  session = null,
  perms = { bookTicket: true, checkinQr: true, toggleIdPrivacy: true, onlyOwnTickets: false },
  onOpenQrModal,
  onCheckinQr,
  onRefresh,
  notify,
  onAddLog
}) {
  const [bkName, setBkName] = useState('');
  const [bkIdCard, setBkIdCard] = useState('');
  const [bkEmail, setBkEmail] = useState('');
  const [bkFlightId, setBkFlightId] = useState('');
  const [bkClass, setBkClass] = useState('Phổ thông');
  const [bkSeat, setBkSeat] = useState('15A');
  const [scanCode, setScanCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFullIdCard, setShowFullIdCard] = useState(false);
  const [mySessionPnrs, setMySessionPnrs] = useState([]);

  useEffect(() => {
    if (perms.onlyOwnTickets && session?.role === 'PASSENGER') {
      const cleanName = (session.fullName || 'Cao Hồng Sơn').replace(/\s*\([^)]*\)\s*$/, '').trim();
      setBkName((prev) => prev || cleanName);
      setBkIdCard((prev) => prev || '001204005054');
      setBkEmail((prev) => prev || 'sonch.b25dtcn054@stu.ptit.edu.vn');
    } else if (!perms.onlyOwnTickets) {
      setBkName((prev) => (prev === 'Cao Hồng Sơn' ? '' : prev));
      setBkIdCard((prev) => (prev === '001204005054' ? '' : prev));
      setBkEmail((prev) => (prev === 'sonch.b25dtcn054@stu.ptit.edu.vn' ? '' : prev));
    }
  }, [perms.onlyOwnTickets, session]);

  const effectiveFlightId = bkFlightId || (flights[0]?.flightId ? String(flights[0].flightId) : '');

  const occupiedSeats = useMemo(() => {
    const set = new Set();
    tickets.forEach((t) => {
      const bk = t.booking;
      if (!bk || bk.status === 'Đã hủy' || t.checkinStatus === 'Đã hủy') return;
      if (String(bk.flight?.flightId) === String(effectiveFlightId) && bk.seatNo) {
        set.add(bk.seatNo.toUpperCase());
      }
    });
    return set;
  }, [tickets, effectiveFlightId]);

  const roleTickets = useMemo(() => {
    if (!perms.onlyOwnTickets) return tickets;
    const myName = (session?.fullName || 'Cao Hồng Sơn').replace(/\s*\([^)]*\)\s*$/, '').trim().toLowerCase();
    return tickets.filter((t) => {
      const bk = t.booking || {};
      const pax = bk.passenger || {};
      return (
        pax.idCard === '001204005054' ||
        (myName && pax.fullName?.toLowerCase().includes(myName)) ||
        mySessionPnrs.includes(bk.pnrCode)
      );
    });
  }, [tickets, perms.onlyOwnTickets, session, mySessionPnrs]);

  const filteredTickets = roleTickets.filter((t) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const bk = t.booking || {};
    const pax = bk.passenger || {};
    const fl = bk.flight || {};
    return (
      bk.pnrCode?.toLowerCase().includes(q) ||
      pax.fullName?.toLowerCase().includes(q) ||
      pax.idCard?.toLowerCase().includes(q) ||
      fl.flightNo?.toLowerCase().includes(q)
    );
  });

  async function handleCreateBooking(e) {
    e.preventDefault();
    const fullName = bkName.trim();
    const idCard = bkIdCard.trim();
    const seatNo = bkSeat.trim().toUpperCase();
    if (!fullName || !idCard || !seatNo || !effectiveFlightId) return;

    try {
      const newTicket = await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          idCard,
          email: bkEmail.trim() || null,
          phone: null,
          flightId: Number(effectiveFlightId),
          seatNo,
          cabinClass: bkClass
        })
      });

      const pnr = newTicket?.booking?.pnrCode || 'PNR';
      const flNo = newTicket?.booking?.flight?.flightNo || '';
      setMySessionPnrs((prev) => [pnr, ...prev]);
      onAddLog?.(`Đặt vé mới ${pnr} cho ${fullName} (${flNo}, ghế ${seatNo}).`);
      notify(`Đã tạo vé ${pnr} và sinh mã QR ký số HMAC-SHA256 thành công!`);
      if (!perms.onlyOwnTickets) {
        setBkName('');
        setBkIdCard('');
        setBkEmail('');
      }
      await onRefresh();
      onOpenQrModal(newTicket);
    } catch (err) {
      notify(err.message || 'Lỗi đặt chỗ & sinh vé QR', true);
    }
  }

  async function handleQuickCheckin() {
    const code = scanCode.trim();
    if (!code) {
      notify('Vui lòng nhập mã PNR hoặc chuỗi QR cần Check-in.', true);
      return;
    }
    const ok = await onCheckinQr(code);
    if (ok) {
      setScanCode('');
    }
  }

  async function handleTestTamperedQr() {
    const sample = tickets.find((t) => t.checkinStatus === 'Chờ Check-in') || tickets[0];
    const pnr = sample?.booking?.pnrCode || 'PNR820';
    const fakeQr = `SMARTSKY|TICKET|${pnr}|SS801|99Z|000000000000|SIG:FAKE00000000000000000000`;
    setScanCode(fakeQr);
    await onCheckinQr(fakeQr);
  }

  async function handleCancelBooking(pnrCode) {
    try {
      await apiFetch(`/bookings/${pnrCode}/cancel`, { method: 'POST' });
      onAddLog?.(`Hủy đặt chỗ ${pnrCode} và giải phóng ghế trên Redis/PostgreSQL.`);
      notify(`Đã hủy vé ${pnrCode} và giải phóng ghế!`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi hủy đặt chỗ', true);
    }
  }

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="glass-card rounded-2xl p-5 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-[#1e2438] mb-3">Đặt chỗ &amp; Xuất vé mã QR (UC-05)</h2>
            <form onSubmit={handleCreateBooking} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Họ tên hành khách</label>
                <input
                  type="text"
                  value={bkName}
                  onChange={(e) => setBkName(e.target.value)}
                  required
                  placeholder="VD: Nguyễn Minh Khôi"
                  className="input-glass"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">Số CCCD / Hộ chiếu</label>
                  <input
                    type="text"
                    value={bkIdCard}
                    onChange={(e) => setBkIdCard(e.target.value)}
                    required
                    placeholder="001204012345"
                    className="input-glass"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">Email nhận vé</label>
                  <input
                    type="email"
                    value={bkEmail}
                    onChange={(e) => setBkEmail(e.target.value)}
                    placeholder="pax@ptit.edu.vn"
                    className="input-glass"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Chọn chuyến bay</label>
                <select
                  value={effectiveFlightId}
                  onChange={(e) => setBkFlightId(e.target.value)}
                  className="input-glass"
                >
                  {flights.map((f) => {
                    const routeText = f.route ? `${f.route.originCode} → ${f.route.destCode}` : '--';
                    return (
                      <option key={f.flightId} value={f.flightId}>
                        {f.flightNo} ({routeText} · {f.depTime})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">Hạng ghế</label>
                  <select
                    value={bkClass}
                    onChange={(e) => setBkClass(e.target.value)}
                    className="input-glass"
                  >
                    <option value="Phổ thông">Phổ thông (1,85tr)</option>
                    <option value="Thương gia">Thương gia (4,20tr)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">Số ghế</label>
                  <input
                    type="text"
                    value={bkSeat}
                    onChange={(e) => setBkSeat(e.target.value)}
                    required
                    className="input-glass uppercase font-semibold"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#1e2438]">Chọn nhanh sơ đồ ghế (Redis Lock)</span>
                  <span className="text-slate-400">Đỏ: Đã đặt</span>
                </div>
                <div className="space-y-1">
                  {SEAT_ROWS.map((row) => (
                    <div key={row} className="grid grid-cols-6 gap-1">
                      {SEAT_COLS.map((col) => {
                        const code = `${row}${col}`;
                        const isTaken = occupiedSeats.has(code);
                        const isSelected = bkSeat.trim().toUpperCase() === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            disabled={isTaken}
                            onClick={() => {
                              setBkSeat(code);
                              if (row === '1' || row === '2') setBkClass('Thương gia');
                              else setBkClass('Phổ thông');
                            }}
                            className={`py-1 rounded-lg text-[10px] font-mono font-semibold border transition ${
                              isTaken
                                ? 'bg-rose-100 text-rose-500 border-rose-200 cursor-not-allowed line-through'
                                : isSelected
                                ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                                : 'bg-white hover:bg-indigo-50 text-slate-700 border-indigo-100'
                            }`}
                          >
                            {code}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              <button type="submit" className="w-full btn-primary py-2.5 text-xs">
                + Đặt chỗ &amp; Sinh mã QR Vé
              </button>
            </form>
          </div>

          {perms.checkinQr ? (
            <div className="pt-4 border-t border-indigo-50 space-y-2.5">
              <h3 className="text-xs font-bold text-[#1e2438]">
                Quét / Xác thực Check-in QR nhanh (UC-06 · BR-01/02)
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleQuickCheckin()}
                  placeholder="Nhập PNR hoặc chuỗi SMARTSKY|TICKET|..."
                  className="input-glass py-1.5 flex-1 min-w-0"
                />
                <button
                  onClick={handleQuickCheckin}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition flex-shrink-0"
                >
                  Check-in
                </button>
              </div>
              <button
                type="button"
                onClick={handleTestTamperedQr}
                className="w-full py-2 rounded-xl border border-rose-200 bg-rose-50/80 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold transition"
              >
                Giả lập quét mã QR giả mạo (Test BR-01 HMAC-SHA256)
              </button>
            </div>
          ) : (
            <div className="pt-4 border-t border-indigo-50">
              <div className="p-3 rounded-xl bg-indigo-50/80 border border-indigo-100 text-[11px] text-indigo-900">
                <strong>Lưu ý Check-in (UC-06):</strong> Xuất trình thẻ lên tàu bay điện tử cho Nhân viên Mặt đất (GROUND) tại cửa khởi hành.
              </div>
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-[#1e2438]">
              {perms.onlyOwnTickets
                ? `Vé điện tử QR của tôi (${filteredTickets.length})`
                : `Danh sách Đặt chỗ & Vé điện tử QR (${filteredTickets.length})`}
            </h2>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm PNR, họ tên, chuyến..."
                className="input-glass w-44 py-1.5 text-xs"
              />
              {perms.toggleIdPrivacy && (
                <button
                  type="button"
                  onClick={() => setShowFullIdCard(!showFullIdCard)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition"
                >
                  {showFullIdCard ? 'Ẩn CCCD' : 'Hiện CCCD'}
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3 rounded-tl-lg">Mã PNR</th>
                  <th className="py-2.5 px-3">Hành khách</th>
                  <th className="py-2.5 px-3">Chuyến / Ghế</th>
                  <th className="py-2.5 px-3">Giá vé</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 px-3 rounded-tr-lg">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-50">
                {filteredTickets.map((t) => {
                  const bk = t.booking || {};
                  const pax = bk.passenger || {};
                  const fl = bk.flight || {};
                  const isCanceled = t.checkinStatus === 'Đã hủy' || bk.status === 'Đã hủy';
                  const clsBadge = isCanceled
                    ? 'badge-slate'
                    : t.checkinStatus === 'Đã Check-in'
                    ? 'badge-green'
                    : 'badge-amber';

                  return (
                    <tr key={t.ticketId} className="hover:bg-indigo-50/40 transition">
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">{bk.pnrCode}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#1e2438]">{pax.fullName}</div>
                        <div className="text-slate-400 text-[11px]">
                          {maskIdCard(pax.idCard, showFullIdCard)} · {bk.cabinClass}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-medium">
                        {fl.flightNo} · Ghế {bk.seatNo}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700 whitespace-nowrap">
                        {formatVnd(bk.fareVnd)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`badge ${clsBadge}`}>{t.checkinStatus}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => onOpenQrModal(t)}
                            className="btn-primary px-2.5 py-1 text-[11px] whitespace-nowrap"
                          >
                            Xem QR
                          </button>
                          {!isCanceled && (
                            <button
                              onClick={() => handleCancelBooking(bk.pnrCode)}
                              className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 font-semibold text-[11px] transition whitespace-nowrap"
                            >
                              Hủy
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredTickets.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      {perms.onlyOwnTickets
                        ? 'Bạn chưa có vé điện tử nào. Hãy chọn chuyến bay & ghế ở bên trái để đặt vé!'
                        : 'Không tìm thấy vé điện tử phù hợp.'}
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
