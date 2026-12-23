import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Button, Modal } from './Primitives';

function IOSInstallGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="تثبيت التطبيق على الآيفون والآيباد" maxWidth="max-w-md">
      <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
        <p className="text-[var(--text-primary)] font-medium">
          لتثبيت تطبيق ولاد وبنات الأمير على شاشة هاتفك الرئيسية:
        </p>
        <div className="space-y-3">
          <div className="surface-elevated rounded-xl p-3.5 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <Share className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">1. اضغط على زر المشاركة</p>
              <p className="text-xs mt-0.5">أسفل الشاشة (المربع الذي يخرج منه سهم لأعلى).</p>
            </div>
          </div>
          <div className="surface-elevated rounded-xl p-3.5 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <PlusSquare className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">2. اختر «إضافة إلى الشاشة الرئيسية»</p>
              <p className="text-xs mt-0.5">ستجدها ضمن القائمة التي تظهر لك.</p>
            </div>
          </div>
          <div className="surface-elevated rounded-xl p-3.5 flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <p className="font-semibold text-[var(--text-primary)]">3. اضغط «إضافة»</p>
              <p className="text-xs mt-0.5">سيظهر التطبيق على شاشة هاتفك الرئيسية مباشرة.</p>
            </div>
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <Button variant="primary" onClick={onClose}>فهمت</Button>
        </div>
      </div>
    </Modal>
  );
}

export function PWAInstallButton({
  variant = 'compact',
  className = '',
}: {
  variant?: 'compact' | 'full';
  className?: string;
}) {
  const { canPromptInstall, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      await install();
      return;
    }
    setGuideOpen(true);
  };

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--accent-soft)] hover:brightness-110 border border-[var(--border-strong)] text-[var(--accent-text)] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${className}`}
          title="تثبيت التطبيق على الهاتف أو الكمبيوتر"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">تثبيت التطبيق</span>
          <span className="sm:hidden">تثبيت</span>
        </button>
        {isIOS || !canPromptInstall ? (
          <InstallHelpModal open={guideOpen} onClose={() => setGuideOpen(false)} isIOS={isIOS} />
        ) : null}
      </>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="md"
        onClick={handleClick}
        className={`w-full border-[var(--border-strong)] ${className}`}
      >
        <Smartphone className="w-4 h-4 text-[var(--accent-text)]" />
        <span>تثبيت التطبيق على الهاتف</span>
      </Button>
      <InstallHelpModal open={guideOpen} onClose={() => setGuideOpen(false)} isIOS={isIOS} />
    </>
  );
}

function InstallHelpModal({
  open,
  onClose,
  isIOS,
}: {
  open: boolean;
  onClose: () => void;
  isIOS: boolean;
}) {
  if (isIOS) {
    return <IOSInstallGuideModal open={open} onClose={onClose} />;
  }
  return (
    <Modal open={open} onClose={onClose} title="تثبيت تطبيق ولاد وبنات الأمير" maxWidth="max-w-md">
      <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
        <p className="text-[var(--text-primary)] font-medium">
          يمكنك تثبيت تطبيق كنيسة الملاك ميخائيل والأمير تادرس الشطبي مباشرة على هاتفك:
        </p>
        <ul className="space-y-2.5 text-xs">
          <li className="surface-elevated rounded-xl p-3">
            <strong className="text-[var(--text-primary)] block mb-1">هواتف أندرويد:</strong>
            افتح الثلاث نقاط في أعلى الشاشة، ثم اضغط <strong>تثبيت التطبيق</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.
          </li>
          <li className="surface-elevated rounded-xl p-3">
            <strong className="text-[var(--text-primary)] block mb-1">هواتف آيفون:</strong>
            اضغط زر المشاركة أسفل الشاشة، ثم اختر <strong>إضافة إلى الشاشة الرئيسية</strong>.
          </li>
          <li className="surface-elevated rounded-xl p-3">
            <strong className="text-[var(--text-primary)] block mb-1">الكمبيوتر:</strong>
            اضغط أيقونة التثبيت الصغيرة بجانب عنوان الصفحة بالأعلى.
          </li>
        </ul>
        <div className="flex justify-end pt-2">
          <Button variant="primary" onClick={onClose}>حسناً</Button>
        </div>
      </div>
    </Modal>
  );
}

export function PWAInstallBanner() {
  const { canPromptInstall, isInstalled, isIOS, isMobile, bannerDismissed, dismissBanner, install } =
    usePWAInstall();
  const [iosOpen, setIosOpen] = useState(false);

  // Show automatically on mobile devices or whenever browser offers native install prompt
  const shouldShow = !isInstalled && !bannerDismissed && (canPromptInstall || isMobile);
  if (!shouldShow) return null;

  const handleInstall = async () => {
    if (canPromptInstall) {
      await install();
      return;
    }
    setIosOpen(true);
  };

  return (
    <>
      <div
        dir="rtl"
        className="fixed bottom-3 right-3 left-3 sm:right-auto sm:left-4 sm:max-w-sm z-40 rounded-2xl bg-[#0f172a]/95 backdrop-blur-md border border-blue-400/35 shadow-2xl p-3.5 flex items-center gap-3 no-print"
      >
        <img
          src="/pwa-192x192.png"
          alt="أيقونة إدارة خدمة الكنيسة"
          className="w-11 h-11 rounded-xl shrink-0 border border-white/10"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-white truncate">ثبّت تطبيق خدمة الكنيسة</p>
          <p className="text-[11px] text-slate-300 truncate">
            {canPromptInstall ? 'دخول أسرع من شاشة هاتفك الرئيسية' : 'أضفه لشاشة هاتفك الرئيسية بضغطة واحدة'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleInstall}
          className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
        >
          تثبيت
        </button>
        <button
          type="button"
          onClick={dismissBanner}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <InstallHelpModal open={iosOpen} onClose={() => setIosOpen(false)} isIOS={isIOS} />
    </>
  );
}

export function OfflineIndicator() {
  const { isOnline } = usePWAInstall();
  if (isOnline) return null;

  return (
    <div
      dir="rtl"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold shadow-xl flex items-center gap-2 no-print"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>أنت غير متصل بالإنترنت — يتم عرض النسخة المحفوظة مؤقتاً</span>
    </div>
  );
}
