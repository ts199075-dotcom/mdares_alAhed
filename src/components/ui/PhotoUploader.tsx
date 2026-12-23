import React, { useRef, useState } from 'react';
import { Camera, Link2, Loader2, Trash2, Upload } from 'lucide-react';
import { compressImageToDataUrl, isSafeImageUrl } from '../../lib/helpers';
import { Avatar, Input, useToast } from './Primitives';

interface PhotoUploaderProps {
  name: string;
  value?: string;
  onChange: (nextUrl: string) => void;
  label?: string;
  size?: 'lg' | 'xl';
  hint?: string;
  disabled?: boolean;
}

export function PhotoUploader({
  name,
  value = '',
  onChange,
  label = 'صورة البروفايل',
  size = 'xl',
  hint = 'يدعم الصور من الكاميرا أو المعرض (يتم ضغطها تلقائياً لسرعة الحفظ)',
  disabled = false,
}: PhotoUploaderProps) {
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const hasValidPhoto = isSafeImageUrl(value);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('برجاء اختيار ملف صورة فقط (JPG / PNG / WebP)', 'error');
      e.target.value = '';
      return;
    }
    setProcessing(true);
    try {
      const compressed = await compressImageToDataUrl(file, 420, 0.72);
      onChange(compressed);
      showToast('تم تجهيز الصورة بنجاح', 'success');
    } catch {
      showToast('تعذر معالجة الصورة المختارة، جرّب صورة أخرى', 'error');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="surface-elevated rounded-2xl p-4 border border-[var(--border-subtle)] space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="relative w-fit shrink-0">
          <Avatar name={name || '؟'} src={value} size={size} />
          <button
            type="button"
            disabled={disabled || processing}
            onClick={() => inputRef.current?.click()}
            className="absolute -bottom-1 -left-1 w-8 h-8 rounded-full bg-[var(--accent)] text-white border-2 border-[var(--surface)] flex items-center justify-center hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
            title="تغيير الصورة"
            aria-label="تغيير الصورة"
          >
            {processing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Camera className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">{label}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{hint}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              disabled={disabled || processing}
              onChange={handleFileChange}
            />
            <button
              type="button"
              disabled={disabled || processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent)] hover:brightness-110 text-white text-xs font-medium transition-all cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{processing ? 'جاري الضغط...' : hasValidPhoto ? 'تغيير الصورة' : 'رفع صورة'}</span>
            </button>
            <button
              type="button"
              disabled={disabled || processing}
              onClick={() => setShowUrlInput((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>رابط صورة</span>
            </button>
            {value && (
              <button
                type="button"
                disabled={disabled || processing}
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 text-xs font-medium transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>إزالة</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {showUrlInput && (
        <div className="pt-2 border-t border-[var(--border-subtle)]">
          <Input
            type="url"
            value={value.startsWith('data:') ? '' : value}
            onChange={(e) => onChange(e.target.value.trim())}
            placeholder="https://example.com/photo.jpg"
            dir="ltr"
            className="text-right text-xs"
          />
        </div>
      )}
    </div>
  );
}
