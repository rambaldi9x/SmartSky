import React, { useEffect, useState } from 'react';
import { BellIcon } from './Icons.jsx';

const PREF_ROWS = [
  {
    key: 'enableFlightAlerts',
    title: 'Lịch bay & Cửa khởi hành',
    desc: 'Thông báo thay đổi giờ bay, cửa khởi hành và trạng thái chuyến bay'
  },
  {
    key: 'enableBookingQr',
    title: 'Đặt chỗ, Vé QR & Check-in',
    desc: 'Thông báo khi phát hành vé mới, xác nhận check-in hoặc hủy đặt chỗ'
  },
  {
    key: 'enableBaggageIot',
    title: 'Hành lý RFID & Cảm biến IoT',
    desc: 'Cảnh báo hành lý quá cước, sai khớp PPBM và ngưỡng kỹ thuật sân đỗ'
  },
  {
    key: 'enableMaintenanceAi',
    title: 'Bảo dưỡng MRO & AI Dự báo',
    desc: 'Thông báo khóa tàu bay bảo dưỡng định kỳ và cảnh báo nguy cơ trễ chuyến'
  },
  {
    key: 'enableSystemSecurity',
    title: 'An toàn & Phiên đăng nhập',
    desc: 'Cảnh báo đăng nhập, khóa tài khoản và khôi phục phiên làm việc'
  }
];

export default function NotificationSettingsModal({
  isOpen,
  session,
  settings,
  onSave,
  onClose
}) {
  const [form, setForm] = useState({
    enableFlightAlerts: true,
    enableBookingQr: true,
    enableBaggageIot: true,
    enableMaintenanceAi: true,
    enableSystemSecurity: true,
    emailDigest: false,
    soundAlert: true
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings) {
      setForm({
        enableFlightAlerts: Boolean(settings.enableFlightAlerts),
        enableBookingQr: Boolean(settings.enableBookingQr),
        enableBaggageIot: Boolean(settings.enableBaggageIot),
        enableMaintenanceAi: Boolean(settings.enableMaintenanceAi),
        enableSystemSecurity: Boolean(settings.enableSystemSecurity),
        emailDigest: Boolean(settings.emailDigest),
        soundAlert: Boolean(settings.soundAlert)
      });
    }
  }, [settings, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white/95 backdrop-blur-xl rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-indigo-100 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-indigo-50 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
              <BellIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#1e2438]">
                Cài đặt thông báo cá nhân
              </h3>
              <p className="text-xs text-slate-500">
                Áp dụng riêng cho tài khoản{' '}
                <span className="font-mono font-semibold text-indigo-700">
                  @{session?.username}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center transition"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
            {PREF_ROWS.map((row) => (
              <label
                key={row.key}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-indigo-100/80 bg-indigo-50/35 hover:bg-indigo-50/70 transition cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-[#1e2438]">{row.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{row.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={form[row.key]}
                  onChange={(e) => setForm((p) => ({ ...p, [row.key]: e.target.checked }))}
                  className="w-4 h-4 accent-indigo-600 rounded cursor-pointer flex-shrink-0"
                />
              </label>
            ))}

            <div className="pt-2 border-t border-indigo-50 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-slate-200/80 bg-white cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#1e2438]">Thông báo Email</div>
                  <div className="text-[10.5px] text-slate-500">Gửi bản tin chuyến bay &amp; vé</div>
                </div>
                <input
                  type="checkbox"
                  checked={form.emailDigest}
                  onChange={(e) => setForm((p) => ({ ...p, emailDigest: e.target.checked }))}
                  className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-2 p-3 rounded-2xl border border-slate-200/80 bg-white cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#1e2438]">Popup thời gian thực</div>
                  <div className="text-[10.5px] text-slate-500">Hiển thị banner cảnh báo nhanh</div>
                </div>
                <input
                  type="checkbox"
                  checked={form.soundAlert}
                  onChange={(e) => setForm((p) => ({ ...p, soundAlert: e.target.checked }))}
                  className="w-4 h-4 accent-indigo-600 rounded cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-indigo-50">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary px-5 py-2 text-xs disabled:opacity-60"
            >
              {saving ? 'Đang lưu...' : 'Lưu cài đặt thông báo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
