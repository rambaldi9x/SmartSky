import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/client.js';
import { PlaneIcon, SearchIcon, TicketIcon } from './Icons.jsx';

export default function GlobalSearchModal({ isOpen, onClose, onNavigate, allowedTabs = [] }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState({ flights: [], tickets: [], aircrafts: [] });
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setResults({ flights: [], tickets: [], aircrafts: [] });
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const t = setTimeout(async () => {
      if (!query.trim()) {
        setResults({ flights: [], tickets: [], aircrafts: [] });
        return;
      }
      setLoading(true);
      try {
        const res = await apiFetch(`/search?q=${encodeURIComponent(query.trim())}`);
        setResults(res);
      } catch {
        setResults({ flights: [], tickets: [], aircrafts: [] });
      } finally {
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [query, isOpen]);

  if (!isOpen) return null;

  const hasAny =
    (results.flights?.length || 0) +
      (results.tickets?.length || 0) +
      (results.aircrafts?.length || 0) >
    0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-indigo-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-indigo-50">
          <SearchIcon className="w-4 h-4 text-indigo-500 flex-shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm nhanh chuyến bay (SS801), mã đặt chỗ (PNR801), hành khách, tàu bay (VN-A881)..."
            className="flex-1 bg-transparent text-sm text-slate-800 focus:outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-0.5 rounded-md bg-slate-100 text-[11px] font-semibold text-slate-500 hover:text-slate-700"
          >
            ESC
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-3 text-xs">
          {!query.trim() ? (
            <div className="py-6 text-center text-slate-400">
              Nhập từ khóa để tìm kiếm xuyên suốt 15 bảng PostgreSQL (`SS801`, `HAN`, `PNR801`, `VN-A885`...)
            </div>
          ) : loading ? (
            <div className="py-6 text-center text-indigo-500 font-medium">Đang truy vấn hệ thống...</div>
          ) : !hasAny ? (
            <div className="py-6 text-center text-slate-400">Không tìm thấy kết quả phù hợp với &ldquo;{query}&rdquo;.</div>
          ) : (
            <>
              {results.flights?.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                    Chuyến bay ({results.flights.length})
                  </div>
                  <div className="space-y-1">
                    {results.flights.map((f) => (
                      <button
                        key={f.flightId}
                        onClick={() => {
                          if (allowedTabs.includes('operations')) onNavigate('operations');
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-indigo-50/70 transition text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                            <PlaneIcon className="w-3.5 h-3.5" />
                          </span>
                          <div>
                            <div className="font-bold text-slate-800">
                              {f.flightNo} · {f.route}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Khởi hành {f.depTime} · Cửa {f.gate}
                            </div>
                          </div>
                        </div>
                        <span className="badge badge-blue">{f.status}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.tickets?.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                    Đặt chỗ & Vé QR ({results.tickets.length})
                  </div>
                  <div className="space-y-1">
                    {results.tickets.map((t) => (
                      <button
                        key={t.pnrCode}
                        onClick={() => {
                          if (allowedTabs.includes('passengers')) onNavigate('passengers');
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-indigo-50/70 transition text-left"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="p-1.5 rounded-lg bg-violet-100 text-violet-700">
                            <TicketIcon className="w-3.5 h-3.5" />
                          </span>
                          <div>
                            <div className="font-bold text-slate-800">
                              {t.pnrCode} · {t.passenger}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Chuyến {t.flightNo} · Ghế {t.seatNo}
                            </div>
                          </div>
                        </div>
                        <span className="badge badge-indigo">{t.checkinStatus}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.aircrafts?.length > 0 && (
                <div>
                  <div className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                    Đội tàu bay ({results.aircrafts.length})
                  </div>
                  <div className="space-y-1">
                    {results.aircrafts.map((a) => (
                      <button
                        key={a.aircraftId}
                        onClick={() => {
                          if (allowedTabs.includes('fleet')) onNavigate('fleet');
                          onClose();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-indigo-50/70 transition text-left"
                      >
                        <div>
                          <div className="font-bold text-slate-800 font-mono">{a.aircraftId}</div>
                          <div className="text-[11px] text-slate-500">{a.model}</div>
                        </div>
                        <span className={`badge ${a.status === 'Sẵn sàng' ? 'badge-green' : 'badge-red'}`}>
                          {a.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
