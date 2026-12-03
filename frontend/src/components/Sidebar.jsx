import React, { useState } from 'react';
import { getRolePolicy } from '../utils/rbac.js';
import {
  BaggageIcon,
  ChartBarIcon,
  FleetIcon,
  HomeIcon,
  PlaneIcon,
  TicketIcon,
  WrenchAiIcon
} from './Icons.jsx';

const TABS = [
  { id: 'dashboard', label: 'Tổng quan', Icon: HomeIcon },
  { id: 'operations', label: 'Sân bay & Lịch bay', Icon: PlaneIcon },
  { id: 'fleet', label: 'Đội tàu bay & Tổ bay', Icon: FleetIcon },
  { id: 'passengers', label: 'Hành khách & Đặt chỗ', Icon: TicketIcon },
  { id: 'baggage_iot', label: 'Hành lý & Mặt đất IoT', Icon: BaggageIcon },
  { id: 'maint_ai', label: 'Bảo dưỡng & AI Dự báo', Icon: WrenchAiIcon },
  { id: 'reports', label: 'Báo cáo & Thống kê', Icon: ChartBarIcon }
];

export default function Sidebar({
  activeTab,
  setActiveTab,
  session,
  backendOnline = true,
  onOpenLogin
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const policy = getRolePolicy(session);
  const visibleTabs = TABS.filter((t) => policy.allowedTabs.includes(t.id));

  return (
    <aside className="w-full lg:w-[252px] glass-sidebar flex-shrink-0 flex flex-col justify-between lg:h-screen lg:sticky lg:top-0 overflow-hidden relative">
      {/* Decorative Air-Traffic Control Tower & Cloud Silhouette at bottom-left matching mockup */}
      <svg
        className="hidden lg:block pointer-events-none absolute bottom-12 left-0 w-44 h-44 opacity-25 text-indigo-300"
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M54 195h22l-3-92H57l-3 92z" />
        <path d="M40 94h50l-6 11H46l-6-11z" />
        <path d="M36 80h58l-4 14H40l-4-14z" />
        <rect x="63" y="54" width="4" height="26" rx="2" />
        <circle cx="65" cy="52" r="3" />
        <path d="M18 168c0-10 9-18 20-18 3 0 6 .7 9 2 4-8 13-13 23-13 14 0 25 10 26 23 8 2 14 8 14 16H18v-10z" opacity="0.55" />
      </svg>

      <div className="relative z-10">
        {/* Logo Brand Block */}
        <div className="px-5 pt-5 pb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveTab(policy.defaultTab)}
            className="flex items-center gap-3 text-left group"
          >
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/30 group-hover:scale-105 transition">
              <PlaneIcon className="w-5 h-5" />
            </span>
            <div>
              <div className="font-extrabold text-[18px] tracking-tight text-[#252b54] leading-tight">
                SmartSky
              </div>
              <div className="text-[11px] font-medium text-[#647096] leading-tight mt-0.5">
                Quản lý hàng không thông minh
              </div>
            </div>
          </button>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden px-3 py-1.5 rounded-xl bg-white/80 border border-indigo-100 text-xs font-semibold text-indigo-700"
          >
            {mobileOpen ? 'Đóng' : 'Menu'}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className={`px-3.5 pt-2 pb-4 space-y-1.5 ${mobileOpen ? 'block' : 'hidden'} lg:block`}>
          {visibleTabs.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                data-tab-id={id}
                onClick={() => {
                  setActiveTab(id);
                  setMobileOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all flex items-center gap-3 whitespace-nowrap ${
                  isActive ? 'nav-pill-active' : 'nav-pill-inactive'
                }`}
              >
                <span className={`${isActive ? 'text-white' : 'text-[#5b6588]'}`}>
                  <Icon className="w-[17px] h-[17px]" />
                </span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Ready Status Card matching mockup */}
      <div className={`relative z-10 p-3.5 space-y-2.5 ${mobileOpen ? 'block' : 'hidden'} lg:block`}>
        {!session && (
          <button
            onClick={onOpenLogin}
            className="w-full py-2 px-3 rounded-xl bg-white/85 hover:bg-white border border-indigo-200/80 text-xs font-semibold text-indigo-700 transition shadow-sm"
          >
            Đăng nhập phân quyền RBAC
          </button>
        )}

        <div className="rounded-2xl bg-white/90 border border-white shadow-sm px-3.5 py-3 flex items-center gap-3">
          <span
            className={`w-2.5 h-2.5 rounded-full flex-shrink-0 live-dot ${
              backendOnline ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          <div className="min-w-0">
            <div className="text-[12.5px] font-bold text-[#1e2438] truncate">
              {backendOnline ? 'Hệ thống sẵn sàng' : 'Đang kết nối lại...'}
            </div>
            <div className="text-[11px] font-medium text-[#6c7593] truncate">
              11 phân hệ hoạt động · {visibleTabs.length}/{TABS.length} tab
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
