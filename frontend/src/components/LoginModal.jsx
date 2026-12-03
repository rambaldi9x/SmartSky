import React, { useState } from 'react';
import { apiFetch, saveSession } from '../api/client.js';

export default function LoginModal({ onLoginSuccess, onClose }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        body: JSON.stringify({ username: username.trim(), password })
      });
      saveSession(data);
      onLoginSuccess(data);
    } catch (err) {
      setError(err.message || 'Thông tin đăng nhập không chính xác.');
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
        body: JSON.stringify({ username: username.trim() })
      });
      setSuccessMsg(data.message || 'Đã xử lý yêu cầu mở khóa tài khoản.');
    } catch (err) {
      setError(err.message || 'Không thể khôi phục tài khoản.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white/95 backdrop-blur-xl rounded-3xl max-w-md w-full p-6 shadow-2xl border border-indigo-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <span className="badge badge-indigo mb-2">Bảo mật ATTT Cấp độ 3 · JWT</span>
            <h2 className="text-lg font-bold text-[#1e2438]">
              {mode === 'login' ? 'Đổi tài khoản làm việc' : 'Khôi phục Mật khẩu & Mở khóa'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phiên JWT 30 phút · Khóa 15 phút nếu nhập sai 5 lần liên tiếp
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tên đăng nhập</label>
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên đăng nhập"
                className="input-glass"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mật khẩu</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="input-glass pr-14"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-indigo-600"
                >
                  {showPassword ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="w-full btn-primary text-sm py-2.5">
              {loading ? 'Đang xác thực JWT...' : 'Đăng nhập'}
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
                placeholder="Nhập tên đăng nhập"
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
              {loading ? 'Đang xử lý...' : 'Xác nhận Mở khóa & Khôi phục'}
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
