import React, { useMemo, useState } from 'react';
import { apiFetch } from '../api/client.js';
import GlassSelect from '../components/GlassSelect.jsx';
import { ClockIcon, FleetIcon, PlaneIcon, WrenchAiIcon } from '../components/Icons.jsx';

export default function FleetCrewPage({
  aircrafts = [],
  crew = [],
  flights = [],
  assignments = [],
  perms = { viewCrewSection: true, assignCrew: true, manageAircraft: true },
  onRefresh,
  notify,
  onAddLog
}) {
  const [selectedFlightByCrew, setSelectedFlightByCrew] = useState({});
  const [showAddAc, setShowAddAc] = useState(false);
  const [acId, setAcId] = useState('');
  const [acModel, setAcModel] = useState('Airbus A321neo');
  const [acSeats, setAcSeats] = useState(203);
  const [acLimit, setAcLimit] = useState(1500);
  const [showAddCrew, setShowAddCrew] = useState(false);
  const [crewForm, setCrewForm] = useState({ fullName: '', role: 'Cơ phó', licenseNo: '', status: 'Đang trực' });

  async function handleCreateCrewMember(e) {
    e.preventDefault();
    try {
      const created = await apiFetch('/crew', {
        method: 'POST',
        body: JSON.stringify(crewForm)
      });
      onAddLog?.(`Bổ sung nhân sự tổ bay mới: ${created.fullName} (${created.role}).`);
      notify(`Đã thêm nhân sự tổ bay ${created.fullName} (${created.licenseNo})!`);
      setCrewForm({ fullName: '', role: 'Cơ phó', licenseNo: '', status: 'Đang trực' });
      setShowAddCrew(false);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi thêm nhân sự tổ bay', true);
    }
  }

  const stats = useMemo(() => {
    const ready = aircrafts.filter((a) => a.status === 'Sẵn sàng').length;
    const highHours = aircrafts.filter((a) => (a.flightHours ?? 0) >= 0.9 * (a.hourLimit || 1500)).length;
    const onDuty = crew.filter((c) => c.status !== 'Đang nghỉ').length;
    const nearLimit = crew.filter((c) => c.status === 'Sắp chạm trần').length;
    return { ready, highHours, onDuty, nearLimit };
  }, [aircrafts, crew]);

  async function handleAssignCrew(member) {
    if (flights.length === 0) {
      notify('Chưa có danh sách chuyến bay để phân công.', true);
      return;
    }

    const chosenFlightId = selectedFlightByCrew[member.crewId] || flights[0]?.flightId;
    const targetFlight = flights.find((f) => String(f.flightId) === String(chosenFlightId)) || flights[0];

    try {
      const saved = await apiFetch('/crew/assign', {
        method: 'POST',
        body: JSON.stringify({
          flightId: targetFlight.flightId,
          crewId: member.crewId
        })
      });
      onAddLog?.(
        `Phân công ${member.fullName} (${member.role}) trực chuyến ${targetFlight.flightNo} (+${saved.dutyHours}h).`
      );
      notify(`Đã phân công ${member.fullName} vào chuyến ${targetFlight.flightNo}.`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi phân công tổ bay', true);
    }
  }

  async function handleAddAircraftHours(aircraftId, hoursToAdd = 4) {
    try {
      const updated = await apiFetch(`/aircrafts/${aircraftId}/add-hours`, {
        method: 'PATCH',
        body: JSON.stringify({ addHours: hoursToAdd })
      });
      onAddLog?.(`Cộng +${hoursToAdd}h cho tàu bay ${aircraftId} (${updated.flightHours}/${updated.hourLimit}h).`);
      notify(`Đã cập nhật giờ bay tích lũy tàu ${aircraftId}: ${updated.flightHours}h!`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi cập nhật giờ bay tàu bay', true);
    }
  }

  async function handleToggleCrewLeave(member) {
    try {
      const updated = await apiFetch(`/crew/${member.crewId}/toggle-leave`, { method: 'PATCH' });
      onAddLog?.(`Chuyển trạng thái ${updated.fullName} sang: ${updated.status}.`);
      notify(`${updated.fullName} → ${updated.status}`);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi đổi trạng thái nghỉ phép tổ bay', true);
    }
  }

  async function handleCreateAircraft(e) {
    e.preventDefault();
    const id = acId.trim().toUpperCase();
    if (!id) return;
    try {
      await apiFetch('/aircrafts', {
        method: 'POST',
        body: JSON.stringify({
          aircraftId: id,
          model: acModel.trim(),
          seatCapacity: Number(acSeats),
          hourLimit: Number(acLimit)
        })
      });
      onAddLog?.(`Bổ sung tàu bay mới ${id} (${acModel.trim()}, ${acSeats} ghế).`);
      notify(`Đã thêm tàu bay ${id} vào đội bay SmartSky!`);
      setAcId('');
      setShowAddAc(false);
      onRefresh();
    } catch (err) {
      notify(err.message || 'Lỗi bổ sung tàu bay mới', true);
    }
  }

  const avatarColor = (role) => {
    if (role?.includes('Cơ trưởng')) return 'from-indigo-600 to-violet-500';
    if (role?.includes('Cơ phó')) return 'from-sky-500 to-indigo-500';
    if (role?.includes('trưởng')) return 'from-emerald-500 to-teal-500';
    return 'from-amber-500 to-orange-500';
  };

  return (
    <section className="space-y-5">
      {/* Fleet & Crew Readiness Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-card rounded-2xl p-3.5 flex items-center gap-3 border-l-4 border-l-emerald-500">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-sm">
            <PlaneIcon className="w-5 h-5" />
          </span>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Tàu bay sẵn sàng</div>
            <div className="text-xl font-extrabold text-emerald-700">
              {stats.ready}/{aircrafts.length} chiếc
            </div>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-3.5 flex items-center gap-3 border-l-4 border-l-amber-500">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-sm">
            <WrenchAiIcon className="w-5 h-5" />
          </span>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Sắp tới kỳ bảo dưỡng</div>
            <div className="text-xl font-extrabold text-amber-600">{stats.highHours} tàu (≥90%)</div>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-3.5 flex items-center gap-3 border-l-4 border-l-indigo-500">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white flex items-center justify-center shadow-sm">
            <FleetIcon className="w-5 h-5" />
          </span>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Tổ bay sẵn sàng trực</div>
            <div className="text-xl font-extrabold text-[#1e2438]">
              {stats.onDuty}/{crew.length} nhân sự
            </div>
          </div>
        </div>
        <div className="glass-card rounded-2xl p-3.5 flex items-center gap-3 border-l-4 border-l-rose-500">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-pink-500 text-white flex items-center justify-center shadow-sm">
            <ClockIcon className="w-5 h-5" />
          </span>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Sắp chạm trần FDP</div>
            <div className="text-xl font-extrabold text-rose-600">{stats.nearLimit} người (≥90h)</div>
          </div>
        </div>
      </div>

      {/* Aircraft Fleet Card */}
      <div className="glass-card rounded-2xl p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-bold text-[#1e2438]">Đội tàu bay khai thác</h2>
            <p className="text-xs text-slate-500">Cảnh báo bảo dưỡng định kỳ tự động khi đạt ≥ 90% định mức giờ bay</p>
          </div>
          {perms.manageAircraft && (
            <button onClick={() => setShowAddAc((p) => !p)} className="btn-primary px-3.5 py-1.5 text-xs">
              {showAddAc ? 'Đóng' : '+ Thêm tàu bay'}
            </button>
          )}
        </div>

        {perms.manageAircraft && showAddAc && (
          <form onSubmit={handleCreateAircraft} className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
            <input
              type="text"
              value={acId}
              onChange={(e) => setAcId(e.target.value)}
              placeholder="Số ĐK (VN-A886)"
              required
              className="input-glass uppercase font-bold py-1.5"
            />
            <input
              type="text"
              value={acModel}
              onChange={(e) => setAcModel(e.target.value)}
              placeholder="Dòng máy bay"
              required
              className="input-glass py-1.5 sm:col-span-2"
            />
            <input
              type="number"
              min={50}
              max={600}
              value={acSeats}
              onChange={(e) => setAcSeats(e.target.value)}
              placeholder="Số ghế"
              required
              className="input-glass py-1.5"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                min={500}
                step={100}
                value={acLimit}
                onChange={(e) => setAcLimit(e.target.value)}
                title="Định mức bảo dưỡng (giờ)"
                className="input-glass py-1.5"
              />
              <button type="submit" className="btn-primary px-3 py-1.5 whitespace-nowrap">
                Lưu
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-gradient-to-r from-indigo-50 to-sky-50 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3 rounded-tl-xl">Số đăng ký</th>
                <th className="py-2.5 px-3">Dòng máy bay</th>
                <th className="py-2.5 px-3">Cấu hình ghế</th>
                <th className="py-2.5 px-3">Chu kỳ giờ bay tích lũy</th>
                <th className="py-2.5 px-3 rounded-tr-xl">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {aircrafts.map((a) => {
                const limit = a.hourLimit || 1500;
                const hours = a.flightHours ?? 0;
                const pct = Math.min(100, Math.round((hours / limit) * 100));
                const stCls = a.status === 'Sẵn sàng' ? 'badge-green' : 'badge-red';
                const barCls =
                  pct >= 90
                    ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                    : pct >= 70
                    ? 'bg-gradient-to-r from-indigo-500 to-amber-500'
                    : 'bg-gradient-to-r from-emerald-500 to-indigo-500';

                return (
                  <tr key={a.aircraftId} className="hover:bg-indigo-50/40 transition">
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 font-mono font-bold text-[#1e2438]">
                        {a.aircraftId}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{a.model}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="badge badge-indigo">{a.seatCapacity} ghế</span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-24 font-mono font-semibold text-slate-700">
                          {hours}/{limit}h
                        </span>
                        <div className="w-32 bg-indigo-100 h-2.5 rounded-full overflow-hidden">
                          <div className={`${barCls} h-full rounded-full`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className={`text-[11px] font-bold ${pct >= 90 ? 'text-rose-600' : 'text-slate-600'}`}>
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className={`badge ${stCls}`}>{a.status}</span>
                        {pct >= 90 && a.status === 'Sẵn sàng' && (
                          <span className="badge badge-amber">Cần bảo dưỡng sớm</span>
                        )}
                        {perms.manageAircraft && (
                          <button
                            type="button"
                            onClick={() => handleAddAircraftHours(a.aircraftId, 4)}
                            className="px-2 py-0.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-[11px] transition"
                            title="Cộng thêm 4 giờ bay tích lũy"
                          >
                            +4h bay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Crew Table */}
      {perms.viewCrewSection !== false ? (
        <>
          <div className="glass-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-bold text-[#1e2438]">
                  Tổ bay – Phi công &amp; Tiếp viên
                </h2>
                {!perms.assignCrew && (
                  <span className="badge badge-slate">Chỉ xem</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-indigo">Trần giới hạn FDP: 100 giờ/tháng</span>
                {perms.manageCrew && (
                  <button
                    type="button"
                    onClick={() => setShowAddCrew((p) => !p)}
                    className="btn-primary px-3 py-1.5 text-xs whitespace-nowrap"
                  >
                    {showAddCrew ? 'Đóng' : '+ Thêm nhân sự'}
                  </button>
                )}
              </div>
            </div>

            {showAddCrew && perms.manageCrew && (
              <form
                onSubmit={handleCreateCrewMember}
                className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-100 grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs mb-4 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Họ tên nhân sự</label>
                  <input
                    value={crewForm.fullName}
                    onChange={(e) => setCrewForm((p) => ({ ...p, fullName: e.target.value }))}
                    required
                    placeholder="VD: Cơ phó Phạm Gia Huy"
                    className="input-glass py-1.5"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Chức danh</label>
                  <GlassSelect
                    ariaLabel="Chức danh tổ bay"
                    value={crewForm.role}
                    onChange={(v) => setCrewForm((p) => ({ ...p, role: v }))}
                    triggerClassName="!py-1.5"
                    options={[
                      { value: 'Cơ trưởng', label: 'Cơ trưởng' },
                      { value: 'Cơ phó', label: 'Cơ phó' },
                      { value: 'Tiếp viên trưởng', label: 'Tiếp viên trưởng' },
                      { value: 'Tiếp viên', label: 'Tiếp viên' }
                    ]}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Mã chứng chỉ</label>
                  <input
                    value={crewForm.licenseNo}
                    onChange={(e) => setCrewForm((p) => ({ ...p, licenseNo: e.target.value }))}
                    required
                    placeholder="VN-CPL-2099"
                    className="input-glass py-1.5 uppercase font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" className="w-full btn-primary py-2 text-xs">
                    Lưu nhân sự
                  </button>
                </div>
              </form>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gradient-to-r from-indigo-50 to-sky-50 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-3 rounded-tl-xl">Nhân sự</th>
                    <th className="py-2.5 px-3">Chứng chỉ</th>
                    <th className="py-2.5 px-3">Chức danh</th>
                    <th className="py-2.5 px-3">Giờ bay tháng</th>
                    <th className="py-2.5 px-3">Chuyến gần nhất</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    {perms.assignCrew && <th className="py-2.5 px-3 rounded-tr-xl">Phân công chuyến</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-50">
                  {crew.map((c) => {
                    const latestAsg = assignments.find((a) => a.crew?.crewId === c.crewId);
                    const latestFlight = latestAsg?.flight?.flightNo || 'Chưa gán';
                    const hours = c.monthlyHours ?? 0;
                    const pct = Math.min(100, Math.round(hours));
                    const cls =
                      c.status === 'Sắp chạm trần'
                        ? 'badge-amber'
                        : c.status === 'Đang nghỉ'
                        ? 'badge-slate'
                        : 'badge-green';
                    const selectedFid =
                      selectedFlightByCrew[c.crewId] || (flights[0]?.flightId ? String(flights[0].flightId) : '');
                    const words = (c.fullName || '').trim().split(/\s+/);
                    const ini = words.length >= 2 ? (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase() : 'TV';

                    return (
                      <tr key={c.crewId} className="hover:bg-indigo-50/40 transition">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <span className={`w-8 h-8 rounded-full bg-gradient-to-br ${avatarColor(c.role)} text-white text-[10.5px] font-bold flex items-center justify-center flex-shrink-0`}>
                              {ini}
                            </span>
                            <span className="font-bold text-[#1e2438]">{c.fullName}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">{c.licenseNo}</td>
                        <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-700">{c.role}</td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold w-20">{hours} / 100h</span>
                            <div className="w-20 bg-indigo-100 h-2 rounded-full overflow-hidden">
                              <div
                                className={`${hours >= 90 ? 'bg-amber-500' : 'bg-emerald-500'} h-full rounded-full`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="font-bold text-indigo-700">{latestFlight}</span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className={`badge ${cls}`}>{c.status}</span>
                            {perms.manageCrew && (
                              <button
                                type="button"
                                onClick={() => handleToggleCrewLeave(c)}
                                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold transition"
                              >
                                {c.status === 'Đang nghỉ' ? 'Vào trực' : 'Nghỉ phép'}
                              </button>
                            )}
                          </div>
                        </td>
                        {perms.assignCrew && (
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <div className="w-40">
                                <GlassSelect
                                  ariaLabel={`Chọn chuyến cho ${c.fullName}`}
                                  value={selectedFid}
                                  onChange={(v) =>
                                    setSelectedFlightByCrew((prev) => ({
                                      ...prev,
                                      [c.crewId]: String(v)
                                    }))
                                  }
                                  triggerClassName="!py-1 !px-2 text-xs"
                                  options={flights.map((f) => ({
                                    value: String(f.flightId),
                                    label: `${f.flightNo} (${f.route?.originCode}→${f.route?.destCode})`
                                  }))}
                                />
                              </div>
                              <button
                                onClick={() => handleAssignCrew(c)}
                                className="btn-primary px-3 py-1 text-xs whitespace-nowrap"
                              >
                                Gán
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h2 className="text-[15px] font-bold text-[#1e2438] mb-3">Nhật ký Phân công Tổ bay</h2>
            <div className="overflow-x-auto max-h-56">
              <table className="w-full text-xs text-left">
                <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-3 rounded-tl-xl">Mã PC</th>
                    <th className="py-2.5 px-3">Chuyến bay</th>
                    <th className="py-2.5 px-3">Nhân sự</th>
                    <th className="py-2.5 px-3">Vai trò</th>
                    <th className="py-2.5 px-3 rounded-tr-xl">Ca trực</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-50">
                  {assignments.map((asg) => (
                    <tr key={asg.assignmentId} className="hover:bg-indigo-50/40">
                      <td className="py-2 px-3 font-mono text-slate-500">#{asg.assignmentId}</td>
                      <td className="py-2 px-3 font-bold text-indigo-700">
                        {asg.flight?.flightNo} ({asg.flight?.route?.originCode} → {asg.flight?.route?.destCode})
                      </td>
                      <td className="py-2 px-3 font-medium">{asg.crew?.fullName}</td>
                      <td className="py-2 px-3">{asg.assignedRole}</td>
                      <td className="py-2 px-3 font-mono">{asg.dutyHours} giờ</td>
                    </tr>
                  ))}
                  {assignments.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-slate-400">
                        Chưa có phân công tổ bay nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="glass-card rounded-2xl p-4 text-xs flex items-center justify-between gap-3 border-l-4 border-l-rose-500">
          <div className="text-slate-700">
            <strong className="text-indigo-800">Không gian Kỹ sư Bảo dưỡng (MRO):</strong> Tập trung giám sát giờ bay tích lũy đội tàu bay để lập phiếu A/C-Check kịp thời.
          </div>
          <span className="badge badge-red flex-shrink-0">MRO · Giám sát Tàu bay</span>
        </div>
      )}
    </section>
  );
}
