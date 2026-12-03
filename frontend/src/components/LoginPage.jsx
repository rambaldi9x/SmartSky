import React, { useState } from 'react';
import { apiFetch, saveSession } from '../api/client.js';
import { PlaneIcon } from './Icons.jsx';

export default function LoginPage({ onLoginSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'recover'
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
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl glass-shell rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Branding & Aviation Showcase Panel */}
        <div className="lg:col-span-6 ai-violet-card p-7 sm:p-9 text-white relative overflow-hidden flex flex-col justify-between min-h-[280px] lg:min-h-[520px]">
          <svg
            className="pointer-events-none absolute -right-10 -bottom-8 w-80 h-80 opacity-20"
            viewBox="0 0 240 240"
            fill="none"
          >
            <circle cx="120" cy="120" r="100" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="6 6" />
            <circle cx="120" cy="120" r="68" stroke="#ffffff" strokeWidth="1.2" opacity="0.6" />
            <path
              d="M42 152 C 92 128, 152 98, 206 72 L 214 82 C 166 118, 108 152, 48 168 Z"
              fill="#ffffff"
              opacity="0.7"
            />
          </svg>

          <div className="relative z-10 flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shadow-lg">
              <PlaneIcon className="w-6 h-6 text-white" />
            </span>
            <div>
              <div className="font-extrabold text-xl tracking-tight leading-none">SmartSky</div>
              <div className="text-xs text-indigo-100 mt-1">
                Hệ thống Quản lý Hàng không Thông minh
              </div>
            </div>
          </div>

          <div className="relative z-10 my-8 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-semibold tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 live-dot" />
              SAMS · ATTT Cấp độ 3 · NĐ 45/2026/NĐ-CP
            </span>
            <h1 className="text-2xl sm:text-[26px] font-extrabold leading-snug">
              Cổng Điều hành &amp; Khai thác Bay Bảo mật
            </h1>
            <p className="text-xs sm:text-[13px] text-indigo-100 leading-relaxed">
              Đăng nhập bằng tài khoản được cấp để truy cập không gian làm việc theo đúng phân quyền nghiệp vụ hàng không.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2.5 pt-2 text-[11px]">
            <div className="rounded-xl bg-white/12 backdrop-blur px-3 py-2.5 border border-white/15">
              <div className="font-bold text-white">JWT 30 phút</div>
              <div className="text-indigo-100 text-[10px] mt-0.5">Tự động hết phiên</div>
            </div>
            <div className="rounded-xl bg-white/12 backdrop-blur px-3 py-2.5 border border-white/15">
              <div className="font-bold text-white">5 Vai trò</div>
              <div className="text-indigo-100 text-[10px] mt-0.5">Kiểm soát RBAC</div>
            </div>
            <div className="rounded-xl bg-white/12 backdrop-blur px-3 py-2.5 border border-white/15">
              <div className="font-bold text-white">Chống dò 5×</div>
              <div className="text-indigo-100 text-[10px] mt-0.5">Khóa 15 phút</div>
            </div>
          </div>
        </div>

        {/* Right Clean Authentication Form */}
        <div className="lg:col-span-6 bg-white/88 backdrop-blur-xl p-7 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-extrabold text-[#1e2438]">
              {mode === 'login' ? 'Đăng nhập hệ thống' : 'Khôi phục & Mở khóa tài khoản'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login'
                ? 'Vui lòng nhập tên đăng nhập và mật khẩu cá nhân của bạn.'
                : 'Nhập tên đăng nhập để gửi yêu cầu mở khóa an ninh và đặt lại mật khẩu.'}
            </p>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tên đăng nhập
                </label>
                <input
                  type="text"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập"
                  className="input-glass py-2.5"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-glass py-2.5 pr-16"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 px-1.5 py-0.5"
                  >
                    {showPassword ? 'Ẩn' : 'Hiện'}
                  </button>
                </div>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary py-3 text-sm mt-1 disabled:opacity-60"
              >
                {loading ? 'Đang xác thực...' : 'Đăng nhập vào SmartSky'}
              </button>

              <div className="pt-2 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode('recover');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="text-indigo-600 hover:text-indigo-800 hover:underline font-semibold"
                >
                  Quên mật khẩu / Mở khóa tài khoản?
                </button>
                <span className="text-[11px] text-slate-400">Nhóm 8 · INT1450_07</span>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRecover} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Tên đăng nhập cần khôi phục
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập cần mở khóa"
                  className="input-glass py-2.5"
                  required
                />
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 font-medium">
                  {error}
                </div>
              )}
              {successMsg && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-xl p-3 font-medium">
                  {successMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm py-3 rounded-xl transition shadow-md shadow-emerald-600/20"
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
                  ← Quay lại màn hình Đăng nhập
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
