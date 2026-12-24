import React, { useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Link2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { Button, Field, Input, Modal, Select, Textarea, useToast } from './Primitives';
import { savePreparation } from '../../lib/db';
import {
  compressImageToDataUrl,
  formatFileSize,
  getTodayISO,
  readFileAsDataUrl,
  safeExternalUrl,
} from '../../lib/helpers';
import type {
  PreparationAttachment,
  ServiceClass,
  ServiceId,
  UserProfile,
} from '../../types';
import { getLeaderTitle } from '../../types';

const MAX_PDF_BYTES = 700 * 1024; // ~700 KB raw so base64 stays safely under Firestore 1 MB doc limit
const MAX_TOTAL_DATA_BYTES = 760 * 1024;

interface PreparationUploadModalProps {
  open: boolean;
  onClose: () => void;
  user: UserProfile;
  serviceId: ServiceId;
  classes: ServiceClass[];
  onSubmitted: () => Promise<void>;
}

export function PreparationUploadModal({
  open,
  onClose,
  user,
  serviceId,
  classes,
  onSubmitted,
}: PreparationUploadModalProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const [processingFile, setProcessingFile] = useState(false);
  const [attachments, setAttachments] = useState<PreparationAttachment[]>([]);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkName, setLinkName] = useState('');
  const [form, setForm] = useState({
    title: '',
    classId: classes[0]?.id || 'general',
    serviceDate: getTodayISO(),
    content: '',
    notes: '',
  });

  const leaderTitle = getLeaderTitle(serviceId);
  const adminLabel = serviceId === 'boys' ? 'أمين الخدمة (باصون)' : 'أمينة الخدمة (تاسوني)';

  const resetAll = () => {
    setForm({
      title: '',
      classId: classes[0]?.id || 'general',
      serviceDate: getTodayISO(),
      content: '',
      notes: '',
    });
    setAttachments([]);
    setLinkUrl('');
    setLinkName('');
  };

  const totalInlineBytes = attachments.reduce(
    (sum, att) => sum + (att.url.startsWith('data:') ? att.url.length : 0),
    0
  );

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setProcessingFile(true);
    try {
      const nextItems: PreparationAttachment[] = [];
      let runningBytes = totalInlineBytes;

      for (const file of files) {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const isImage = file.type.startsWith('image/');

        if (!isPdf && !isImage) {
          showToast(`الملف "${file.name}" غير مدعوم. ارفع PDF أو صورة، أو أضف رابط Google Drive.`, 'error');
          continue;
        }

        if (isPdf) {
          if (file.size > MAX_PDF_BYTES) {
            showToast(
              `حجم ملف "${file.name}" أكبر من 700 كيلوبايت. يمكنك رفعه على Google Drive ووضع الرابط بالأسفل.`,
              'error'
            );
            continue;
          }
          const dataUrl = await readFileAsDataUrl(file);
          if (runningBytes + dataUrl.length > MAX_TOTAL_DATA_BYTES) {
            showToast('المرفقات المرفوعة مباشرة وصلت للحد الأقصى للدرس. أضف الباقي كرابط خارجي.', 'error');
            break;
          }
          runningBytes += dataUrl.length;
          nextItems.push({
            name: file.name,
            url: dataUrl,
            type: 'pdf',
            sizeBytes: file.size,
          });
        } else if (isImage) {
          const dataUrl = await compressImageToDataUrl(file, 960, 0.7);
          const approxBytes = Math.round((dataUrl.length * 3) / 4);
          if (runningBytes + dataUrl.length > MAX_TOTAL_DATA_BYTES) {
            showToast('المرفقات المرفوعة مباشرة وصلت للحد الأقصى للدرس. أضف الباقي كرابط خارجي.', 'error');
            break;
          }
          runningBytes += dataUrl.length;
          nextItems.push({
            name: file.name,
            url: dataUrl,
            type: 'image',
            sizeBytes: approxBytes,
          });
        }
      }

      if (nextItems.length > 0) {
        setAttachments((prev) => [...prev, ...nextItems]);
        showToast(`تم تجهيز ${nextItems.length} مرفق بنجاح`);
      }
    } catch {
      showToast('تعذر قراءة الملف، جرّب ملفاً آخر', 'error');
    } finally {
      setProcessingFile(false);
    }
  };

  const handleAddLink = () => {
    const safeUrl = safeExternalUrl(linkUrl);
    if (!safeUrl) {
      showToast('أدخل رابطاً صحيحاً يبدأ بـ https:// (مثل Google Drive أو YouTube)', 'error');
      return;
    }
    const lower = safeUrl.toLowerCase();
    const inferredType: PreparationAttachment['type'] = lower.includes('.pdf')
      ? 'pdf'
      : /\.(png|jpg|jpeg|webp)$/i.test(lower)
        ? 'image'
        : 'file';

    setAttachments((prev) => [
      ...prev,
      {
        name: linkName.trim() || (inferredType === 'pdf' ? 'ملف PDF للدرس' : 'مرفق رابط خارجي'),
        url: safeUrl,
        type: inferredType,
      },
    ]);
    setLinkUrl('');
    setLinkName('');
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      showToast('أدخل عنوان الدرس ومحتوى التحضير', 'error');
      return;
    }
    setSubmitting(true);
    try {
      let finalAttachments = [...attachments];
      if (linkUrl.trim()) {
        const safeUrl = safeExternalUrl(linkUrl);
        if (safeUrl) {
          finalAttachments.push({
            name: linkName.trim() || 'مرفق التحضير',
            url: safeUrl,
            type: safeUrl.toLowerCase().includes('.pdf') ? 'pdf' : 'file',
          });
        }
      }

      await savePreparation(
        {
          serviceId,
          servantUid: user.uid,
          servantName: user.displayName,
          classId: form.classId || 'general',
          title: form.title.trim(),
          serviceDate: form.serviceDate,
          content: form.content.trim(),
          notes: form.notes.trim(),
          attachments: finalAttachments,
        },
        user
      );
      showToast(`تم إرسال التحضير والملفات إلى ${adminLabel} بنجاح`);
      resetAll();
      onClose();
      await onSubmitted();
    } catch {
      showToast('تعذر إرسال التحضير، حاول تقليل حجم الملف أو استخدام رابط خارجي', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !submitting && onClose()}
      title={`تقديم تحضير أسبوعي وإرسال PDF إلى ${leaderTitle}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="عنوان الدرس" required>
            <Input
              required
              placeholder="مثال: المحبة والعطاء في الخدمة"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label="تاريخ الخدمة" required>
            <Input
              type="date"
              required
              value={form.serviceDate}
              onChange={(e) => setForm({ ...form, serviceDate: e.target.value })}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="الفصل">
              <Select
                value={form.classId}
                onChange={(e) => setForm({ ...form, classId: e.target.value })}
              >
                <option value="general">عام (لكل الفصول)</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>

        <Field label="محتوى التحضير والأفكار الرئيسية" required>
          <Textarea
            required
            rows={4}
            placeholder="اكتب الآية الذهبية، الفكرة الرئيسية، فقرات الدرس، والأسئلة..."
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
          />
        </Field>

        {/* Direct PDF & Image Upload Area */}
        <div className="space-y-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)]/60 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold flex items-center gap-2">
                <FileText className="w-4 h-4 text-[var(--accent-text)]" />
                <span>إرفاق ملف PDF أو صور الدرس</span>
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                ارفع ملف PDF مباشرة من جهازك (حتى 700 كيلوبايت) أو صور للتحضير، أو أضف رابط Google Drive للملفات الأكبر.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/*"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={processingFile}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              <span>{processingFile ? 'جاري التجهيز...' : 'اختيار PDF / صورة'}</span>
            </Button>
          </div>

          {/* External Link Input */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <div className="sm:col-span-5">
              <Input
                value={linkName}
                onChange={(e) => setLinkName(e.target.value)}
                placeholder="اسم المرفق (اختياري)"
              />
            </div>
            <div className="sm:col-span-5">
              <Input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="أو رابط PDF / Drive (https://...)"
                dir="ltr"
                className="text-right"
              />
            </div>
            <div className="sm:col-span-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="w-full h-11 border border-[var(--border-subtle)]"
                onClick={handleAddLink}
              >
                <Plus className="w-4 h-4" />
                <span>إضافة</span>
              </Button>
            </div>
          </div>

          {/* Attached Files List */}
          {attachments.length > 0 && (
            <div className="space-y-2 pt-2">
              {attachments.map((att, idx) => (
                <div
                  key={`${att.name}-${idx}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {att.type === 'pdf' ? (
                      <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : att.type === 'image' ? (
                      <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Link2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{att.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {att.type === 'pdf' ? 'ملف PDF' : att.type === 'image' ? 'صورة' : 'رابط خارجي'}
                        {att.sizeBytes ? ` · ${formatFileSize(att.sizeBytes)}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    title="إزالة المرفق"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <Field label="ملاحظات إضافية">
          <Input
            placeholder="احتياجات للدرس، وسيلة إيضاح، أو رسالة لأمين الخدمة..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </Field>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            إلغاء
          </Button>
          <Button type="submit" disabled={submitting || processingFile}>
            <Upload className="w-4 h-4" />
            <span>{submitting ? 'جاري الإرسال...' : `إرسال التحضير إلى ${leaderTitle}`}</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
