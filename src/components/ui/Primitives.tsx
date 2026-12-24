import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { isSafeImageUrl } from '../../lib/helpers';

/* ---------- Button ---------- */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const sizes = {
    sm: 'px-3 py-1.5 text-xs min-h-[34px]',
    md: 'px-4 py-2 text-sm min-h-[40px]',
    lg: 'px-6 py-2.5 text-sm min-h-[44px]',
  };
  const variants = {
    primary:
      'bg-[var(--accent)] hover:brightness-110 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_var(--accent-glow)] text-white border border-white/10 shadow-sm active:translate-y-0 active:scale-[0.98]',
    secondary:
      'bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[0_8px_20px_var(--accent-glow)] text-[var(--text-primary)] border border-[var(--border-subtle)] active:translate-y-0 active:scale-[0.98]',
    ghost:
      'bg-transparent hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)] hover:-translate-y-0.5 text-[var(--text-secondary)] border border-transparent hover:border-[var(--border-subtle)] active:translate-y-0 active:scale-[0.98]',
    danger:
      'bg-rose-600/90 hover:bg-rose-500 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(244,63,94,0.35)] text-white border border-rose-400/20 active:translate-y-0 active:scale-[0.98]',
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

/* ---------- Form Fields ---------- */
interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}

export function Field({ label, required, error, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-[var(--text-secondary)]">
        {label}
        {required && <span className="text-rose-400 mr-1">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-rose-400">{error}</p>}
    </div>
  );
}

const inputBase =
  'w-full rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-bright)] focus:outline-none transition-colors min-h-[42px]';

export function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputBase} ${className}`} />;
}

export function Select({ className = '', children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={`${inputBase} cursor-pointer ${className}`}>
      {children}
    </select>
  );
}

export function Textarea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${inputBase} min-h-[88px] resize-y ${className}`} />;
}

/* ---------- Avatar ---------- */
export function Avatar({
  name,
  src,
  size = 'md',
}: {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  const safeSrc = src && isSafeImageUrl(src) ? src.trim() : null;
  const sizes = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-lg',
  };
  const initials = (name || 'م').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('');

  if (safeSrc && !failed) {
    return (
      <img
        src={safeSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizes[size]} rounded-full object-cover border border-[var(--border-subtle)] shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${sizes[size]} rounded-full bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--border-subtle)] flex items-center justify-center font-semibold shrink-0`}
      aria-label={name}
    >
      {initials}
    </div>
  );
}

/* ---------- Section Header ---------- */
export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-[var(--text-secondary)] mt-1">{subtitle}</p>
        )}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

/* ---------- KPI Tile (Option A Dark Premium) ---------- */
export function StatTile({
  label,
  value,
  subtext,
  icon,
  tone = 'accent',
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  tone?: 'accent' | 'emerald' | 'amber' | 'rose';
}) {
  const iconTones = {
    accent: 'bg-[var(--accent-soft)] text-[var(--accent-text)]',
    emerald: 'bg-emerald-500/15 text-emerald-400',
    amber: 'bg-amber-500/15 text-amber-400',
    rose: 'bg-rose-500/15 text-rose-400',
  };
  return (
    <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-4 transition-colors hover:border-[var(--border-strong)]">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--text-secondary)] truncate">{label}</p>
        <p className="text-3xl font-bold text-[var(--text-primary)] font-mono tabular-nums mt-1.5 leading-none">
          {value}
        </p>
        {subtext && (
          <p className="text-xs text-[var(--text-muted)] mt-2 truncate">{subtext}</p>
        )}
      </div>
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${iconTones[tone]}`}>
        {icon}
      </div>
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`surface-card rounded-2xl w-full ${maxWidth} max-h-[90vh] flex flex-col shadow-2xl`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] shrink-0">
          <h3 className="text-lg font-bold text-[var(--text-primary)]">{title}</h3>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto scrollbar-thin">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Empty State ---------- */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="surface-card rounded-2xl p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center">
        {icon}
      </div>
      <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/* ---------- Loading Skeleton ---------- */
export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 rounded-xl bg-[var(--surface-elevated)]" />
      ))}
    </div>
  );
}

/* ---------- Status Text Helper (No Pills!) ---------- */
export function StatusText({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    active: { label: 'نشط', color: 'text-emerald-400' },
    approved: { label: 'معتمد', color: 'text-emerald-400' },
    published: { label: 'منشور', color: 'text-emerald-400' },
    pending: { label: 'قيد المراجعة', color: 'text-amber-400' },
    submitted: { label: 'تم التقديم', color: 'text-blue-400' },
    under_review: { label: 'تحت المراجعة', color: 'text-amber-400' },
    requires_changes: { label: 'يتطلب تعديل', color: 'text-rose-400' },
    info_requested: { label: 'مطلوب توضيح', color: 'text-amber-400' },
    rejected: { label: 'مرفوض', color: 'text-rose-400' },
    suspended: { label: 'موقوف', color: 'text-rose-400' },
    archived: { label: 'مؤرشف', color: 'text-[var(--text-muted)]' },
    draft: { label: 'مسودة', color: 'text-[var(--text-muted)]' },
    scheduled: { label: 'مجدول', color: 'text-blue-400' },
  };
  const info = map[status] || { label: status, color: 'text-[var(--text-secondary)]' };
  return <span className={`text-xs font-semibold whitespace-nowrap ${info.color}`}>{info.label}</span>;
}

/* ---------- Toast Notifications ---------- */
interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

const ToastContext = createContext<{
  showToast: (message: string, type?: ToastItem['type']) => void;
}>({ showToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto surface-elevated rounded-xl px-4 py-3 shadow-xl flex items-center gap-3 border border-[var(--border-strong)]"
          >
            {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
            {t.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />}
            {t.type === 'info' && <Info className="w-5 h-5 text-blue-400 shrink-0" />}
            <span className="text-sm text-[var(--text-primary)] flex-1">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
