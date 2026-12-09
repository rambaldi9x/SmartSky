import React, { useState } from 'react';
import { apiFetch, saveSession } from '../api/client.js';

const DEMO_ACCOUNTS = [
  { username: 'admin', label: 'ADMIN' },
  { username: 'occ', label: 'OCC' },
  { username: 'ground', label: 'GROUND' },
  { username: 'mro', label: 'MRO' },
  { username: 'pax', label: 'PASSENGER' }
];

export default function AuthForm({ onLoginSuccess, submitLabel = 'Đăng nhập hệ thống' }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  function fillDemoAccount(accUsername) {
    setMode('login');
    setUsername(accUsername);
    setPassword('SmartSky@2026');
    setError('');
    setSuccessMsg('');
  }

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
    <div className="space-y-4">
      <div className="rounded-xl bg-indigo-50/80 border border-indigo-100 p-2.5">
        <div className="text-[11px] font-semibold text-indigo-900 mb-1.5">
          Chọn nhanh vai trò (Mật khẩu: <span className="font-mono">SmartSky@2026</span>):
        </div>
        <div className="flex flex-wrap gap-1.5">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.username}
              type="button"
              onClick={() => fillDemoAccount(acc.username)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
                username === acc.username
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-100'
              }`}
            >
              {acc.label} ({acc.username})
            </button>
          ))}
        </div>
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
              placeholder="admin / occ / ground / mro / pax"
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
            {loading ? 'Đang xác thực JWT...' : submitLabel}
          </button>

          <div className="text-right pt-0.5">
            <button
              type="button"
              onClick={() => {
                setMode('recover');
                setError('');
                setSuccessMsg('');
              }}
              className="text-xs text-indigo-600 hover:underline font-semibold"
            >
              Quên mật khẩu / Mở khóa tài khoản?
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
              placeholder="admin / occ / ground / mro / pax"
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

          <div className="text-center pt-0.5">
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
  );
}
