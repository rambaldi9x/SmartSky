import React from 'react';
import AuthForm from './AuthForm.jsx';

export default function LoginModal({ onLoginSuccess, onClose }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white/95 backdrop-blur-xl rounded-3xl max-w-md w-full p-6 shadow-2xl border border-indigo-100 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <span className="badge badge-indigo mb-1.5">Xác thực JWT · RBAC</span>
            <h2 className="text-lg font-bold text-[#1e2438]">Đổi tài khoản làm việc</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phiên JWT 30 phút · Khóa 15 phút nếu sai mật khẩu 5 lần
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

        <AuthForm onLoginSuccess={onLoginSuccess} submitLabel="Đăng nhập" />
      </div>
    </div>
  );
}
