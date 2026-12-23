import React, { useState } from 'react';
import { Check, ClipboardList, X } from 'lucide-react';
import {
  Avatar,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  Select,
  StatusText,
  useToast,
} from '../ui/Primitives';
import { calculateAge, formatArabicDate } from '../../lib/helpers';
import { reviewRegistrationRequest } from '../../lib/db';
import type {
  RegistrationRequest,
  ServiceClass,
  UserProfile,
} from '../../types';

interface RegistrationsViewProps {
  user: UserProfile;
  registrations: RegistrationRequest[];
  classes: ServiceClass[];
  onRefresh: () => Promise<void>;
}

export function RegistrationsView({
  user,
  registrations,
  classes,
  onRefresh,
}: RegistrationsViewProps) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'servant'>('all');
  const [selected, setSelected] = useState<RegistrationRequest | null>(null);
  const [classId, setClassId] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [busy, setBusy] = useState(false);

  const visible = registrations.filter((r) => {
    if (filter !== 'all' && r.status !== filter) return false;
    const type = r.applicantType || 'student';
    if (roleFilter !== 'all' && type !== roleFilter) return false;
    return true;
  });

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!selected) return;
    setBusy(true);
    try {
      await reviewRegistrationRequest(selected, decision, reviewNote, user, classId);
      showToast(decision === 'approved' ? 'تم قبول الطلب وتفعيل الحساب بنجاح' : 'تم رفض الطلب');
      setSelected(null);
      setReviewNote('');
      setClassId('');
      await onRefresh();
    } catch {
      showToast('تعذر تنفيذ القرار', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="طلبات تسجيل المخدومين والخدام"
        subtitle="مراجعة واعتماد طلبات الانضمام وتفعيل الحسابات تلقائياً داخل الخدمة"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
              {([
                ['all', 'الكل'],
                ['student', 'المخدومين'],
                ['servant', 'الخدام'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setRoleFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    roleFilter === key
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
              {([
                ['pending', 'معلق'],
                ['approved', 'مقبول'],
                ['rejected', 'مرفوض'],
                ['all', 'الكل'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    filter === key
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="w-6 h-6" />}
          title="لا توجد طلبات في هذا القسم"
          description="عند تسجيل أي مخدوم أو خادم جديد سيظهر هنا فوراً للمراجعة والاعتماد."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((req) => {
            const isServant = req.applicantType === 'servant';
            return (
              <div key={req.id} className="surface-card rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={req.fullNameAr} src={req.photoUrl} size="md" />
                    <div className="min-w-0">
                      <h3 className="font-bold text-base truncate">{req.fullNameAr}</h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {isServant ? 'طلب انضمام خادم' : req.grade} · العمر: {calculateAge(req.birthDate) ?? '—'} سنة
                      </p>
                    </div>
                  </div>
                  <StatusText status={req.status} />
                </div>
                <div className="text-xs text-[var(--text-secondary)] space-y-1">
                  <p>الهاتف: <span className="font-mono" dir="ltr">{req.phone}</span></p>
                  {isServant ? (
                    <p>الكلية / العمل: {req.education || '—'} · المسؤولية: {req.responsibilities || '—'}</p>
                  ) : (
                    <p>ولي الأمر: {req.parentName || '—'} · <span className="font-mono" dir="ltr">{req.parentPhone}</span></p>
                  )}
                  <p>تاريخ الإرسال: {formatArabicDate(req.createdAt)}</p>
                </div>
                {req.status === 'pending' && (
                  <div className="pt-2 mt-auto">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      onClick={() => {
                        setSelected(req);
                        setClassId(req.classId || '');
                        setReviewNote('');
                      }}
                    >
                      مراجعة واتخاذ قرار
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `مراجعة طلب: ${selected.fullNameAr}` : ''}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-[var(--border-subtle)]">
              <Avatar name={selected.fullNameAr} src={selected.photoUrl} size="lg" />
              <div>
                <p className="font-bold text-base">{selected.fullNameAr}</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {selected.applicantType === 'servant' ? 'خادم جديد' : `${selected.grade} · مخدوم جديد`}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-xs text-[var(--text-muted)] block">نوع الطلب</span>{selected.applicantType === 'servant' ? 'خادم جديد' : 'مخدوم جديد'}</div>
              <div><span className="text-xs text-[var(--text-muted)] block">الهاتف</span><span dir="ltr">{selected.phone}</span></div>
              {selected.applicantType === 'servant' ? (
                <>
                  <div><span className="text-xs text-[var(--text-muted)] block">الكلية / العمل</span>{selected.education || '—'}</div>
                  <div><span className="text-xs text-[var(--text-muted)] block">المسؤولية المقترحة</span>{selected.responsibilities || '—'}</div>
                </>
              ) : (
                <>
                  <div><span className="text-xs text-[var(--text-muted)] block">المدرسة</span>{selected.schoolName || '—'}</div>
                  <div><span className="text-xs text-[var(--text-muted)] block">الصف</span>{selected.grade}</div>
                </>
              )}
              <div className="col-span-2"><span className="text-xs text-[var(--text-muted)] block">العنوان</span>{selected.address || '—'}</div>
              {selected.applicantType !== 'servant' && selected.hobbies && (
                <div className="col-span-2"><span className="text-xs text-[var(--text-muted)] block">الهوايات والمواهب</span>{selected.hobbies}</div>
              )}
            </div>
            <Field label="تعيين الفصل عند القبول">
              <Select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">تخصيص لاحقاً</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nameAr}</option>
                ))}
              </Select>
            </Field>
            <Field label="ملاحظة المراجعة (تصل لصاحب الطلب)">
              <Input
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="مثال: أهلاً بك في الخدمة"
              />
            </Field>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="danger" disabled={busy} onClick={() => handleDecision('rejected')}>
                <X className="w-4 h-4" />
                <span>رفض الطلب</span>
              </Button>
              <Button variant="primary" disabled={busy} onClick={() => handleDecision('approved')}>
                <Check className="w-4 h-4" />
                <span>قبول وتفعيل الحساب</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
