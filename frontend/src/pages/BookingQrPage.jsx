import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';
import GlassSelect from '../components/GlassSelect.jsx';
import { CoinIcon, QrMiniIcon, TicketIcon } from '../components/Icons.jsx';

const BUSINESS_ROWS = ['1', '2'];
const ECONOMY_ROWS = ['12', '14', '15'];
const LEFT_COLS = ['A', 'B', 'C'];
const RIGHT_COLS = ['D', 'E', 'F'];

function normalizeSeatCode(code) {
  return (code || '')
    .trim()
    .toUpperCase()
    .replace(/^0+([1-9][0-9]*[A-Z]+)$/, '$1');
}

const ALL_GRID_SEATS = [...BUSINESS_ROWS, ...ECONOMY_ROWS].flatMap((r) =>
  [...LEFT_COLS, ...RIGHT_COLS].map((c) => `${r}${c}`)
);

function formatVnd(num) {
  if (!num) return '0 đ';
  return Number(num).toLocaleString('vi-VN') + ' đ';
}

function maskIdCard(idCard, showFull) {
  if (!idCard) return '--';
  if (showFull || idCard.length <= 4) return idCard;
  return '••••••••' + idCard.slice(-4);
}

function loyaltyBadgeClass(tier) {
  if (tier === 'Bạch Kim') return 'badge-indigo';
  if (tier === 'Vàng') return 'badge-amber';
  return 'badge-slate';
}

