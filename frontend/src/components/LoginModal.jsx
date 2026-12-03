import React, { useState } from 'react';
import { apiFetch, saveSession } from '../api/client.js';

const DEMO_ACCOUNTS = [
  { user: 'admin', role: 'ADMIN', label: 'Điền Văn Công (K25DTCN420 · ADMIN – Toàn quyền)' },
  { user: 'occ', role: 'OCC', label: 'Phạm Thị Thanh Huyền (B25DTVT005 · OCC – Điều hành bay)' },
  { user: 'ground', role: 'GROUND', label: 'Nguyễn Thị Anh Đào (K25DTCN425 · GROUND – Mặt đất/QR)' },
  { user: 'mro', role: 'MRO', label: 'Nguyễn Khánh (K25DTCN444 · MRO – Kỹ sư bảo dưỡng)' },
  { user: 'pax', role: 'PASSENGER', label: 'Cao Hồng Sơn (B25DTCN054 · PASSENGER – Hành khách)' }
];

export default function LoginModal({ onLoginSuccess, onClose }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('SmartSky@2026');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      saveSession(data);
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRecover(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const data = await apiFetch('/auth/recover', {
        method: 'POST',
        body: JSON.stringify({ username })
      });
      setSuccessMsg(data.message);
      setPassword('SmartSky@2026');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white/95 backdrop-blur-xl rounded-3xl max-w-md w-full p-6 shadow-2xl border border-indigo-100">
        <div className="flex items-start justify-between mb-4">
          <div>
            <span className="badge badge-indigo mb-2">Bảo mật ATTT Cấp độ 3 · JWT</span>
            <h2 className="text-lg font-bold text-[#1e2438]">
              {mode === 'login' ? 'Đăng nhập Phân quyền RBAC (UC-01)' : 'Khôi phục Mật khẩu & Mở khóa (UC-01 A1)'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phiên JWT 30 phút · Khóa 15 phút nếu sai mật khẩu 5 lần liên tiếp
            </p>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center transition"
            >
              ×
            </button>
          )}
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Chọn nhanh tài khoản mẫu (5 vai trò RBAC)
              </label>
              <select
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setPassword('SmartSky@2026');
                  setError('');
                }}
                className="input-glass"
              >
                {DEMO_ACCOUNTS.map((a) => (
                  <option key={a.user} value={a.user}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên đăng nhập</label>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="input-glass"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-glass"
                  required
                />
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary text-sm py-2.5"
            >
              {loading ? 'Đang xác thực JWT...' : 'Đăng nhập vào Hệ thống SmartSky'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => {
                  setMode('recover');
                  setError('');
                  setSuccessMsg('');
                }}
                className="text-indigo-600 hover:underline font-semibold"
              >
                Quên mật khẩu / Mở khóa?
              </button>
              <span className="text-slate-400">Mật khẩu mẫu: SmartSky@2026</span>
            </div>
          </form>
        ) : (
          <form onSubmit={handleRecover} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên đăng nhập cần khôi phục / mở khóa
              </label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="VD: admin, occ, ground, mro, pax"
                className="input-glass"
                required
              />
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl p-3">
                {successMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm py-2.5 rounded-xl transition"
            >
              {loading ? 'Đang xử lý...' : 'Xác nhận Khôi phục & Mở khóa'}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className="text-xs text-indigo-600 hover:underline font-semibold"
              >
                ← Quay lại Đăng nhập
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
