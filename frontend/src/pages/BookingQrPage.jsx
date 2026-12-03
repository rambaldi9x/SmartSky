import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';
import { ClockIcon, CoinIcon, QrMiniIcon, TicketIcon } from '../components/Icons.jsx';
import ManageBookingModal from '../components/ManageBookingModal.jsx';

const BUSINESS_ROWS = ['1', '2'];
const ECONOMY_ROWS = ['12', '14', '15'];
const LEFT_COLS = ['A', 'B', 'C'];
const RIGHT_COLS = ['D', 'E', 'F'];

const FARE_PACKAGES = [
  {
    id: 'Phổ thông Tiết kiệm',
    cabinClass: 'Phổ thông',
    price: 1850000,
    baggageText: '7 kg xách tay',
    perks: 'Đổi lịch phí 300k · Không hoàn',
    badge: 'Tiết kiệm'
  },
  {
    id: 'Phổ thông Linh hoạt',
    cabinClass: 'Phổ thông',
    price: 2450000,
    baggageText: '7 kg xách tay + 20 kg ký gửi',
    perks: 'Miễn phí đổi lịch · Hoàn vé 80%',
    badge: 'Phổ biến'
  },
  {
    id: 'Thương gia',
    cabinClass: 'Thương gia',
    price: 4200000,
    baggageText: '14 kg xách tay + 32 kg ký gửi',
    perks: 'Phòng chờ VIP · Miễn phí đổi lịch',
    badge: 'Cao cấp'
  }
];

const EXTRA_BAGGAGE_OPTIONS = [
  { kg: 0, fee: 0, label: 'Theo tiêu chuẩn gói vé (+0 đ)' },
  { kg: 15, fee: 250000, label: 'Mua thêm +15 kg ký gửi (+250.000 đ/khách)' },
  { kg: 20, fee: 320000, label: 'Mua thêm +20 kg ký gửi (+320.000 đ/khách)' },
  { kg: 30, fee: 480000, label: 'Mua thêm +30 kg ký gửi (+480.000 đ/khách)' }
];

const PROMO_OFFERS = [
  { code: 'SMARTSKY10', label: 'Giảm 10% (tối đa 500k/chiều)' },
  { code: 'BAYKHUHOI', label: 'Giảm 300.000 đ vé Khứ hồi' },
  { code: 'PTITVIP', label: 'Giảm 200.000 đ Linh hoạt / VIP' }
];

function formatVnd(num) {
  if (!num) return '0 đ';
  return Number(num).toLocaleString('vi-VN') + ' đ';
}

function maskIdCard(idCard, showFull) {
  if (!idCard) return '--';
  if (showFull || idCard.length <= 4) return idCard;
  return '••••••••' + idCard.slice(-4);
}

function getLocalTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysIso(isoDate, days) {
  const d = new Date(isoDate + 'T00:00:00');
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortViDate(isoDate) {
  const d = new Date(isoDate + 'T00:00:00');
  const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${days[d.getDay()]}, ${dd}/${mm}`;
}

function parseMinutes(hhmm = '00:00') {
  const [h, m] = String(hhmm).split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function formatDuration(min) {
  if (!min) return '1g 30p';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h}g ${m > 0 ? m + 'p' : ''}`.trim();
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
  const todayIso = useMemo(() => getLocalTodayIso(), []);

  // Traveloka Search Bar State
  const [tripType, setTripType] = useState('Một chiều');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [destFilter, setDestFilter] = useState('ALL');
  const [departureDate, setDepartureDate] = useState(todayIso);
  const [returnDate, setReturnDate] = useState(() => addDaysIso(todayIso, 3));
  const [timeSlot, setTimeSlot] = useState('ALL');
  const [sortBy, setSortBy] = useState('EARLIEST');

  // Traveloka Passenger Counts & Ticket Tier
  const [adultCount, setAdultCount] = useState(1);
  const [childCount, setChildCount] = useState(0);
  const [infantCount, setInfantCount] = useState(0);
  const [ticketType, setTicketType] = useState('Phổ thông Tiết kiệm');
  const [extraBaggageKg, setExtraBaggageKg] = useState(0);
  const [promoCode, setPromoCode] = useState('');

  // Selected Flights & Seats
  const [bkFlightId, setBkFlightId] = useState('');
  const [retFlightId, setRetFlightId] = useState('');
  const [bkSeat, setBkSeat] = useState('15A');
  const [retSeat, setRetSeat] = useState('14C');
  const [activeSeatLeg, setActiveSeatLeg] = useState('OUTBOUND');

  // Passenger & Contact Info
  const [paxTitle, setPaxTitle] = useState('Ông');
  const [bkName, setBkName] = useState('');
  const [bkIdCard, setBkIdCard] = useState('');
  const [bkEmail, setBkEmail] = useState('');
  const [bkPhone, setBkPhone] = useState('');

  // Check-in & Table Filters & Manage Booking Modal
  const [scanCode, setScanCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showFullIdCard, setShowFullIdCard] = useState(false);
  const [mySessionPnrs, setMySessionPnrs] = useState([]);
  const [manageTicket, setManageTicket] = useState(null);

  useEffect(() => {
    if (perms.onlyOwnTickets && session?.role === 'PASSENGER') {
      const cleanName = (session.fullName || 'Cao Hồng Sơn').replace(/\s*\([^)]*\)\s*$/, '').trim();
      setBkName((prev) => prev || cleanName);
      setBkIdCard((prev) => prev || '001204005054');
      setBkEmail((prev) => prev || 'sonch.b25dtcn054@stu.ptit.edu.vn');
      setBkPhone((prev) => prev || '0984125054');
    } else if (!perms.onlyOwnTickets) {
      setBkName((prev) => (prev === 'Cao Hồng Sơn' ? '' : prev));
      setBkIdCard((prev) => (prev === '001204005054' ? '' : prev));
      setBkEmail((prev) => (prev === 'sonch.b25dtcn054@stu.ptit.edu.vn' ? '' : prev));
      setBkPhone((prev) => (prev === '0984125054' ? '' : prev));
    }
  }, [perms.onlyOwnTickets, session]);

  const airportOptions = useMemo(() => {
    const codes = new Set();
    flights.forEach((f) => {
      if (f.route?.originCode) codes.add(f.route.originCode);
      if (f.route?.destCode) codes.add(f.route.destCode);
    });
    return Array.from(codes).sort();
  }, [flights]);

  const flightOccupiedCounts = useMemo(() => {
    const map = {};
    tickets.forEach((t) => {
      const bk = t.booking;
      if (!bk || bk.status === 'Đã hủy' || t.checkinStatus === 'Đã hủy') return;
      const fid = bk.flight?.flightId;
      if (fid) map[fid] = (map[fid] || 0) + 1;
    });
    return map;
  }, [tickets]);

  const outboundCandidates = useMemo(() => {
    let list = flights.filter((f) => {
      const o = f.route?.originCode;
      const d = f.route?.destCode;
      if (originFilter !== 'ALL' && o !== originFilter) return false;
      if (destFilter !== 'ALL' && d !== destFilter) return false;
      const mins = parseMinutes(f.depTime);
      if (timeSlot === 'MORNING' && (mins < 360 || mins >= 720)) return false;
      if (timeSlot === 'AFTERNOON' && (mins < 720 || mins >= 1080)) return false;
      if (timeSlot === 'EVENING' && mins < 1080) return false;
      return true;
    });
    if (list.length === 0) list = [...flights];
    return [...list].sort((a, b) => {
      if (sortBy === 'SHORTEST') {
        return (a.route?.stdDurationMin || 90) - (b.route?.stdDurationMin || 90);
      }
      return parseMinutes(a.depTime) - parseMinutes(b.depTime);
    });
  }, [flights, originFilter, destFilter, timeSlot, sortBy]);

  const effectiveFlightId = useMemo(() => {
    if (bkFlightId && outboundCandidates.some((f) => String(f.flightId) === String(bkFlightId))) {
      return String(bkFlightId);
    }
    return outboundCandidates[0]?.flightId ? String(outboundCandidates[0].flightId) : '';
  }, [bkFlightId, outboundCandidates]);

  const selectedOutboundFlight = flights.find((f) => String(f.flightId) === String(effectiveFlightId));

  const returnCandidates = useMemo(() => {
    if (!selectedOutboundFlight?.route) return flights;
    const orig = selectedOutboundFlight.route.destCode;
    const dest = selectedOutboundFlight.route.originCode;
    const exactReverse = flights.filter(
      (f) => f.route?.originCode === orig && f.route?.destCode === dest
    );
    if (exactReverse.length > 0) return exactReverse;
    const otherFlights = flights.filter((f) => String(f.flightId) !== String(effectiveFlightId));
    return otherFlights.length > 0 ? otherFlights : flights;
  }, [flights, selectedOutboundFlight, effectiveFlightId]);

  const effectiveReturnFlightId = useMemo(() => {
    if (retFlightId && returnCandidates.some((f) => String(f.flightId) === String(retFlightId))) {
      return String(retFlightId);
    }
    return returnCandidates[0]?.flightId ? String(returnCandidates[0].flightId) : '';
  }, [retFlightId, returnCandidates]);

  const selectedPackage = FARE_PACKAGES.find((p) => p.id === ticketType) || FARE_PACKAGES[0];
  const selectedExtraBag =
    EXTRA_BAGGAGE_OPTIONS.find((b) => b.kg === Number(extraBaggageKg)) || EXTRA_BAGGAGE_OPTIONS[0];
  const isRoundTrip = tripType === 'Khứ hồi';
  const legsCount = isRoundTrip && effectiveReturnFlightId ? 2 : 1;

  // Live Traveloka Price & Promo Preview
  const pricing = useMemo(() => {
    const base = selectedPackage.price;
    const paxBaseLeg =
      base * adultCount +
      Math.round(base * 0.75) * childCount +
      Math.round(base * 0.1) * infantCount;
    const bagFeeLeg = selectedExtraBag.fee * (adultCount + childCount);
    const grossLeg = paxBaseLeg + bagFeeLeg;

    const code = promoCode.trim().toUpperCase();
    let discountLeg = 0;
    let promoNote = '';
    if (code === 'SMARTSKY10') {
      discountLeg = Math.min(500000, Math.round(grossLeg * 0.1));
      promoNote = 'Giảm 10%';
    } else if (code === 'BAYKHUHOI') {
      if (isRoundTrip) {
        discountLeg = Math.min(grossLeg, 150000);
        promoNote = 'Ưu đãi Khứ hồi';
      } else {
        promoNote = 'Chỉ áp dụng cho Khứ hồi';
      }
    } else if (code === 'PTITVIP') {
      if (ticketType === 'Phổ thông Linh hoạt' || selectedPackage.cabinClass === 'Thương gia') {
        discountLeg = Math.min(grossLeg, 200000);
        promoNote = 'Ưu đãi hạng cao cấp';
      } else {
        promoNote = 'Áp dụng cho Linh hoạt / Thương gia';
      }
    } else if (code) {
      promoNote = 'Mã chưa hợp lệ';
    }

    return {
      grossTotal: grossLeg * legsCount,
      discountTotal: discountLeg * legsCount,
      netTotal: Math.max(0, (grossLeg - discountLeg) * legsCount),
      promoNote
    };
  }, [selectedPackage, selectedExtraBag, adultCount, childCount, infantCount, promoCode, isRoundTrip, ticketType, legsCount]);

  // 7-day Fare Calendar Dates (±6 days from today)
  const fareDates = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysIso(todayIso, i);
      const isWeekend = [0, 6].includes(new Date(iso + 'T00:00:00').getDay());
      const baseDisplay =
        selectedPackage.cabinClass === 'Thương gia'
          ? '4,20tr'
          : selectedPackage.id === 'Phổ thông Linh hoạt'
          ? '2,45tr'
          : isWeekend
          ? '1,95tr'
          : '1,85tr';
      return { iso, label: formatShortViDate(iso), priceLabel: baseDisplay, isWeekend };
    });
  }, [todayIso, selectedPackage]);

  const activeMapFlightId =
    isRoundTrip && activeSeatLeg === 'RETURN' ? effectiveReturnFlightId : effectiveFlightId;

  const occupiedSeatsForMap = useMemo(() => {
    const set = new Set();
    tickets.forEach((t) => {
      const bk = t.booking;
      if (!bk || bk.status === 'Đã hủy' || t.checkinStatus === 'Đã hủy') return;
      if (String(bk.flight?.flightId) === String(activeMapFlightId) && bk.seatNo) {
        set.add(bk.seatNo.toUpperCase());
      }
    });
    return set;
  }, [tickets, activeMapFlightId]);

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

  const stats = useMemo(() => {
    const active = roleTickets.filter((t) => t.checkinStatus !== 'Đã hủy' && t.booking?.status !== 'Đã hủy');
    const checkedIn = active.filter((t) => t.checkinStatus === 'Đã Check-in').length;
    const waiting = active.filter((t) => t.checkinStatus !== 'Đã Check-in').length;
    const revenueMillion = (
      active.reduce((sum, t) => sum + Number(t.booking?.fareVnd || 0), 0) / 1_000_000
    ).toFixed(2);
    return { total: roleTickets.length, active: active.length, checkedIn, waiting, revenueMillion };
  }, [roleTickets]);

  const featuredTicket = useMemo(() => {
    if (!perms.onlyOwnTickets) return null;
    return (
      roleTickets.find((t) => t.checkinStatus !== 'Đã hủy' && t.booking?.status !== 'Đã hủy') ||
      null
    );
  }, [roleTickets, perms.onlyOwnTickets]);

  const filteredTickets = roleTickets.filter((t) => {
    const isCanceled = t.checkinStatus === 'Đã hủy' || t.booking?.status === 'Đã hủy';
    if (statusFilter === 'WAITING' && (isCanceled || t.checkinStatus === 'Đã Check-in')) return false;
    if (statusFilter === 'CHECKED_IN' && t.checkinStatus !== 'Đã Check-in') return false;
    if (statusFilter === 'CANCELLED' && !isCanceled) return false;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const bk = t.booking || {};
    const pax = bk.passenger || {};
    const fl = bk.flight || {};
    return (
      bk.pnrCode?.toLowerCase().includes(q) ||
      pax.fullName?.toLowerCase().includes(q) ||
      pax.idCard?.toLowerCase().includes(q) ||
      fl.flightNo?.toLowerCase().includes(q) ||
      bk.departureDate?.toLowerCase().includes(q)
    );
  });

  function handleSwapRoute() {
    setOriginFilter(destFilter);
    setDestFilter(originFilter);
  }

  function handleDepartureDateChange(val) {
    setDepartureDate(val);
    if (returnDate && val && returnDate < val) {
      setReturnDate(addDaysIso(val, 2));
    }
  }

  function handleSelectTicketPackage(pkg) {
    setTicketType(pkg.id);
    if (pkg.cabinClass === 'Thương gia' && !['1', '2'].includes(bkSeat.replace(/[A-F]/gi, ''))) {
      setBkSeat('1A');
      setRetSeat('1D');
    } else if (pkg.cabinClass === 'Phổ thông' && ['1', '2'].includes(bkSeat.replace(/[A-F]/gi, ''))) {
      setBkSeat('15A');
      setRetSeat('14C');
    }
  }

  async function handleCreateBooking(e) {
    e.preventDefault();
    const fullName = bkName.trim();
    const idCard = bkIdCard.trim();
    const outSeat = bkSeat.trim().toUpperCase();
    const retSeatClean = retSeat.trim().toUpperCase();
    if (!fullName || !idCard || !outSeat || !effectiveFlightId) return;
    if (isRoundTrip && returnDate < departureDate) {
      notify('Ngày về phải bằng hoặc sau ngày khởi hành.', true);
      return;
    }

    try {
      const payload = {
        fullName,
        idCard,
        email: bkEmail.trim() || null,
        phone: bkPhone.trim() || null,
        flightId: Number(effectiveFlightId),
        seatNo: outSeat,
        cabinClass: selectedPackage.cabinClass,
        tripType,
        ticketType: selectedPackage.id,
        departureDate,
        returnDate: isRoundTrip ? returnDate : null,
        returnFlightId: isRoundTrip && effectiveReturnFlightId ? Number(effectiveReturnFlightId) : null,
        returnSeatNo: isRoundTrip ? retSeatClean : null,
        extraBaggageKg: Number(extraBaggageKg) || 0,
        passengerTitle: paxTitle,
        adultCount,
        childCount,
        infantCount,
        promoCode: promoCode.trim().toUpperCase() || null
      };

      const newTicket = await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      const pnr = newTicket?.booking?.pnrCode || 'PNR';
      const pairedPnr = newTicket?.booking?.pairedPnr;
      const flNo = newTicket?.booking?.flight?.flightNo || '';
      setMySessionPnrs((prev) => (pairedPnr ? [pnr, pairedPnr, ...prev] : [pnr, ...prev]));
      onAddLog?.(
        pairedPnr
          ? `Đặt vé khứ hồi ${pnr} & ${pairedPnr} cho ${fullName} (${departureDate} → ${returnDate}).`
          : `Đặt vé mới ${pnr} cho ${fullName} (${flNo}, ngày ${departureDate}, ghế ${outSeat}).`
      );
      notify(
        pairedPnr
          ? `Đặt vé khứ hồi thành công: ${pnr} (Chiều đi) & ${pairedPnr} (Chiều về)!`
          : `Đã tạo vé ${pnr} (${selectedPackage.id}) và sinh mã QR ký số!`
      );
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
      onAddLog?.(`Hủy đặt chỗ ${pnrCode} và giải phóng ghế giữ chỗ.`);
      notify(`Đã hủy vé ${pnrCode} và giải phóng ghế!`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi hủy đặt chỗ', true);
    }
  }

  function renderSeatButton(row, col, isBusiness) {
    const code = `${row}${col}`;
    const isTaken = occupiedSeatsForMap.has(code);
    const currentSeat = isRoundTrip && activeSeatLeg === 'RETURN' ? retSeat : bkSeat;
    const isSelected = currentSeat.trim().toUpperCase() === code;
    return (
      <button
        key={code}
        type="button"
        disabled={isTaken}
        onClick={() => {
          if (isRoundTrip && activeSeatLeg === 'RETURN') {
            setRetSeat(code);
          } else {
            setBkSeat(code);
          }
          if (isBusiness && selectedPackage.cabinClass !== 'Thương gia') {
            setTicketType('Thương gia');
          } else if (!isBusiness && selectedPackage.cabinClass === 'Thương gia') {
            setTicketType('Phổ thông Tiết kiệm');
          }
        }}
        className={`py-1.5 rounded-lg text-[10px] font-mono font-bold border transition ${
          isTaken
            ? 'bg-rose-100 text-rose-500 border-rose-200 cursor-not-allowed line-through'
            : isSelected
            ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm ring-2 ring-indigo-300'
            : isBusiness
            ? 'bg-amber-50/90 hover:bg-amber-100 text-amber-900 border-amber-200'
            : 'bg-white hover:bg-indigo-50 text-slate-700 border-indigo-100'
        }`}
      >
        {code}
      </button>
    );
  }

  return (
    <section className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">
              {perms.onlyOwnTickets ? 'Vé hiện có của tôi' : 'Tổng vé đang hiệu lực'}
            </div>
            <div className="text-2xl font-extrabold text-[#1e2438] mt-1">{stats.active}</div>
            <div className="text-[11px] font-semibold text-indigo-600 mt-0.5">
              Tổng phát hành: {stats.total} giao dịch
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
            <TicketIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Đã Check-in QR</div>
            <div className="text-2xl font-extrabold text-emerald-600 mt-1">{stats.checkedIn}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              Xác thực chữ ký điện tử hợp lệ
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
            <QrMiniIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">Chờ làm thủ tục</div>
            <div className="text-2xl font-extrabold text-amber-600 mt-1">{stats.waiting}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">
              Sẵn sàng quét thẻ lên tàu tại cửa
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
            <ClockIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-500">
              {perms.onlyOwnTickets ? 'Tổng giá trị vé' : 'Doanh thu vé hiệu lực'}
            </div>
            <div className="text-2xl font-extrabold text-[#1e2438] mt-1">{stats.revenueMillion} tr</div>
            <div className="text-[11px] font-medium text-indigo-600 mt-0.5">
              Tiết kiệm 1,85tr · Linh hoạt 2,45tr · VIP 4,20tr
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-violet-500/20">
            <CoinIcon className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Full-Width Traveloka Search & Fare Calendar Bar */}
      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-indigo-50 p-1 text-xs font-bold">
              {['Một chiều', 'Khứ hồi'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setTripType(mode);
                    setActiveSeatLeg('OUTBOUND');
                  }}
                  className={`px-3 py-1.5 rounded-lg transition whitespace-nowrap ${
                    tripType === mode
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-indigo-700'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Ticket Tier Quick Pills */}
            <div className="inline-flex flex-wrap gap-1.5 text-xs">
              {FARE_PACKAGES.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => handleSelectTicketPackage(pkg)}
                  className={`px-3 py-1.5 rounded-xl font-semibold border transition ${
                    ticketType === pkg.id
                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                      : 'bg-white hover:bg-indigo-50 text-slate-700 border-indigo-100'
                  }`}
                >
                  {pkg.id} · {(pkg.price / 1_000_000).toFixed(2).replace('.', ',')}tr
                </button>
              ))}
            </div>
          </div>

          {/* Multi-Passenger Selector (Adults / Children / Infants) */}
          <div className="flex flex-wrap items-center gap-2 text-xs bg-indigo-50/60 border border-indigo-100 rounded-xl px-3 py-1.5">
            <span className="font-bold text-[#1e2438]">Hành khách:</span>
            <label className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <span>NL</span>
              <select
                aria-label="Số người lớn"
                value={adultCount}
                onChange={(e) => setAdultCount(Number(e.target.value))}
                className="bg-white border border-indigo-200 rounded-lg px-1.5 py-0.5 font-bold text-indigo-700"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <span>TE (75%)</span>
              <select
                aria-label="Số trẻ em"
                value={childCount}
                onChange={(e) => setChildCount(Number(e.target.value))}
                className="bg-white border border-indigo-200 rounded-lg px-1.5 py-0.5 font-bold text-indigo-700"
              >
                {[0, 1, 2, 3].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <span>EB (10%)</span>
              <select
                aria-label="Số em bé"
                value={infantCount}
                onChange={(e) => setInfantCount(Number(e.target.value))}
                className="bg-white border border-indigo-200 rounded-lg px-1.5 py-0.5 font-bold text-indigo-700"
              >
                {[0, 1, 2].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Search Fields Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 text-xs items-end">
          <div className="lg:col-span-4 grid grid-cols-[1fr_auto_1fr] gap-1.5 items-end">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Từ sân bay</label>
              <select
                value={originFilter}
                onChange={(e) => setOriginFilter(e.target.value)}
                className="input-glass py-1.5"
              >
                <option value="ALL">Tất cả điểm đi</option>
                {airportOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleSwapRoute}
              title="Đảo chiều tuyến bay"
              className="mb-0.5 w-8 h-8 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold flex items-center justify-center transition"
            >
              ⇄
            </button>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Đến sân bay</label>
              <select
                value={destFilter}
                onChange={(e) => setDestFilter(e.target.value)}
                className="input-glass py-1.5"
              >
                <option value="ALL">Tất cả điểm đến</option>
                {airportOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Ngày khởi hành</label>
            <input
              type="date"
              value={departureDate}
              min={todayIso}
              onChange={(e) => handleDepartureDateChange(e.target.value)}
              className="input-glass py-1.5"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] text-slate-600 mb-1 font-semibold">
              {isRoundTrip ? 'Ngày về (Khứ hồi)' : 'Khứ hồi (Tùy chọn)'}
            </label>
            {isRoundTrip ? (
              <input
                type="date"
                value={returnDate}
                min={departureDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="input-glass py-1.5"
              />
            ) : (
              <button
                type="button"
                onClick={() => setTripType('Khứ hồi')}
                className="w-full py-2 px-3 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 hover:bg-indigo-50 text-indigo-700 font-semibold transition text-left"
              >
                + Thêm ngày về
              </button>
            )}
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Khung giờ bay</label>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              className="input-glass py-1.5"
            >
              <option value="ALL">Tất cả khung giờ</option>
              <option value="MORNING">Buổi sáng (06:00–12:00)</option>
              <option value="AFTERNOON">Buổi chiều (12:00–18:00)</option>
              <option value="EVENING">Buổi tối (18:00–24:00)</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Sắp xếp theo</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="input-glass py-1.5"
            >
              <option value="EARLIEST">Cất cánh sớm nhất</option>
              <option value="SHORTEST">Thời gian bay ngắn nhất</option>
            </select>
          </div>
        </div>

        {/* 7-Day Date Fare Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 pt-1">
          {fareDates.map((d) => {
            const active = departureDate === d.iso;
            return (
              <button
                key={d.iso}
                type="button"
                onClick={() => handleDepartureDateChange(d.iso)}
                className={`px-2.5 py-2 rounded-xl border text-center transition ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-sm'
                    : 'bg-white/80 hover:bg-indigo-50 border-indigo-100 text-[#1e2438]'
                }`}
              >
                <div className={`text-[10.5px] font-semibold ${active ? 'text-indigo-100' : 'text-slate-500'}`}>
                  {d.label}
                </div>
                <div className={`text-xs font-extrabold mt-0.5 ${active ? 'text-white' : 'text-indigo-700'}`}>
                  {d.priceLabel}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Booking + Ticket List Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[370px_minmax(0,1fr)] gap-5 items-start">
        {/* Left: Flight Cards + Seat Map + Contact + Promo & Checkout */}
        <div className="min-w-0 glass-card rounded-2xl p-4 space-y-4">
          <form onSubmit={handleCreateBooking} className="space-y-4 text-xs">
            {/* Step 1: Traveloka Flight Selection Cards */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1e2438]">
                  Chọn chuyến bay {isRoundTrip ? 'Chiều đi' : ''}
                </h2>
                <span className="badge badge-indigo">{outboundCandidates.length} chuyến</span>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                {outboundCandidates.map((f) => {
                  const selected = String(f.flightId) === String(effectiveFlightId);
                  const totalCap = f.aircraft?.seatCapacity || 180;
                  const openSeats = Math.max(12, totalCap - (flightOccupiedCounts[f.flightId] || 0));
                  return (
                    <button
                      key={f.flightId}
                      type="button"
                      onClick={() => setBkFlightId(String(f.flightId))}
                      className={`w-full text-left p-3 rounded-2xl border transition space-y-2 ${
                        selected
                          ? 'bg-indigo-600 text-white border-indigo-700 shadow-md shadow-indigo-500/20'
                          : 'bg-white hover:bg-indigo-50/70 text-[#1e2438] border-indigo-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-extrabold text-sm">{f.flightNo}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              selected ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'
                            }`}
                          >
                            {f.aircraft?.model || 'Airbus / Boeing'}
                          </span>
                        </div>
                        <span className={`font-extrabold ${selected ? 'text-amber-300' : 'text-indigo-700'}`}>
                          {formatVnd(selectedPackage.price)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-sm">{f.depTime}</div>
                          <div className={`text-[10px] font-bold ${selected ? 'text-indigo-100' : 'text-slate-500'}`}>
                            {f.route?.originCode}
                          </div>
                        </div>

                        <div className="flex-1 flex flex-col items-center px-2">
                          <span className={`text-[10px] font-semibold ${selected ? 'text-indigo-100' : 'text-slate-400'}`}>
                            {formatDuration(f.route?.stdDurationMin)} · Bay thẳng
                          </span>
                          <div className={`w-full h-px my-1 ${selected ? 'bg-indigo-300/60' : 'bg-indigo-200'}`} />
                          <span className={`text-[9.5px] font-semibold ${selected ? 'text-indigo-100' : 'text-slate-500'}`}>
                            Cửa {f.gate} · Còn {openSeats} ghế
                          </span>
                        </div>

                        <div className="text-right">
                          <div className="font-extrabold text-sm">{f.arrTime}</div>
                          <div className={`text-[10px] font-bold ${selected ? 'text-indigo-100' : 'text-slate-500'}`}>
                            {f.route?.destCode}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {isRoundTrip && (
                <div className="pt-1 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                      Chuyến bay Chiều về ({returnDate})
                    </label>
                    <span className="text-[10px] font-semibold text-amber-700">
                      {returnCandidates.length} lựa chọn
                    </span>
                  </div>
                  <select
                    value={effectiveReturnFlightId}
                    onChange={(e) => setRetFlightId(e.target.value)}
                    className="input-glass py-1.5 border-amber-200 bg-amber-50/40 font-semibold"
                  >
                    {returnCandidates.map((f) => (
                      <option key={f.flightId} value={f.flightId}>
                        {f.flightNo} ({f.route?.originCode} → {f.route?.destCode} · {f.depTime}–{f.arrTime} · Cửa {f.gate})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Step 2: Seat Selection */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-b from-slate-50 to-indigo-50/60 border border-indigo-100 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#1e2438]">Chọn ghế trên khoang</span>
                {isRoundTrip ? (
                  <div className="inline-flex rounded-lg bg-white border border-indigo-100 p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => setActiveSeatLeg('OUTBOUND')}
                      className={`px-2 py-0.5 rounded-md ${
                        activeSeatLeg === 'OUTBOUND' ? 'bg-indigo-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      Chiều đi ({bkSeat})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSeatLeg('RETURN')}
                      className={`px-2 py-0.5 rounded-md ${
                        activeSeatLeg === 'RETURN' ? 'bg-amber-500 text-white' : 'text-slate-600'
                      }`}
                    >
                      Chiều về ({retSeat})
                    </button>
                  </div>
                ) : (
                  <span className="text-[10.5px] font-bold text-indigo-700">Ghế đã chọn: {bkSeat}</span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  <span>Khoang Thương gia · Hàng 1–2</span>
                  <span className="text-rose-500 font-semibold normal-case">Đỏ: Đã đặt</span>
                </div>
                {BUSINESS_ROWS.map((row) => (
                  <div key={row} className="grid grid-cols-[1fr_1fr_1fr_18px_1fr_1fr_1fr] gap-1 items-center">
                    {LEFT_COLS.map((col) => renderSeatButton(row, col, true))}
                    <div className="text-[9px] font-bold text-slate-400 text-center">{row}</div>
                    {RIGHT_COLS.map((col) => renderSeatButton(row, col, true))}
                  </div>
                ))}
              </div>

              <div className="pt-1 border-t border-indigo-100/80 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  Khoang Phổ thông · Hàng 12–15
                </div>
                {ECONOMY_ROWS.map((row) => (
                  <div key={row} className="grid grid-cols-[1fr_1fr_1fr_18px_1fr_1fr_1fr] gap-1 items-center">
                    {LEFT_COLS.map((col) => renderSeatButton(row, col, false))}
                    <div className="text-[9px] font-bold text-slate-400 text-center">{row}</div>
                    {RIGHT_COLS.map((col) => renderSeatButton(row, col, false))}
                  </div>
                ))}
              </div>
            </div>

            {/* Step 3: Passenger, Contact, Baggage & Promo Code */}
            <div className="space-y-2.5 pt-1 border-t border-indigo-50">
              <div className="text-[11px] font-bold text-[#1e2438] uppercase tracking-wider">
                Thông tin hành khách &amp; Tiện ích Traveloka
              </div>

              <div className="grid grid-cols-[88px_1fr] gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Danh xưng</label>
                  <select value={paxTitle} onChange={(e) => setPaxTitle(e.target.value)} className="input-glass py-1.5">
                    <option value="Ông">Ông</option>
                    <option value="Bà">Bà</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Họ tên hành khách</label>
                  <input
                    type="text"
                    value={bkName}
                    onChange={(e) => setBkName(e.target.value)}
                    required
                    placeholder="VD: Nguyễn Minh Khôi"
                    className="input-glass py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Số CCCD / Hộ chiếu</label>
                  <input
                    type="text"
                    value={bkIdCard}
                    onChange={(e) => setBkIdCard(e.target.value)}
                    required
                    placeholder="001204012345"
                    className="input-glass py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1 font-semibold">SĐT liên hệ</label>
                  <input
                    type="tel"
                    value={bkPhone}
                    onChange={(e) => setBkPhone(e.target.value)}
                    placeholder="0912345678"
                    className="input-glass py-1.5"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Email nhận vé điện tử</label>
                <input
                  type="email"
                  value={bkEmail}
                  onChange={(e) => setBkEmail(e.target.value)}
                  placeholder="hanhkhach@smartsky.vn"
                  className="input-glass py-1.5"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-600 mb-1 font-semibold">Hành lý ký gửi mua thêm</label>
                <select
                  value={extraBaggageKg}
                  onChange={(e) => setExtraBaggageKg(Number(e.target.value))}
                  className="input-glass py-1.5"
                >
                  {EXTRA_BAGGAGE_OPTIONS.map((opt) => (
                    <option key={opt.kg} value={opt.kg}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Promo Code Box */}
              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-amber-900">Mã ưu đãi Traveloka</label>
                  {pricing.promoNote && (
                    <span
                      className={`text-[10px] font-bold ${
                        pricing.discountTotal > 0 ? 'text-emerald-700' : 'text-rose-600'
                      }`}
                    >
                      {pricing.promoNote}
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Nhập mã: SMARTSKY10, BAYKHUHOI, PTITVIP..."
                  className="input-glass py-1.5 uppercase font-mono font-bold bg-white"
                />
                <div className="flex flex-wrap gap-1">
                  {PROMO_OFFERS.map((offer) => (
                    <button
                      key={offer.code}
                      type="button"
                      onClick={() => setPromoCode(offer.code)}
                      title={offer.label}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold border transition ${
                        promoCode.trim().toUpperCase() === offer.code
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                    >
                      {offer.code}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Price Breakdown & Submit */}
            <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>
                  {tripType} · {selectedPackage.id} ({adultCount} NL
                  {childCount > 0 ? ` + ${childCount} TE` : ''}
                  {infantCount > 0 ? ` + ${infantCount} EB` : ''})
                </span>
                <span>{formatVnd(pricing.grossTotal)}</span>
              </div>
              {pricing.discountTotal > 0 && (
                <div className="flex items-center justify-between text-[11px] text-emerald-300 font-semibold">
                  <span>Ưu đãi ({promoCode.trim().toUpperCase()})</span>
                  <span>-{formatVnd(pricing.discountTotal)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-1.5 border-t border-white/15">
                <span className="font-bold text-xs">Tổng thanh toán</span>
                <span className="text-base font-extrabold text-amber-300">{formatVnd(pricing.netTotal)}</span>
              </div>
              <button type="submit" className="w-full btn-primary py-2.5 text-xs">
                + Xác nhận Đặt chỗ &amp; Sinh thẻ QR
              </button>
            </div>
          </form>

          {perms.checkinQr ? (
            <div className="pt-4 border-t border-indigo-100/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#1e2438]">Quét &amp; Xác thực Check-in QR</h3>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  Cửa khởi hành
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={scanCode}
                  onChange={(e) => setScanCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleQuickCheckin()}
                  placeholder="Nhập mã PNR hoặc chuỗi QR..."
                  className="input-glass py-1.5 flex-1 min-w-0"
                />
                <button
                  onClick={handleQuickCheckin}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition flex-shrink-0 whitespace-nowrap shadow-sm"
                >
                  Check-in
                </button>
              </div>
              <button
                type="button"
                onClick={handleTestTamperedQr}
                className="w-full py-2 rounded-xl border border-rose-200 bg-rose-50/80 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold transition"
              >
                Kiểm thử phát hiện vé QR giả mạo (Chữ ký sai)
              </button>
            </div>
          ) : (
            <div className="pt-4 border-t border-indigo-100/80">
              <div className="p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-100 text-[11px] text-indigo-900 leading-relaxed">
                <strong>Hướng dẫn lên tàu bay:</strong> Dùng nút <strong>Quản lý</strong> để đổi ghế/đổi chuyến/mua thêm hành lý, hoặc nhấn <strong>Xem QR</strong> tại cửa khởi hành.
              </div>
            </div>
          )}
        </div>

        {/* Right: Featured Passenger E-Boarding Pass + My Booking Table */}
        <div className="min-w-0 space-y-5">
          {featuredTicket && (
            <div
              className="rounded-2xl p-5 text-white shadow-xl relative overflow-hidden"
              style={{
                background: 'linear-gradient(125deg, #4338ca 0%, #4f46e5 52%, #0284c7 100%)'
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-100">
                    Thẻ lên tàu bay điện tử · {featuredTicket.booking?.tripType || 'Một chiều'} ·{' '}
                    {featuredTicket.booking?.ticketType || featuredTicket.booking?.cabinClass}
                  </div>
                  <div className="text-xl font-extrabold mt-0.5 flex items-center gap-2">
                    <span>{featuredTicket.booking?.flight?.route?.originCode || 'HAN'}</span>
                    <span className="text-indigo-200 text-sm">✈</span>
                    <span>{featuredTicket.booking?.flight?.route?.destCode || 'SGN'}</span>
                    <span className="text-sm font-mono bg-white/20 px-2.5 py-0.5 rounded-lg">
                      {featuredTicket.booking?.flight?.flightNo}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setManageTicket(featuredTicket)}
                    className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-bold transition whitespace-nowrap"
                  >
                    Quản lý vé
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenQrModal(featuredTicket)}
                    className="px-4 py-2 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold shadow-md transition whitespace-nowrap"
                  >
                    Mở mã QR lên tàu
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 pt-3.5 border-t border-white/20 text-xs">
                <div>
                  <div className="text-[10px] uppercase text-indigo-200">Mã PNR</div>
                  <div className="font-mono font-bold text-sm">{featuredTicket.booking?.pnrCode}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-indigo-200">Ngày / Giờ bay</div>
                  <div className="font-semibold text-sm">
                    {featuredTicket.booking?.departureDate || 'Hôm nay'} · {featuredTicket.booking?.flight?.depTime || '--'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-indigo-200">Số ghế / Cửa</div>
                  <div className="font-mono font-bold text-sm">
                    {featuredTicket.booking?.seatNo} · {featuredTicket.booking?.flight?.gate || '--'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-indigo-200">Hành lý</div>
                  <div className="font-semibold text-sm">{featuredTicket.booking?.baggageKg ?? 7} kg</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-indigo-200">Trạng thái</div>
                  <div className="font-semibold text-sm">{featuredTicket.checkinStatus}</div>
                </div>
              </div>
            </div>
          )}

          <div className="glass-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#1e2438]">
                  {perms.onlyOwnTickets
                    ? `Đặt chỗ của tôi & Vé điện tử QR (${filteredTickets.length})`
                    : `Danh sách Đặt chỗ & Vé điện tử QR (${filteredTickets.length})`}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Hỗ trợ tự đổi ghế, đổi lịch/chuyến, mua thêm hành lý ký gửi và xuất thẻ QR
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-40">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm PNR, tên, ngày..."
                    className="input-glass py-1.5 text-xs"
                  />
                </div>
                <div className="w-36">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="input-glass py-1.5 text-xs"
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="WAITING">Chờ Check-in</option>
                    <option value="CHECKED_IN">Đã Check-in</option>
                    <option value="CANCELLED">Đã hủy</option>
                  </select>
                </div>
                {perms.toggleIdPrivacy && (
                  <button
                    type="button"
                    onClick={() => setShowFullIdCard(!showFullIdCard)}
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold transition whitespace-nowrap"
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
                    <th className="py-2.5 px-1.5 rounded-tl-lg whitespace-nowrap">Mã PNR</th>
                    <th className="py-2.5 px-1.5">Hành khách</th>
                    <th className="py-2.5 px-1.5 whitespace-nowrap">Chuyến &amp; Ngày</th>
                    <th className="py-2.5 px-1.5 whitespace-nowrap">Loại vé &amp; Giá</th>
                    <th className="py-2.5 px-1.5 rounded-tr-lg whitespace-nowrap text-right">Trạng thái</th>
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
                        <td className="py-2.5 px-1.5 whitespace-nowrap">
                          <div className="font-mono font-bold text-indigo-700">{bk.pnrCode}</div>
                          <div className="text-[10px] font-semibold text-slate-400">
                            {bk.tripType || 'Một chiều'}
                            {bk.pairedPnr ? ` · ${bk.pairedPnr}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 max-w-[115px]">
                          <div className="font-semibold text-[#1e2438] truncate">
                            {bk.passengerTitle ? `${bk.passengerTitle} ` : ''}
                            {pax.fullName}
                          </div>
                          <div className="text-slate-400 text-[10px] truncate">
                            {maskIdCard(pax.idCard, showFullIdCard)}
                            {((bk.adultCount ?? 1) > 1 || (bk.childCount ?? 0) > 0 || (bk.infantCount ?? 0) > 0)
                              ? ` · ${(bk.adultCount ?? 1) + (bk.childCount ?? 0) + (bk.infantCount ?? 0)} khách`
                              : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 whitespace-nowrap">
                          <div className="font-semibold text-[#1e2438]">
                            {fl.flightNo} · {bk.seatNo}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {fl.route ? `${fl.route.originCode}→${fl.route.destCode}` : '--'} ·{' '}
                            {bk.departureDate || fl.depTime}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5">
                          <div className="font-bold text-slate-800 whitespace-nowrap">{formatVnd(bk.fareVnd)}</div>
                          <div className="text-[10px] text-slate-500 leading-tight">
                            <span
                              className={
                                bk.cabinClass === 'Thương gia'
                                  ? 'text-amber-700 font-semibold'
                                  : 'text-indigo-700 font-semibold'
                              }
                            >
                              {bk.ticketType || bk.cabinClass}
                            </span>{' '}
                            · {bk.baggageKg ?? 7}kg
                            {bk.promoCode ? ` · ${bk.promoCode}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-1.5 whitespace-nowrap text-right">
                          <div className="flex flex-col items-end gap-1">
                            <span className={`badge ${clsBadge}`}>{t.checkinStatus}</span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => onOpenQrModal(t)}
                                className="btn-primary px-2 py-0.5 text-[10.5px] whitespace-nowrap"
                              >
                                Xem QR
                              </button>
                              {!isCanceled && (
                                <>
                                  <button
                                    onClick={() => setManageTicket(t)}
                                    className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 font-semibold text-[10.5px] transition whitespace-nowrap"
                                  >
                                    Quản lý
                                  </button>
                                  <button
                                    onClick={() => handleCancelBooking(bk.pnrCode)}
                                    className="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 font-semibold text-[10.5px] transition whitespace-nowrap"
                                  >
                                    Hủy
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTickets.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-400">
                        {perms.onlyOwnTickets
                          ? 'Bạn chưa có vé điện tử phù hợp. Hãy chọn hành trình, ngày bay & ghế ở bên trái để đặt vé!'
                          : 'Không tìm thấy vé điện tử phù hợp.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <ManageBookingModal
        ticket={manageTicket}
        flights={flights}
        tickets={tickets}
        onClose={() => setManageTicket(null)}
        onRefresh={onRefresh}
        notify={notify}
        onAddLog={onAddLog}
        onOpenQr={onOpenQrModal}
      />
    </section>
  );
}
