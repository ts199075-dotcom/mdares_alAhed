import React, { useState } from 'react';
import { ChurchLogo } from './ChurchLogo';

interface ChurchHero3DProps {
  compact?: boolean;
}

export function ChurchHero3D({ compact = false }: ChurchHero3DProps) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-y * 12).toFixed(2)),
      ry: Number((x * 14).toFixed(2)),
    });
  };

  const handleLeave = () => setTilt({ rx: 0, ry: 0 });

  return (
    <div
      className="church-3d-stage w-full select-none"
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      <div
        className={`church-3d-card church-sheen relative rounded-3xl border border-amber-300/25 ${
          compact ? 'px-5 py-6 sm:px-7 sm:py-7' : 'px-6 py-9 sm:px-8 sm:py-11'
        } text-center shadow-[0_24px_60px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,243,200,0.22)]`}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          background:
            'radial-gradient(circle at 50% 0%, rgba(251,191,36,0.22), transparent 58%), radial-gradient(circle at 18% 85%, rgba(37,99,235,0.28), transparent 55%), radial-gradient(circle at 85% 85%, rgba(192,38,211,0.22), transparent 55%), linear-gradient(160deg, rgba(16,24,52,0.92), rgba(10,14,32,0.96))',
        }}
      >
        {/* Soft ambient halo behind cross */}
        <div
          aria-hidden="true"
          className="absolute top-2 left-1/2 -translate-x-1/2 w-44 h-24 rounded-full blur-2xl opacity-45 pointer-events-none"
          style={{ background: 'radial-gradient(circle, rgba(251,191,36,0.55), transparent 70%)' }}
        />

        {/* Floating 3D Emblem */}
        <div className="church-3d-layer-emblem church-emblem-float relative z-10 flex justify-center mb-3">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-amber-300/25 via-amber-500/15 to-blue-900/40 border border-amber-300/45 shadow-[0_12px_28px_rgba(0,0,0,0.45),0_0_24px_rgba(251,191,36,0.28)] flex items-center justify-center text-amber-200">
            <ChurchLogo className="w-9 h-9 sm:w-10 sm:h-10 drop-shadow-[0_2px_6px_rgba(251,191,36,0.55)]" />
          </div>
        </div>

        {/* 3D Extruded Arabic Church Title */}
        <div className="church-3d-layer-title relative z-10 space-y-1">
          <h1
            className={`church-3d-title font-extrabold leading-tight ${
              compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl xl:text-[2.15rem]'
            }`}
          >
            كنيسة الملاك ميخائيل
          </h1>
          <h2
            className={`church-3d-title font-extrabold leading-tight ${
              compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl xl:text-[1.85rem]'
            }`}
          >
            والأمير تادرس الشطبي
          </h2>
        </div>

        {/* Golden divider line */}
        <div className="church-3d-layer-sub relative z-10 flex items-center justify-center gap-3 my-3.5">
          <span className="h-px w-12 sm:w-16 bg-gradient-to-l from-amber-300/70 to-transparent" />
          <span className="w-2 h-2 rotate-45 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.85)]" />
          <span className="h-px w-12 sm:w-16 bg-gradient-to-r from-amber-300/70 to-transparent" />
        </div>

        {/* 3D Subtitle: ولاد وبنات الأمير - خدمة إعدادي وثانوي */}
        <div className="church-3d-layer-sub relative z-10 space-y-1">
          <p
            className={`church-3d-sub font-bold ${
              compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
            }`}
          >
            ولاد وبنات الأمير
          </p>
          <p className="text-xs sm:text-sm font-semibold text-amber-200/90 tracking-wide">
            خدمة إعدادي وثانوي
          </p>
        </div>
      </div>
    </div>
  );
}
