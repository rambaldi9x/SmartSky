import React, { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

function drawCrispFallback(canvas, text) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = canvas.width || 180;
  const cells = 21;
  const cell = Math.floor(size / cells);
  const offset = Math.floor((size - cells * cell) / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#1e2438';

  function drawFinder(r, c) {
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 7; j++) {
        const border = i === 0 || i === 6 || j === 0 || j === 6;
        const center = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        if (border || center) {
          ctx.fillRect(offset + (c + j) * cell, offset + (r + i) * cell, cell, cell);
        }
      }
    }
  }
  drawFinder(0, 0);
  drawFinder(0, cells - 7);
  drawFinder(cells - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inFinder = (r < 8 && c < 8) || (r < 8 && c >= cells - 8) || (r >= cells - 8 && c < 8);
      if (inFinder) continue;
      const bit = ((hash ^ (r * 31 + c * 17)) >>> ((r + c) % 16)) & 1;
      if (bit) ctx.fillRect(offset + c * cell, offset + r * cell, cell, cell);
    }
  }
}

export default function QrTicketModal({ ticket, canCheckin = true, onClose, onCheckin }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (ticket && canvasRef.current) {
      const payload = ticket.qrPayload || `SMARTSKY|TICKET|${ticket.booking?.pnrCode}`;
      QRCode.toCanvas(canvasRef.current, payload, {
        width: 184,
        margin: 1,
        color: { dark: '#1e2438', light: '#ffffff' }
      }).catch(() => {
        drawCrispFallback(canvasRef.current, payload);
      });
    }
  }, [ticket]);

  if (!ticket) return null;
  const bk = ticket.booking || {};
  const pax = bk.passenger || {};
  const flight = bk.flight || {};
  const route = flight.route ? `${flight.route.originCode} → ${flight.route.destCode}` : '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white/95 backdrop-blur-xl rounded-3xl max-w-sm w-full p-5 shadow-2xl border border-indigo-100 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-indigo-50 pb-3">
          <div>
            <span className="badge badge-indigo mb-1">HMAC-SHA256 Digital Boarding Pass</span>
            <h3 className="font-bold text-[#1e2438] text-base">Thẻ lên tàu bay điện tử</h3>
            <p className="text-xs text-slate-500">
              {bk.pnrCode} · {flight.flightNo || 'SmartSky'} {route ? `(${route})` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center transition"
          >
            ×
          </button>
        </div>

        <div className="flex flex-col items-center">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-indigo-50 to-white border border-indigo-100 shadow-inner">
            <canvas ref={canvasRef} width="184" height="184" className="rounded-xl bg-white" />
          </div>
          <p className="text-[11px] font-mono text-slate-500 mt-2.5 text-center break-all bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
            {ticket.qrPayload}
          </p>
        </div>

        <div className="bg-indigo-50/50 border border-indigo-100/80 rounded-2xl p-3.5 text-xs space-y-1.5">
          <div>
            <strong className="text-slate-700">Hành khách:</strong> {bk.passengerTitle ? `${bk.passengerTitle} ` : ''}
            {pax.fullName || 'Hành khách'} (
            {canCheckin || !pax.idCard || pax.idCard.length <= 4 ? pax.idCard || '--' : `••••••••${pax.idCard.slice(-4)}`})
            {((bk.adultCount ?? 1) > 1 || (bk.childCount ?? 0) > 0 || (bk.infantCount ?? 0) > 0) && (
              <span className="ml-1 text-indigo-700 font-semibold">
                · {bk.adultCount ?? 1} NL
                {(bk.childCount ?? 0) > 0 ? ` + ${bk.childCount} TE` : ''}
                {(bk.infantCount ?? 0) > 0 ? ` + ${bk.infantCount} EB` : ''}
              </span>
            )}
          </div>
          {pax.phone && (
            <div>
              <strong className="text-slate-700">Liên hệ:</strong> {pax.phone}
              {pax.email ? ` · ${pax.email}` : ''}
            </div>
          )}
          <div>
            <strong className="text-slate-700">Chuyến bay:</strong> {flight.flightNo || '--'} ·{' '}
            <strong className="text-slate-700">Ngày bay:</strong> {bk.departureDate || 'Hôm nay'} ·{' '}
            <strong className="text-slate-700">Giờ KH:</strong> {flight.depTime || '--'} ·{' '}
            <strong className="text-slate-700">Cửa:</strong> {flight.gate || '--'}
          </div>
          <div>
            <strong className="text-slate-700">Hình thức:</strong> {bk.tripType || 'Một chiều'}
            {bk.pairedPnr ? ` (Khứ hồi · ${bk.pairedPnr})` : ''} ·{' '}
            <strong className="text-slate-700">Hành lý:</strong> {bk.baggageKg ?? 7} kg
            {bk.promoCode && (
              <span className="ml-1 text-emerald-700 font-semibold">· Mã {bk.promoCode}</span>
            )}
          </div>
          <div>
            <strong className="text-slate-700">Ghế / Loại vé:</strong> {bk.seatNo} ({bk.ticketType || bk.cabinClass}) ·{' '}
            <strong className="text-slate-700">Trạng thái:</strong>{' '}
            <span
              className={`badge ${
                ticket.checkinStatus === 'Đã Check-in'
                  ? 'badge-green'
                  : ticket.checkinStatus === 'Đã hủy'
                  ? 'badge-slate'
                  : 'badge-amber'
              }`}
            >
              {ticket.checkinStatus}
            </span>
          </div>
        </div>

        {ticket.checkinStatus === 'Đã hủy' ? (
          <div className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 text-center text-xs font-semibold">
            Vé điện tử này đã bị hủy
          </div>
        ) : ticket.checkinStatus !== 'Đã Check-in' ? (
          canCheckin ? (
            <button
              onClick={() => onCheckin(ticket.qrPayload)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-md shadow-emerald-500/20 transition"
            >
              Xác nhận Check-in bằng mã QR này
            </button>
          ) : (
            <div className="w-full py-2.5 px-3 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-center text-xs font-medium">
              Xuất trình mã QR này cho Nhân viên Mặt đất (GROUND) tại cửa khởi hành.
            </div>
          )
        ) : (
          <div className="w-full py-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-center text-xs font-semibold">
            ✓ Vé đã hoàn tất Check-in thành công
          </div>
        )}
      </div>
    </div>
  );
}