export default function BookingQrPage({
  flights = [],
  passengers = [],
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
  const [bkPhone, setBkPhone] = useState('');
  const [bkFlightId, setBkFlightId] = useState('');
  const [bkClass, setBkClass] = useState('Phổ thông');
  const [bkSeat, setBkSeat] = useState('15A');

  const [scanCode, setScanCode] = useState('');
  const [ticketQuery, setTicketQuery] = useState('');
  const [paxQuery, setPaxQuery] = useState('');
  const [showAddPax, setShowAddPax] = useState(false);
  const [newPax, setNewPax] = useState({ fullName: '', idCard: '', email: '', phone: '', loyaltyTier: 'Bạc' });
  const [showFullIdCard, setShowFullIdCard] = useState(false);
  const [mySessionPnrs, setMySessionPnrs] = useState([]);

  useEffect(() => {
    if (perms.onlyOwnTickets && session?.role === 'PASSENGER') {
      const cleanName = (session.fullName || 'Cao Hồng Sơn').replace(/\s*\([^)]*\)\s*$/, '').trim();
      setBkName((prev) => prev || cleanName);
      setBkIdCard((prev) => prev || '001204005054');
      setBkEmail((prev) => prev || 'son.ch@smartsky.vn');
      setBkPhone((prev) => prev || '0939326777');
    } else if (!perms.onlyOwnTickets) {
      setBkName((prev) => (prev === 'Cao Hồng Sơn' ? '' : prev));
      setBkIdCard((prev) => (prev === '001204005054' ? '' : prev));
      setBkEmail((prev) => (prev === 'son.ch@smartsky.vn' ? '' : prev));
      setBkPhone((prev) => (prev === '0939326777' ? '' : prev));
    }
  }, [perms.onlyOwnTickets, session]);

  const effectiveFlightId = bkFlightId || (flights[0]?.flightId ? String(flights[0].flightId) : '');
  const selectedFlight = flights.find((f) => String(f.flightId) === String(effectiveFlightId)) || flights[0];

  const occupiedSeats = useMemo(() => {
    const set = new Set();
    tickets.forEach((t) => {
      const bk = t.booking;
      if (!bk || bk.status === 'Đã hủy' || t.checkinStatus === 'Đã hủy') return;
      if (String(bk.flight?.flightId) === String(effectiveFlightId) && bk.seatNo) {
        set.add(normalizeSeatCode(bk.seatNo));
      }
    });
    return set;
  }, [tickets, effectiveFlightId]);

  useEffect(() => {
    const cur = normalizeSeatCode(bkSeat);
    if (cur && occupiedSeats.has(cur)) {
      const nextFree = ALL_GRID_SEATS.find((s) => !occupiedSeats.has(s));
      if (nextFree) {
        setBkSeat(nextFree);
        const row = nextFree.replace(/[^0-9]/g, '');
        setBkClass(BUSINESS_ROWS.includes(row) ? 'Thương gia' : 'Phổ thông');
      }
    }
  }, [occupiedSeats, bkSeat]);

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

  const filteredTickets = useMemo(() => {
    const q = ticketQuery.trim().toLowerCase();
    if (!q) return roleTickets;
    return roleTickets.filter((t) => {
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
  }, [roleTickets, ticketQuery]);

  const filteredPassengers = useMemo(() => {
    const q = paxQuery.trim().toLowerCase();
    if (!q) return passengers;
    return passengers.filter(
      (p) =>
        p.fullName?.toLowerCase().includes(q) ||
        p.idCard?.toLowerCase().includes(q) ||
        p.phone?.toLowerCase().includes(q)
    );
  }, [passengers, paxQuery]);

  const estimatedFare = bkClass === 'Thương gia' ? 4200000 : 1850000;

  const ticketStats = useMemo(() => {
    const checkedIn = roleTickets.filter((t) => t.checkinStatus === 'Đã Check-in').length;
    const waiting = roleTickets.filter((t) => t.checkinStatus === 'Chờ Check-in').length;
    const rev = roleTickets
      .filter((t) => t.checkinStatus !== 'Đã hủy' && t.booking?.status !== 'Đã hủy')
      .reduce((sum, t) => sum + (t.booking?.fareVnd || 0), 0);
    return { total: roleTickets.length, checkedIn, waiting, rev };
  }, [roleTickets]);

  async function handleCreatePassenger(e) {
    e.preventDefault();
    try {
      const created = await apiFetch('/passengers', {
        method: 'POST',
        body: JSON.stringify(newPax)
      });
      notify(`Đã tạo hồ sơ hành khách ${created.fullName} (Hạng ${created.loyaltyTier})!`);
      onAddLog?.(`Thêm hồ sơ hành khách ${created.fullName}.`);
      setNewPax({ fullName: '', idCard: '', email: '', phone: '', loyaltyTier: 'Bạc' });
      setShowAddPax(false);
      await onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi tạo hồ sơ hành khách', true);
    }
  }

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
          phone: bkPhone.trim() || null,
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
        setBkPhone('');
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
    const ok = await onCheckinQr(code, selectedFlight?.gate || 'G04');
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

  async function handleCancelBooking(t) {
    const pnr = t.booking?.pnrCode;
    if (!pnr) return;
    try {
      await apiFetch(`/bookings/${pnr}/cancel`, { method: 'POST' });
      onAddLog?.(`Hủy đặt chỗ ${pnr} và giải phóng ghế ${t.booking?.seatNo}.`);
      notify(`Đã hủy đặt chỗ ${pnr} và trả lại ghế trống ${t.booking?.seatNo}!`);
      await onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi hủy đặt chỗ', true);
    }
  }

  function selectPassengerForBooking(p) {
    setBkName(p.fullName || '');
    setBkIdCard(p.idCard || '');
    setBkEmail(p.email || '');
    setBkPhone(p.phone || '');
    notify(`Đã chọn hành khách ${p.fullName} để đặt vé!`);
  }

  function renderSeatButton(seatCode) {
    const normCode = normalizeSeatCode(seatCode);
    const taken = occupiedSeats.has(normCode);
    const active = normalizeSeatCode(bkSeat) === normCode;
    return (
      <button
        key={seatCode}
        type="button"
        disabled={taken}
        onClick={() => {
          setBkSeat(seatCode);
          const seatRow = seatCode.replace(/[^0-9]/g, '');
          setBkClass(BUSINESS_ROWS.includes(seatRow) ? 'Thương gia' : 'Phổ thông');
        }}
        className={`h-8 rounded-lg text-[11px] font-bold border transition ${
          taken
            ? 'bg-slate-200 text-slate-400 border-slate-300 cursor-not-allowed line-through'
            : active
            ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
            : 'bg-white hover:bg-indigo-50 text-slate-700 border-indigo-100'
        }`}
      >
        {seatCode}
      </button>
    );
  }

  return (
    <section className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Tổng vé điện tử QR</div>
            <div className="text-2xl font-extrabold text-[#1e2438] mt-1">{ticketStats.total} vé</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              {ticketStats.waiting} chờ làm thủ tục
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
            <TicketIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Đã xác thực Check-in</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{ticketStats.checkedIn} vé</div>
            <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
              Xác thực chữ ký HMAC-SHA256
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
            <QrMiniIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Tổng giá trị vé hiệu lực</div>
            <div className="text-2xl font-extrabold text-[#1e2438] mt-1">{formatVnd(ticketStats.rev)}</div>
            <div className="text-[11px] font-medium text-indigo-600 mt-0.5">
              Phổ thông 1,85tr · Thương gia 4,2tr
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
            <CoinIcon className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Booking Form + Interactive Seat Map */}
      {perms.bookTicket && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 glass-card rounded-2xl p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-bold text-[#1e2438]">Đặt chỗ &amp; Cấp Vé điện tử QR</h2>
                <p className="text-xs text-slate-500">
                  Khóa ghế phân tán Redis SETNX (10 phút) &amp; chống trùng số ghế trên cùng chuyến bay
                </p>
              </div>
              <span className="badge badge-indigo">Giá vé: {formatVnd(estimatedFare)}</span>
            </div>

            <form onSubmit={handleCreateBooking} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Họ và tên hành khách</label>
                <input
                  type="text"
                  value={bkName}
                  onChange={(e) => setBkName(e.target.value)}
                  placeholder="VD: Nguyễn Minh An"
                  required
                  className="input-glass"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Số CCCD / Hộ chiếu</label>
                <input
                  type="text"
                  value={bkIdCard}
                  onChange={(e) => setBkIdCard(e.target.value)}
                  placeholder="VD: 001201009999"
                  required
                  className="input-glass font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email nhận vé điện tử</label>
                <input
                  type="email"
                  value={bkEmail}
                  onChange={(e) => setBkEmail(e.target.value)}
                  placeholder="hanhkhach@smartsky.vn"
                  className="input-glass"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={bkPhone}
                  onChange={(e) => setBkPhone(e.target.value)}
                  placeholder="09xxxxxxxx"
                  className="input-glass"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chọn chuyến bay</label>
                <GlassSelect
                  ariaLabel="Chọn chuyến bay"
                  value={effectiveFlightId}
                  onChange={(v) => setBkFlightId(String(v))}
                  options={flights.map((f) => ({
                    value: String(f.flightId),
                    label: `${f.flightNo} (${f.route?.originCode} → ${f.route?.destCode} · ${f.depTime} · Gate ${f.gate})`
                  }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Hạng vé</label>
                  <GlassSelect
                    ariaLabel="Hạng vé"
                    value={bkClass}
                    onChange={(v) => setBkClass(v)}
                    options={[
                      { value: 'Phổ thông', label: 'Phổ thông (1.850.000 đ)' },
                      { value: 'Thương gia', label: 'Thương gia (4.200.000 đ)' }
                    ]}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Số ghế</label>
                  <input
                    type="text"
                    value={bkSeat}
                    onChange={(e) => setBkSeat(e.target.value)}
                    required
                    placeholder="12A"
                    className="input-glass uppercase font-bold font-mono"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 pt-1">
                <button type="submit" className="w-full btn-primary py-2.5 text-xs">
                  Đặt chỗ &amp; Sinh Mã Vé QR
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-5 glass-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-[#1e2438]">
                  Sơ đồ Ghế khoang ({selectedFlight?.flightNo || '--'})
                </h3>
                <p className="text-[11px] text-slate-500">Bấm vào ghế trống để chọn nhanh</p>
              </div>
              <span className="badge badge-blue">Đã chọn: {bkSeat.trim().toUpperCase()}</span>
            </div>

            <div className="space-y-2 pt-1">
              <div className="text-[10.5px] font-bold uppercase text-amber-700">Khoang Thương gia (Hàng 1–2)</div>
              {BUSINESS_ROWS.map((row) => (
                <div key={row} className="grid grid-cols-7 gap-1.5 items-center">
                  {LEFT_COLS.map((c) => renderSeatButton(`${row}${c}`))}
                  <div className="text-center text-[10px] font-mono text-slate-400">{row}</div>
                  {RIGHT_COLS.map((c) => renderSeatButton(`${row}${c}`))}
                </div>
              ))}

              <div className="text-[10.5px] font-bold uppercase text-indigo-700 pt-2">Khoang Phổ thông (Hàng 12–15)</div>
              {ECONOMY_ROWS.map((row) => (
                <div key={row} className="grid grid-cols-7 gap-1.5 items-center">
                  {LEFT_COLS.map((c) => renderSeatButton(`${row}${c}`))}
                  <div className="text-center text-[10px] font-mono text-slate-400">{row}</div>
                  {RIGHT_COLS.map((c) => renderSeatButton(`${row}${c}`))}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2 text-[11px] text-slate-500 border-t border-indigo-50">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-white border border-indigo-200 inline-block" /> Ghế trống
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-indigo-600 inline-block" /> Đang chọn
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-slate-300 inline-block" /> Đã đặt
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Passenger CRM Directory (TC-15, TC-16, TC-25, R-09) */}
      {!perms.onlyOwnTickets && (
        <div className="glass-card rounded-2xl p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold text-[#1e2438]">Danh sách Hồ sơ Hành khách</h2>
              <p className="text-xs text-slate-500">
                Quản lý thông tin hành khách, phân hạng khách hàng thân thiết &amp; bảo mật CCCD
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={paxQuery}
                onChange={(e) => setPaxQuery(e.target.value)}
                placeholder="Tìm hành khách theo Tên / CCCD..."
                className="input-glass w-56 py-1.5 text-xs"
              />
              {perms.toggleIdPrivacy && (
                <button
                  type="button"
                  onClick={() => setShowFullIdCard((p) => !p)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                >
                  {showFullIdCard ? 'Ẩn số CCCD' : 'Hiện CCCD'}
                </button>
              )}
              {perms.bookTicket && (
                <button
                  type="button"
                  onClick={() => setShowAddPax((p) => !p)}
                  className="btn-primary px-3 py-1.5 text-xs whitespace-nowrap"
                >
                  {showAddPax ? 'Đóng' : '+ Thêm hành khách'}
                </button>
              )}
            </div>
          </div>

          {showAddPax && (
            <form onSubmit={handleCreatePassenger} className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
              <input
                value={newPax.fullName}
                onChange={(e) => setNewPax((p) => ({ ...p, fullName: e.target.value }))}
                placeholder="Họ và tên"
                required
                className="input-glass py-1.5"
              />
              <input
                value={newPax.idCard}
                onChange={(e) => setNewPax((p) => ({ ...p, idCard: e.target.value }))}
                placeholder="Số CCCD"
                required
                className="input-glass py-1.5 font-mono"
              />
              <input
                value={newPax.email}
                onChange={(e) => setNewPax((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email"
                className="input-glass py-1.5"
              />
              <input
                value={newPax.phone}
                onChange={(e) => setNewPax((p) => ({ ...p, phone: e.target.value }))}
                placeholder="Điện thoại"
                className="input-glass py-1.5"
              />
              <GlassSelect
                ariaLabel="Hạng thân thiết"
                value={newPax.loyaltyTier}
                onChange={(v) => setNewPax((p) => ({ ...p, loyaltyTier: v }))}
                triggerClassName="!py-1.5"
                options={[
                  { value: 'Bạc', label: 'Hạng Bạc' },
                  { value: 'Vàng', label: 'Hạng Vàng' },
                  { value: 'Bạch Kim', label: 'Hạng Bạch Kim' }
                ]}
              />
              <button type="submit" className="btn-primary py-1.5 text-xs">
                Lưu hồ sơ
              </button>
            </form>
          )}

          <div className="overflow-x-auto max-h-56">
            <table className="w-full text-xs text-left">
              <thead className="bg-indigo-50/70 text-slate-600 uppercase sticky top-0">
                <tr>
                  <th className="py-2 px-3 rounded-tl-lg">Hành khách</th>
                  <th className="py-2 px-3">Số CCCD</th>
                  <th className="py-2 px-3">Liên hệ</th>
                  <th className="py-2 px-3">Hạng thân thiết</th>
                  {perms.bookTicket && <th className="py-2 px-3 rounded-tr-lg">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-50">
                {filteredPassengers.map((p) => (
                  <tr key={p.passengerId} className="hover:bg-indigo-50/40 transition">
                    <td className="py-2.5 px-3 font-bold text-[#1e2438]">{p.fullName}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {maskIdCard(p.idCard, showFullIdCard)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {p.phone || '--'} {p.email ? `· ${p.email}` : ''}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`badge ${loyaltyBadgeClass(p.loyaltyTier)}`}>{p.loyaltyTier}</span>
                    </td>
                    {perms.bookTicket && (
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => selectPassengerForBooking(p)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold transition"
                        >
                          Chọn đặt vé
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {filteredPassengers.length === 0 && (
                  <tr>
                    <td colSpan={perms.bookTicket ? 5 : 4} className="py-4 text-center text-slate-400">
                      Không tìm thấy hồ sơ hành khách phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QR Check-in Gate & Electronic Tickets Table */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-bold text-[#1e2438]">
              {perms.onlyOwnTickets ? 'Vé điện tử QR của tôi' : 'Danh sách Vé điện tử QR & Check-in Gate'}
            </h2>
            <p className="text-xs text-slate-500">
              {perms.checkinQr
                ? 'Quét mã QR hoặc nhập mã PNR để làm thủ tục lên tàu một lần (One-Time Scan)'
                : 'Xem thẻ lên tàu điện tử QR hoặc hủy đặt chỗ trước giờ bay'}
            </p>
          </div>
          <input
            type="text"
            value={ticketQuery}
            onChange={(e) => setTicketQuery(e.target.value)}
            placeholder="Tìm PNR, tên khách, số hiệu..."
            className="input-glass w-60 py-1.5 text-xs"
          />
        </div>

        {perms.checkinQr && (
          <div className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-100 flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              placeholder="Quét chuỗi QR (SMARTSKY|TICKET|...) hoặc nhập mã PNR (VD: PNR801)"
              className="input-glass flex-1 min-w-[240px] py-1.5 font-mono"
            />
            <button
              type="button"
              onClick={handleQuickCheckin}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2 rounded-xl transition whitespace-nowrap"
            >
              Quét Check-in QR
            </button>
            <button
              type="button"
              onClick={handleTestTamperedQr}
              className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold px-3 py-2 rounded-xl transition whitespace-nowrap"
            >
              Thử QR giả mạo
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gradient-to-r from-indigo-50 to-sky-50 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3 rounded-tl-xl">Mã PNR</th>
                <th className="py-2.5 px-3">Hành khách</th>
                <th className="py-2.5 px-3">Chuyến bay</th>
                <th className="py-2.5 px-3">Ghế / Hạng</th>
                <th className="py-2.5 px-3">Giá vé</th>
                <th className="py-2.5 px-3">Trạng thái QR</th>
                <th className="py-2.5 px-3 rounded-tr-xl">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {filteredTickets.map((t) => {
                const bk = t.booking || {};
                const pax = bk.passenger || {};
                const fl = bk.flight || {};
                const isCancelled = t.checkinStatus === 'Đã hủy' || bk.status === 'Đã hủy';
                const isCheckedIn = t.checkinStatus === 'Đã Check-in';

                return (
                  <tr key={t.ticketId} className="hover:bg-indigo-50/40 transition">
                    <td className="py-3 px-3 font-mono font-bold text-indigo-700 whitespace-nowrap">
                      {bk.pnrCode}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-bold text-[#1e2438] flex items-center gap-1.5">
                        <span>{pax.fullName}</span>
                        <span className={`badge ${loyaltyBadgeClass(pax.loyaltyTier)}`}>{pax.loyaltyTier}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        CCCD: {maskIdCard(pax.idCard, showFullIdCard)}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-bold text-slate-800">
                        {fl.flightNo} ({fl.route?.originCode} → {fl.route?.destCode})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Giờ KH: {fl.depTime} · Gate {fl.gate}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-mono font-bold text-slate-800">{bk.seatNo}</span> ·{' '}
                      <span className="text-slate-600">{bk.cabinClass}</span>
                    </td>
                    <td className="py-3 px-3 font-semibold whitespace-nowrap">{formatVnd(bk.fareVnd)}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`badge ${
                          isCheckedIn ? 'badge-green' : isCancelled ? 'badge-slate' : 'badge-amber'
                        }`}
                      >
                        {t.checkinStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenQrModal(t)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold transition"
                        >
                          Xem QR Vé
                        </button>
                        {!isCancelled && !isCheckedIn && perms.bookTicket && (
                          <button
                            type="button"
                            onClick={() => handleCancelBooking(t)}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold transition"
                          >
                            Hủy vé
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredTickets.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    Chưa có vé điện tử nào phù hợp.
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
