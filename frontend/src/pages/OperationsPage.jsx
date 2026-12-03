import React, { useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';

function addMinutesToTime(hhmm, mins) {
  const parts = (hhmm || '08:00').split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return '10:00';
  const total = (parts[0] * 60 + parts[1] + (mins || 120)) % (24 * 60);
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export default function OperationsPage({
  airports = [],
  routes = [],
  aircrafts = [],
  flights = [],
  perms = { viewAirportsRoutes: true, manageAirportsRoutes: true, createFlight: true, cycleFlightStatus: true },
  onRefresh,
  notify,
  onAddLog
}) {
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [flightSearch, setFlightSearch] = useState('');
  const [newFlightNo, setNewFlightNo] = useState('');
  const [newRouteId, setNewRouteId] = useState('');
  const [newAircraftId, setNewAircraftId] = useState('');
  const [newTime, setNewTime] = useState('14:30');
  const [newGate, setNewGate] = useState('G08');

  const [airportSearch, setAirportSearch] = useState('');
  const [showAddAirport, setShowAddAirport] = useState(false);
  const [apCode, setApCode] = useState('');
  const [apName, setApName] = useState('');
  const [apCity, setApCity] = useState('');
  const [apGates, setApGates] = useState(12);
  const [editingAirport, setEditingAirport] = useState(null);

  const [showAddRoute, setShowAddRoute] = useState(false);
  const [rtOrig, setRtOrig] = useState('');
  const [rtDest, setRtDest] = useState('');
  const [rtKm, setRtKm] = useState(850);
  const [rtMins, setRtMins] = useState(95);

  const effectiveRouteId = newRouteId || (routes[0]?.routeId ? String(routes[0].routeId) : '');
  const effectiveAircraftId = newAircraftId || aircrafts[0]?.aircraftId || '';

  const selectedRouteObj = useMemo(
    () => routes.find((r) => String(r.routeId) === String(effectiveRouteId)) || routes[0],
    [routes, effectiveRouteId]
  );

  const estimatedArrTime = useMemo(
    () => addMinutesToTime(newTime, selectedRouteObj?.stdDurationMin || 120),
    [newTime, selectedRouteObj]
  );

  const effectiveRtOrig = rtOrig || airports[0]?.airportCode || 'HAN';
  const effectiveRtDest = rtDest || airports[1]?.airportCode || airports[0]?.airportCode || 'SGN';

  const badgeMap = {
    'Đúng giờ': 'badge-green',
    'Đang lên tàu': 'badge-blue',
    'Trễ chuyến': 'badge-red',
    'Đã hạ cánh': 'badge-slate'
  };

  const filteredFlights = flights.filter((f) => {
    const matchStatus = filterStatus === 'ALL' || f.status === filterStatus;
    const q = flightSearch.trim().toLowerCase();
    const routeTxt = f.route ? `${f.route.originCode} ${f.route.destCode}` : '';
    const matchQuery =
      !q ||
      f.flightNo?.toLowerCase().includes(q) ||
      routeTxt.toLowerCase().includes(q) ||
      f.aircraft?.aircraftId?.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const filteredAirports = airports.filter((a) => {
    const q = airportSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      a.airportCode?.toLowerCase().includes(q) ||
      a.name?.toLowerCase().includes(q) ||
      a.city?.toLowerCase().includes(q)
    );
  });

  async function handleSetFlightStatus(f, nextStatus) {
    try {
      const updated = await apiFetch(`/flights/${f.flightId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus })
      });
      onAddLog?.(`Cập nhật chuyến ${updated.flightNo} sang trạng thái: ${updated.status}.`);
      notify(`Đã chuyển trạng thái chuyến ${updated.flightNo} → ${updated.status}`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi cập nhật trạng thái chuyến bay', true);
    }
  }

  async function handleCreateFlight(e) {
    e.preventDefault();
    const flightNo = newFlightNo.trim().toUpperCase();
    if (!flightNo) return;

    const ac = aircrafts.find((a) => a.aircraftId === effectiveAircraftId);
    if (ac && ac.status === 'Đang bảo dưỡng') {
      notify(`Từ chối gán lịch (BR-04): Tàu bay ${effectiveAircraftId} hiện đang bảo dưỡng!`, true);
      return;
    }

    try {
      const created = await apiFetch('/flights', {
        method: 'POST',
        body: JSON.stringify({
          flightNo,
          routeId: Number(effectiveRouteId),
          aircraftId: effectiveAircraftId,
          depTime: newTime,
          arrTime: estimatedArrTime,
          gate: newGate.trim().toUpperCase()
        })
      });
      onAddLog?.(
        `Tạo mới chuyến bay ${created.flightNo} (${created.route?.originCode} → ${created.route?.destCode}) tàu ${created.aircraft?.aircraftId}.`
      );
      notify(`Đã tạo chuyến bay ${created.flightNo} thành công!`);
      setNewFlightNo('');
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi tạo chuyến bay mới', true);
    }
  }

  async function handleAddAirport(e) {
    e.preventDefault();
    const code = apCode.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      notify('Mã sân bay chuẩn IATA phải gồm đúng 3 chữ cái in hoa (VD: HPH)!', true);
      return;
    }
    try {
      await apiFetch('/airports', {
        method: 'POST',
        body: JSON.stringify({
          airportCode: code,
          name: apName.trim(),
          city: apCity.trim(),
          gatesCount: Number(apGates)
        })
      });
      onAddLog?.(`Thêm sân bay IATA mới: ${code} – ${apName.trim()}.`);
      notify(`Đã lưu sân bay ${code} chuẩn IATA thành công!`);
      setApCode('');
      setApName('');
      setApCity('');
      setShowAddAirport(false);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi thêm sân bay IATA', true);
    }
  }

  async function handleToggleAirportStatus(a) {
    try {
      const updated = await apiFetch(`/airports/${a.airportCode}/toggle-status`, { method: 'PATCH' });
      onAddLog?.(`Sân bay ${updated.airportCode} chuyển sang trạng thái: ${updated.status}.`);
      notify(`Sân bay ${updated.airportCode} hiện ở trạng thái: ${updated.status}`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi đổi trạng thái sân bay', true);
    }
  }

  async function handleSaveEditAirport(e) {
    e.preventDefault();
    if (!editingAirport) return;
    try {
      const updated = await apiFetch(`/airports/${editingAirport.airportCode}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editingAirport.name.trim(),
          city: editingAirport.city.trim(),
          gatesCount: Number(editingAirport.gatesCount),
          status: editingAirport.status
        })
      });
      onAddLog?.(`Cập nhật sân bay ${updated.airportCode}: ${updated.name} (${updated.gatesCount} cửa).`);
      notify(`Đã cập nhật thông tin sân bay ${updated.airportCode}!`);
      setEditingAirport(null);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi cập nhật sân bay', true);
    }
  }

  async function handleAddRoute(e) {
    e.preventDefault();
    if (effectiveRtOrig === effectiveRtDest) {
      notify(`Điểm đi và điểm đến không được trùng nhau (${effectiveRtOrig} → ${effectiveRtDest})!`, true);
      return;
    }
    try {
      await apiFetch('/routes', {
        method: 'POST',
        body: JSON.stringify({
          originCode: effectiveRtOrig,
          destCode: effectiveRtDest,
          distanceKm: Number(rtKm),
          stdDurationMin: Number(rtMins)
        })
      });
      onAddLog?.(`Mở đường bay mới: ${effectiveRtOrig} → ${effectiveRtDest} (${rtKm} km).`);
      notify(`Đã tạo đường bay ${effectiveRtOrig} → ${effectiveRtDest} thành công!`);
      setShowAddRoute(false);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi tạo đường bay mới', true);
    }
  }

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div
          className={`glass-card rounded-2xl p-5 ${
            perms.createFlight ? 'lg:col-span-2' : 'lg:col-span-3'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[#1e2438]">Lịch bay khai thác (UC-03)</h2>
              {!perms.createFlight && (
                <span className="badge badge-slate">
                  {perms.cycleFlightStatus ? 'Quyền Mặt đất: Cập nhật trạng thái' : 'Chế độ chỉ xem lịch bay'}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={flightSearch}
                onChange={(e) => setFlightSearch(e.target.value)}
                placeholder="Tìm số hiệu, tuyến, tàu..."
                className="input-glass w-44 py-1.5 text-xs"
              />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="input-glass w-36 py-1.5 text-xs"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="Đúng giờ">Đúng giờ</option>
                <option value="Đang lên tàu">Đang lên tàu</option>
                <option value="Trễ chuyến">Trễ chuyến</option>
                <option value="Đã hạ cánh">Đã hạ cánh</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                <tr>
                  <th className="py-2.5 px-3 rounded-tl-lg">Số hiệu</th>
                  <th className="py-2.5 px-3">Đường bay</th>
                  <th className="py-2.5 px-3">Tàu bay</th>
                  <th className="py-2.5 px-3">Giờ KH – Đến</th>
                  <th className="py-2.5 px-3">Cửa</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  {perms.cycleFlightStatus && <th className="py-2.5 px-3 rounded-tr-lg">Điều chỉnh nhanh</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-50">
                {filteredFlights.map((f) => {
                  const routeText = f.route ? `${f.route.originCode} → ${f.route.destCode}` : '--';
                  const acText = f.aircraft?.aircraftId || '--';
                  return (
                    <tr key={f.flightId} className="hover:bg-indigo-50/40 transition">
                      <td className="py-2.5 px-3 font-bold text-[#1e2438]">{f.flightNo}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-700">{routeText}</td>
                      <td className="py-2.5 px-3 font-mono text-indigo-700">{acText}</td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-600">
                        {f.depTime} – {f.arrTime}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{f.gate}</td>
                      <td className="py-2.5 px-3">
                        <span className={`badge ${badgeMap[f.status] || 'badge-slate'}`}>{f.status}</span>
                      </td>
                      {perms.cycleFlightStatus && (
                        <td className="py-2.5 px-3">
                          <select
                            aria-label={`Trạng thái ${f.flightNo}`}
                            value={f.status}
                            onChange={(e) => handleSetFlightStatus(f, e.target.value)}
                            className="bg-white/90 border border-indigo-100 rounded-lg px-2 py-1 text-[11px] font-semibold text-indigo-700 focus:outline-none"
                          >
                            <option value="Đúng giờ">Đúng giờ</option>
                            <option value="Đang lên tàu">Đang lên tàu</option>
                            <option value="Trễ chuyến">Trễ chuyến</option>
                            <option value="Đã hạ cánh">Đã hạ cánh</option>
                          </select>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filteredFlights.length === 0 && (
                  <tr>
                    <td colSpan={perms.cycleFlightStatus ? 7 : 6} className="py-6 text-center text-slate-400">
                      Không có chuyến bay nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {perms.createFlight && (
          <div className="glass-card rounded-2xl p-5">
            <h2 className="text-sm font-bold text-[#1e2438] mb-1">Tạo chuyến bay mới (UC-03)</h2>
            <p className="text-[11px] text-slate-500 mb-3">
              Khóa chéo BR-04: tự động chặn tàu bay đang bảo dưỡng hoặc sân bay tạm ngưng.
            </p>
            <form onSubmit={handleCreateFlight} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Số hiệu chuyến bay</label>
                <input
                  type="text"
                  value={newFlightNo}
                  onChange={(e) => setNewFlightNo(e.target.value)}
                  required
                  placeholder="VD: SS809"
                  className="input-glass uppercase font-semibold"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Đường bay</label>
                <select
                  value={effectiveRouteId}
                  onChange={(e) => setNewRouteId(e.target.value)}
                  className="input-glass"
                >
                  {routes.map((r) => (
                    <option key={r.routeId} value={r.routeId}>
                      {r.originCode} → {r.destCode} ({r.distanceKm} km · {r.stdDurationMin}p)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Tàu bay phân công</label>
                <select
                  value={effectiveAircraftId}
                  onChange={(e) => setNewAircraftId(e.target.value)}
                  className="input-glass"
                >
                  {aircrafts.map((a) => (
                    <option key={a.aircraftId} value={a.aircraftId}>
                      {a.aircraftId} – {a.model} ({a.status})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">
                    Giờ KH (Đến ~{estimatedArrTime})
                  </label>
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    required
                    className="input-glass"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">Cửa khởi hành</label>
                  <input
                    type="text"
                    value={newGate}
                    onChange={(e) => setNewGate(e.target.value)}
                    required
                    className="input-glass uppercase"
                  />
                </div>
              </div>
              <button type="submit" className="w-full btn-primary py-2.5 text-xs">
                + Lưu lịch bay mới
              </button>
            </form>
          </div>
        )}
      </div>

      {perms.viewAirportsRoutes !== false && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Airports */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#1e2438]">Danh mục Sân bay (Chuẩn IATA · UC-02)</h2>
                <p className="text-[11px] text-slate-500">{airports.length} cảng hàng không</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={airportSearch}
                  onChange={(e) => setAirportSearch(e.target.value)}
                  placeholder="Lọc IATA / TP..."
                  className="input-glass w-32 py-1.5 text-xs"
                />
                {perms.manageAirportsRoutes && (
                  <button
                    onClick={() => setShowAddAirport(!showAddAirport)}
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    {showAddAirport ? 'Đóng' : '+ Thêm IATA'}
                  </button>
                )}
              </div>
            </div>

            {perms.manageAirportsRoutes && showAddAirport && (
              <form onSubmit={handleAddAirport} className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <input
                  type="text"
                  maxLength={3}
                  value={apCode}
                  onChange={(e) => setApCode(e.target.value)}
                  placeholder="IATA (HPH)"
                  required
                  className="input-glass uppercase font-bold py-1.5"
                />
                <input
                  type="text"
                  value={apName}
                  onChange={(e) => setApName(e.target.value)}
                  placeholder="Tên sân bay"
                  required
                  className="input-glass py-1.5"
                />
                <input
                  type="text"
                  value={apCity}
                  onChange={(e) => setApCity(e.target.value)}
                  placeholder="Thành phố"
                  required
                  className="input-glass py-1.5"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={apGates}
                    onChange={(e) => setApGates(e.target.value)}
                    className="input-glass w-14 py-1.5"
                  />
                  <button
                    type="submit"
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl px-2 py-1.5"
                  >
                    Lưu
                  </button>
                </div>
              </form>
            )}

            {perms.manageAirportsRoutes && editingAirport && (
              <form onSubmit={handleSaveEditAirport} className="p-3 rounded-xl bg-indigo-50/90 border border-indigo-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="font-bold text-indigo-900 flex items-center px-1">
                  Sửa {editingAirport.airportCode}
                </div>
                <input
                  type="text"
                  value={editingAirport.name}
                  onChange={(e) => setEditingAirport({ ...editingAirport, name: e.target.value })}
                  required
                  className="input-glass py-1.5"
                />
                <input
                  type="text"
                  value={editingAirport.city}
                  onChange={(e) => setEditingAirport({ ...editingAirport, city: e.target.value })}
                  required
                  className="input-glass py-1.5"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={editingAirport.gatesCount}
                    onChange={(e) => setEditingAirport({ ...editingAirport, gatesCount: e.target.value })}
                    className="input-glass w-14 py-1.5"
                  />
                  <button type="submit" className="btn-primary px-2.5 py-1.5">
                    Lưu
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingAirport(null)}
                    className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl px-2 py-1.5"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {filteredAirports.map((a) => {
                const isPaused = a.status === 'Tạm ngưng';
                return (
                  <div
                    key={a.airportCode}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition ${
                      isPaused ? 'border-amber-200 bg-amber-50/70' : 'border-indigo-100/80 bg-white/75'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">
                        <span className="font-bold text-indigo-700">{a.airportCode}</span> ·{' '}
                        <span className="font-semibold text-slate-800">{a.name}</span>
                      </div>
                      <div className="text-slate-500 text-[11px]">
                        {a.city} · {a.gatesCount} cửa
                      </div>
                    </div>
                    {perms.manageAirportsRoutes ? (
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingAirport({ ...a })}
                          className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 text-[11px] font-semibold"
                        >
                          Sửa
                        </button>
                        <button
                          onClick={() => handleToggleAirportStatus(a)}
                          className={`badge cursor-pointer ${
                            isPaused ? 'badge-amber' : 'badge-green'
                          }`}
                        >
                          {a.status}
                        </button>
                      </div>
                    ) : (
                      <span className={`badge ${isPaused ? 'badge-amber' : 'badge-green'}`}>
                        {a.status}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Routes */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#1e2438]">Mạng lưới Đường bay (UC-02)</h2>
                <p className="text-[11px] text-slate-500">{routes.length} chặng bay hiện hành</p>
              </div>
              {perms.manageAirportsRoutes && (
                <button
                  onClick={() => setShowAddRoute(!showAddRoute)}
                  className="btn-primary px-3 py-1.5 text-xs"
                >
                  {showAddRoute ? 'Đóng' : '+ Thêm đường bay'}
                </button>
              )}
            </div>

            {perms.manageAirportsRoutes && showAddRoute && (
              <form onSubmit={handleAddRoute} className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <select
                  value={effectiveRtOrig}
                  onChange={(e) => setRtOrig(e.target.value)}
                  className="input-glass font-semibold py-1.5"
                >
                  {airports.map((a) => (
                    <option key={a.airportCode} value={a.airportCode}>
                      Đi: {a.airportCode}
                    </option>
                  ))}
                </select>
                <select
                  value={effectiveRtDest}
                  onChange={(e) => setRtDest(e.target.value)}
                  className="input-glass font-semibold py-1.5"
                >
                  {airports.map((a) => (
                    <option key={a.airportCode} value={a.airportCode}>
                      Đến: {a.airportCode}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={50}
                  value={rtKm}
                  onChange={(e) => setRtKm(e.target.value)}
                  placeholder="Km"
                  required
                  className="input-glass py-1.5"
                />
                <input
                  type="number"
                  min={20}
                  value={rtMins}
                  onChange={(e) => setRtMins(e.target.value)}
                  placeholder="Phút"
                  required
                  className="input-glass py-1.5"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl px-2 py-1.5"
                >
                  Lưu
                </button>
              </form>
            )}

            <div className="space-y-2 text-xs max-h-64 overflow-y-auto pr-1">
              {routes.map((r) => (
                <div
                  key={r.routeId}
                  className="p-3 rounded-xl border border-indigo-100/80 bg-white/75 flex items-center justify-between hover:bg-indigo-50/40 transition"
                >
                  <span className="font-bold text-[#1e2438]">
                    R0{r.routeId}: {r.originCode} → {r.destCode}
                  </span>
                  <span className="text-slate-500 font-medium">
                    {r.distanceKm} km · ~{r.stdDurationMin} phút
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
