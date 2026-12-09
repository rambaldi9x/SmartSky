import React from 'react';
import AuthForm from './AuthForm.jsx';
import { PlaneIcon } from './Icons.jsx';

export default function LoginPage({ onLoginSuccess }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl glass-shell rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-6 ai-violet-card p-7 sm:p-9 text-white relative overflow-hidden flex flex-col justify-between min-h-[260px] lg:min-h-[500px]">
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

          <div className="relative z-10 my-6 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-semibold tracking-wide">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 live-dot" />
              SAMS · 5 Vai trò RBAC · 7 Phân hệ
            </span>
            <h1 className="text-2xl sm:text-[26px] font-extrabold leading-snug">
              Cổng Điều hành &amp; Khai thác Bay Bảo mật
            </h1>
            <p className="text-xs sm:text-[13px] text-indigo-100 leading-relaxed">
              Quản trị đồng bộ sân bay, đường bay, lịch bay, đội tàu bay, tổ bay, đặt vé mã QR, hành lý RFID, cảm biến IoT và bảo dưỡng định kỳ.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2.5 pt-2 text-[11px]">
            <div className="rounded-xl bg-white/12 backdrop-blur px-3 py-2.5 border border-white/15">
              <div className="font-bold text-white">JWT 30 phút</div>
              <div className="text-indigo-100 text-[10px] mt-0.5">Phiên xác thực</div>
            </div>
            <div className="rounded-xl bg-white/12 backdrop-blur px-3 py-2.5 border border-white/15">
              <div className="font-bold text-white">5 Vai trò</div>
              <div className="text-indigo-100 text-[10px] mt-0.5">Phân quyền RBAC</div>
            </div>
            <div className="rounded-xl bg-white/12 backdrop-blur px-3 py-2.5 border border-white/15">
              <div className="font-bold text-white">Khóa 5 lần sai</div>
              <div className="text-indigo-100 text-[10px] mt-0.5">Bảo vệ 15 phút</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white/95 p-7 sm:p-9 flex flex-col justify-center">
          <div className="mb-5">
            <span className="badge badge-indigo mb-2">Xác thực RBAC · UC-01</span>
            <h2 className="text-xl font-extrabold text-[#1e2438]">Đăng nhập Hệ thống</h2>
            <p className="text-xs text-slate-500 mt-1">
              Chọn nhanh tài khoản mẫu hoặc nhập thông tin đăng nhập để bắt đầu.
            </p>
          </div>
          <AuthForm onLoginSuccess={onLoginSuccess} />
        </div>
      </div>
    </div>
  );
}
