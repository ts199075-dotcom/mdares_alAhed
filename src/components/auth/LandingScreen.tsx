import React from 'react';
import { ArrowLeft, Users, ShieldCheck, UserPlus } from 'lucide-react';
import { ChurchLogo } from '../ui/ChurchLogo';
import type { ServiceId } from '../../types';

interface LandingScreenProps {
  onSelectService: (serviceId: ServiceId) => void;
  onOpenRegistration: (serviceId: ServiceId) => void;
}

export function LandingScreen({ onSelectService, onOpenRegistration }: LandingScreenProps) {
  return (
    <div
      dir="rtl"
      className="relative min-h-screen w-full overflow-hidden bg-[#070b1a] text-slate-100 flex flex-col"
    >
      {/* Atmospheric Church Backdrop */}
      <img
        src="/src/assets/images/church_entry_backdrop_1798063762365.jpg"
        alt="كنيسة مضيئة وقت الغسق"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 25% 25%, rgba(37, 99, 235, 0.25), transparent 55%), radial-gradient(circle at 80% 70%, rgba(192, 38, 211, 0.20), transparent 55%), linear-gradient(180deg, rgba(7, 11, 26, 0.72) 0%, rgba(7, 11, 26, 0.88) 100%)',
        }}
      />

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-12 max-w-5xl mx-auto w-full">
        {/* Branding */}
        <div className="text-center space-y-4 mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-slate-900/65 border border-slate-200/15 text-blue-100 shadow-xl backdrop-blur-sm">
            <ChurchLogo className="w-12 h-12" />
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            إدارة خدمة الكنيسة
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-xl mx-auto">
            معاً في الخدمة.. نكبر في الإيمان
          </p>
        </div>

        {/* Two Service Entry Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-3xl items-stretch">
          {/* Boys Service */}
          <div className="rounded-3xl bg-[#0e1938]/85 border border-blue-400/30 p-8 flex flex-col items-center text-center shadow-2xl backdrop-blur-md transition-transform duration-200 hover:-translate-y-1 hover:border-blue-400/60">
            <div className="w-20 h-20 rounded-2xl bg-blue-600/20 border border-blue-400/30 text-blue-300 flex items-center justify-center mb-5">
              <Users className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold text-white">خدمة الأولاد</h2>
            <p className="text-sm text-blue-200/80 mt-1.5 mb-6">إعدادي · ثانوي · عزل كامل للبيانات</p>
            <div className="w-full space-y-3 mt-auto">
              <button
                onClick={() => onSelectService('boys')}
                className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg shadow-blue-900/40"
              >
                <span>دخول لوحة خدمة الأولاد</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => onOpenRegistration('boys')}
                className="w-full min-h-[42px] rounded-xl bg-blue-950/60 hover:bg-blue-900/60 border border-blue-400/20 text-blue-200 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>تسجيل مخدوم جديد (أولاد)</span>
              </button>
            </div>
          </div>

          {/* Girls Service */}
          <div className="rounded-3xl bg-[#1f1033]/85 border border-fuchsia-400/30 p-8 flex flex-col items-center text-center shadow-2xl backdrop-blur-md transition-transform duration-200 hover:-translate-y-1 hover:border-fuchsia-400/60">
            <div className="w-20 h-20 rounded-2xl bg-fuchsia-600/20 border border-fuchsia-400/30 text-fuchsia-300 flex items-center justify-center mb-5">
              <Users className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold text-white">خدمة البنات</h2>
            <p className="text-sm text-fuchsia-200/80 mt-1.5 mb-6">إعدادي · ثانوي · عزل كامل للبيانات</p>
            <div className="w-full space-y-3 mt-auto">
              <button
                onClick={() => onSelectService('girls')}
                className="w-full min-h-[46px] rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg shadow-fuchsia-900/40"
              >
                <span>دخول لوحة خدمة البنات</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => onOpenRegistration('girls')}
                className="w-full min-h-[42px] rounded-xl bg-fuchsia-950/60 hover:bg-fuchsia-900/60 border border-fuchsia-400/20 text-fuchsia-200 font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>تسجيل مخدومة جديدة (بنات)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Verse & Security Note */}
        <div className="mt-12 text-center space-y-3">
          <p className="text-base sm:text-lg font-medium text-slate-200">
            «ليكن كل شيء بلياقة وبترتيب»
          </p>
          <p className="text-xs text-slate-400">1 كورنثوس 14:40</p>
          <div className="pt-4 inline-flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-slate-300" />
            <span>كنيسة الملاك ميخائيل والأمير تادرس الشطبي — ولاد وبنات الأمير</span>
          </div>
        </div>
      </main>
    </div>
  );
}
