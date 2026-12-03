import React, { useState } from 'react';
import { apiFetch } from '../api/client.js';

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

  async function handleAssignCrew(member) {
    if (flights.length === 0) {
      notify('Chưa có danh sách chuyến bay để phân công.', true);
      return;
    }

    const chosenFlightId =
      selectedFlightByCrew[member.crewId] || flights[0]?.flightId;
    const targetFlight =
      flights.find((f) => String(f.flightId) === String(chosenFlightId)) || flights[0];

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

  return (
    <section className="space-y-5">
      {/* Aircraft Fleet Card */}
      <div className="glass-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1e2438]">Quản lý Đội tàu bay (UC-04)</h2>
            <p className="text-xs text-slate-500">Ngưỡng cảnh báo bảo dưỡng định kỳ: ≥ 90% của 1.500h</p>
          </div>
          {perms.manageAircraft && (
            <button
              onClick={() => setShowAddAc((p) => !p)}
              className="btn-primary px-3.5 py-1.5 text-xs"
            >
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
            <thead className="bg-indigo-50/70 text-slate-600 uppercase">
              <tr>
                <th className="py-2.5 px-3 rounded-tl-lg">Số đăng ký</th>
                <th className="py-2.5 px-3">Dòng máy bay</th>
                <th className="py-2.5 px-3">Sức chứa</th>
                <th className="py-2.5 px-3">Giờ bay tích lũy</th>
                <th className="py-2.5 px-3 rounded-tr-lg">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {aircrafts.map((a) => {
                const limit = a.hourLimit || 1500;
                const hours = a.flightHours ?? 0;
                const pct = Math.min(100, Math.round((hours / limit) * 100));
                const stCls = a.status === 'Sẵn sàng' ? 'badge-green' : 'badge-red';

                return (
                  <tr key={a.aircraftId} className="hover:bg-indigo-50/40 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#1e2438]">{a.aircraftId}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-700">{a.model}</td>
                    <td className="py-2.5 px-3">{a.seatCapacity} ghế</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="w-24 font-mono">
                          {hours}/{limit}h
                        </span>
                        <div className="w-24 bg-indigo-100 h-2 rounded-full overflow-hidden">
                          <div
                            className={`${pct >= 90 ? 'bg-amber-500' : 'bg-indigo-600'} h-2 rounded-full`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className={`text-[11px] font-semibold ${pct >= 90 ? 'text-amber-700' : 'text-slate-500'}`}>
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`badge ${stCls}`}>{a.status}</span>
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
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-[#1e2438]">
                  Quản lý Tổ bay – Phi công &amp; Tiếp viên (UC-04)
                </h2>
                {!perms.assignCrew && (
                  <span className="badge badge-slate">Chỉ xem (Phân công thuộc OCC/Admin)</span>
                )}
              </div>
              <span className="text-xs text-slate-500">Trần giờ bay an toàn FDP: tối đa 100 giờ/tháng</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-3 rounded-tl-lg">Mã bằng lái</th>
                    <th className="py-2.5 px-3">Họ và tên</th>
                    <th className="py-2.5 px-3">Chức danh</th>
                    <th className="py-2.5 px-3">Giờ bay tháng</th>
                    <th className="py-2.5 px-3">Chuyến gần nhất</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                    {perms.assignCrew && <th className="py-2.5 px-3 rounded-tr-lg">Phân công chuyến</th>}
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
                        : 'badge-blue';
                    const selectedFid =
                      selectedFlightByCrew[c.crewId] || (flights[0]?.flightId ? String(flights[0].flightId) : '');

                    return (
                      <tr key={c.crewId} className="hover:bg-indigo-50/40 transition">
                        <td className="py-2.5 px-3 font-mono text-slate-500">{c.licenseNo}</td>
                        <td className="py-2.5 px-3 font-semibold text-[#1e2438]">{c.fullName}</td>
                        <td className="py-2.5 px-3">{c.role}</td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono w-20">{hours} / 100h</span>
                            <div className="w-16 bg-indigo-100 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`${hours >= 90 ? 'bg-amber-500' : 'bg-emerald-500'} h-1.5 rounded-full`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-indigo-700">{latestFlight}</td>
                        <td className="py-2.5 px-3">
                          <span className={`badge ${cls}`}>{c.status}</span>
                        </td>
                        {perms.assignCrew && (
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <select
                                value={selectedFid}
                                onChange={(e) =>
                                  setSelectedFlightByCrew((prev) => ({
                                    ...prev,
                                    [c.crewId]: e.target.value
                                  }))
                                }
                                className="input-glass py-1 px-2 text-xs w-36"
                              >
                                {flights.map((f) => (
                                  <option key={f.flightId} value={f.flightId}>
                                    {f.flightNo} ({f.route?.originCode}→{f.route?.destCode})
                                  </option>
                                ))}
                              </select>
                              <button
                                onClick={() => handleAssignCrew(c)}
                                className="btn-primary px-2.5 py-1 text-xs whitespace-nowrap"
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
            <h2 className="text-sm font-bold text-[#1e2438] mb-3">Lịch sử Phân công Tổ bay theo chuyến</h2>
            <div className="overflow-x-auto max-h-56">
              <table className="w-full text-xs text-left">
                <thead className="bg-indigo-50/70 text-slate-600 uppercase">
                  <tr>
                    <th className="py-2.5 px-3 rounded-tl-lg">Mã PC</th>
                    <th className="py-2.5 px-3">Chuyến bay</th>
                    <th className="py-2.5 px-3">Nhân sự</th>
                    <th className="py-2.5 px-3">Vai trò</th>
                    <th className="py-2.5 px-3 rounded-tr-lg">Thời lượng ca trực</th>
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
        <div className="glass-card rounded-2xl p-4 text-xs flex items-center justify-between gap-3 border-indigo-200">
          <div className="text-slate-700">
            <strong className="text-indigo-800">Chế độ Kỹ sư Bảo dưỡng (MRO):</strong> Tập trung theo dõi giờ bay tích lũy đội tàu bay (ngưỡng ≥ 90% của 1.500h) để lập phiếu A/C-Check.
          </div>
          <span className="badge badge-red flex-shrink-0">MRO · Giám sát Tàu bay</span>
        </div>
      )}
    </section>
  );
}
