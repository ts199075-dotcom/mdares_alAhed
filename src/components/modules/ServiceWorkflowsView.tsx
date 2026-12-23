import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarX2,
  Check,
  ExternalLink,
  HeartHandshake,
  Megaphone,
  MessageSquare,
  Plus,
  X,
} from 'lucide-react';
import {
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  Select,
  StatusText,
  Textarea,
  useToast,
} from '../ui/Primitives';
import {
  decideAbsenceRequest,
  fetchPreparationComments,
  reviewPreparation,
  saveAnnouncement,
  saveFollowUp,
  savePreparation,
  submitAbsenceRequest,
} from '../../lib/db';
import { formatArabicDate, getTodayISO, hasPermission, safeExternalUrl } from '../../lib/helpers';
import type {
  AbsenceRequest,
  Announcement,
  FollowUpRecord,
  Preparation,
  PreparationComment,
  ServiceClass,
  ServiceId,
  Student,
  UserProfile,
} from '../../types';

export function PreparationsView({
  user,
  serviceId,
  preparations,
  classes,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  preparations: Preparation[];
  classes: ServiceClass[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [reviewing, setReviewing] = useState<Preparation | null>(null);
  const [comments, setComments] = useState<PreparationComment[]>([]);
  const [feedback, setFeedback] = useState('');
  const [form, setForm] = useState({
    title: '',
    classId: classes[0]?.id || '',
    serviceDate: getTodayISO(),
    content: '',
    notes: '',
    attachmentUrl: '',
    attachmentName: '',
  });

  const canReview = hasPermission(user, 'review_preparations') || user.role === 'admin';
  const classMap = new Map(classes.map((c) => [c.id, c.nameAr]));

  useEffect(() => {
    if (reviewing) {
      void fetchPreparationComments(reviewing.id).then(setComments);
      setFeedback(reviewing.feedback || '');
    }
  }, [reviewing]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const safeUrl = safeExternalUrl(form.attachmentUrl);
      await savePreparation(
        {
          serviceId,
          servantUid: user.uid,
          servantName: user.displayName,
          classId: form.classId || 'general',
          title: form.title,
          serviceDate: form.serviceDate,
          content: form.content,
          notes: form.notes,
          attachments: safeUrl
            ? [
                {
                  name: form.attachmentName || 'مرفق التحضير',
                  url: safeUrl,
                  type: safeUrl.toLowerCase().endsWith('.pdf') ? 'pdf' : 'file',
                },
              ]
            : [],
        },
        user
      );
      showToast('تم إرسال التحضير الأسبوعي للمراجعة');
      setModalOpen(false);
      setForm({ title: '', classId: classes[0]?.id || '', serviceDate: getTodayISO(), content: '', notes: '', attachmentUrl: '', attachmentName: '' });
      await onRefresh();
    } catch {
      showToast('تعذر إرسال التحضير', 'error');
    }
  };

  const handleReview = async (status: Preparation['status']) => {
    if (!reviewing) return;
    try {
      await reviewPreparation(reviewing, status, feedback, user);
      showToast('تم تحديث حالة التحضير وإشعار الخادم');
      setReviewing(null);
      await onRefresh();
    } catch {
      showToast('تعذر تحديث الحالة', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="التحضيرات الأسبوعية"
        subtitle="رفع ومراجعة تحضيرات الدروس مع سجل التعليقات والملاحظات"
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>رفع تحضير جديد</span>
          </Button>
        }
      />

      {preparations.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="لا توجد تحضيرات مرفوعة بعد"
          description="يمكن للخدام رفع تحضيراتهم الأسبوعية وإرفاق روابط الملفات والصور للمراجعة."
          action={<Button onClick={() => setModalOpen(true)}>رفع أول تحضير</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {preparations.map((p) => (
            <div key={p.id} className="surface-card rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base">{p.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {p.servantName} · {classMap.get(p.classId) || 'فصل عام'} · {p.serviceDate}
                  </p>
                </div>
                <StatusText status={p.status} />
              </div>
              <p className="text-sm text-[var(--text-secondary)] line-clamp-2">{p.content}</p>
              <div className="pt-2 mt-auto flex items-center justify-between border-t border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-muted)]">
                  المرفقات: {p.attachments?.length || 0}
                </span>
                <Button size="sm" variant="secondary" onClick={() => setReviewing(p)}>
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{canReview ? 'مراجعة وتعليق' : 'التفاصيل'}</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="تقديم تحضير أسبوعي">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="عنوان الدرس" required>
              <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="تاريخ الخدمة" required>
              <Input type="date" required value={form.serviceDate} onChange={(e) => setForm({ ...form, serviceDate: e.target.value })} />
            </Field>
            <Field label="الفصل">
              <Select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>
                <option value="general">عام</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}
              </Select>
            </Field>
            <Field label="رابط ملف PDF أو صورة (اختياري)">
              <Input value={form.attachmentUrl} onChange={(e) => setForm({ ...form, attachmentUrl: e.target.value })} placeholder="https://..." dir="ltr" className="text-right" />
            </Field>
          </div>
          <Field label="محتوى التحضير والأفكار الرئيسية" required>
            <Textarea required rows={5} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          </Field>
          <Field label="ملاحظات إضافية">
            <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
            <Button type="submit">إرسال التحضير</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(reviewing)} onClose={() => setReviewing(null)} title={reviewing?.title || ''}>
        {reviewing && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>{reviewing.servantName} · {reviewing.serviceDate}</span>
              <StatusText status={reviewing.status} />
            </div>
            <div className="surface-elevated rounded-xl p-4 text-sm whitespace-pre-wrap leading-relaxed">
              {reviewing.content}
            </div>
            {reviewing.attachments?.length > 0 && (
              <div className="space-y-1">
                {reviewing.attachments.map((att, i) => {
                  const href = safeExternalUrl(att.url);
                  return href ? (
                    <a
                      key={i}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs text-[var(--accent-text)] hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{att.name}</span>
                    </a>
                  ) : null;
                })}
              </div>
            )}
            {comments.length > 0 && (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <h4 className="text-xs font-bold text-[var(--text-secondary)]">سجل التعليقات والمراجعة</h4>
                {comments.map((c) => (
                  <div key={c.id} className="surface-elevated rounded-lg p-2.5 text-xs">
                    <span className="font-semibold">{c.authorName}: </span>
                    <span className="text-[var(--text-secondary)]">{c.message}</span>
                  </div>
                ))}
              </div>
            )}
            {canReview && (
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <Field label="تعليق / ملاحظات أمين الخدمة">
                  <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                </Field>
                <div className="flex flex-wrap justify-end gap-2">
                  <Button size="sm" variant="danger" onClick={() => handleReview('requires_changes')}>
                    طلب تعديلات
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => handleReview('under_review')}>
                    تحت المراجعة
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => handleReview('approved')}>
                    <Check className="w-4 h-4" />
                    <span>اعتماد التحضير</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export function AbsencesView({
  user,
  serviceId,
  absences,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  absences: AbsenceRequest[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [deciding, setDeciding] = useState<AbsenceRequest | null>(null);
  const [comment, setComment] = useState('');
  const [form, setForm] = useState({ requestedDate: getTodayISO(), reason: '', explanation: '' });
  const canDecide = hasPermission(user, 'manage_absences') || user.role === 'admin';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitAbsenceRequest(
        {
          serviceId,
          servantUid: user.uid,
          servantName: user.displayName,
          requestedDate: form.requestedDate,
          reason: form.reason,
          explanation: form.explanation,
        },
        user
      );
      showToast('تم إرسال طلب الاعتذار بنجاح');
      setModalOpen(false);
      setForm({ requestedDate: getTodayISO(), reason: '', explanation: '' });
      await onRefresh();
    } catch {
      showToast('تعذر إرسال الطلب', 'error');
    }
  };

  const handleDecision = async (status: AbsenceRequest['status']) => {
    if (!deciding) return;
    try {
      await decideAbsenceRequest(deciding, status, comment, user);
      showToast('تم تسجيل القرار وإشعار الخادم');
      setDeciding(null);
      setComment('');
      await onRefresh();
    } catch {
      showToast('تعذر تنفيذ القرار', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="طلبات الاعتذار عن الخدمة"
        subtitle="إدارة أعذار الغياب مع إشعار فوري بالقرار"
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>تقديم اعتذار</span>
          </Button>
        }
      />

      {absences.length === 0 ? (
        <EmptyState
          icon={<CalendarX2 className="w-6 h-6" />}
          title="لا توجد طلبات اعتذار"
          description="ستظهر هنا طلبات الاعتذار المقدمة من فريق الخدمة."
        />
      ) : (
        <div className="space-y-3">
          {absences.map((a) => (
            <div key={a.id} className="surface-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="font-bold text-sm">{a.servantName}</span>
                  <StatusText status={a.status} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  التاريخ: {formatArabicDate(a.requestedDate)} · السبب: {a.reason}
                </p>
                {a.adminComment && (
                  <p className="text-xs text-[var(--accent-text)]">رد الإدارة: {a.adminComment}</p>
                )}
              </div>
              {canDecide && a.status === 'pending' && (
                <Button size="sm" variant="secondary" onClick={() => setDeciding(a)}>
                  اتخاذ قرار
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="تقديم طلب اعتذار" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="تاريخ الغياب المطلوب" required>
            <Input type="date" required value={form.requestedDate} onChange={(e) => setForm({ ...form, requestedDate: e.target.value })} />
          </Field>
          <Field label="السبب" required>
            <Input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </Field>
          <Field label="توضيح إضافي">
            <Textarea value={form.explanation} onChange={(e) => setForm({ ...form, explanation: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
            <Button type="submit">إرسال الطلب</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deciding)} onClose={() => setDeciding(null)} title="مراجعة طلب الاعتذار" maxWidth="max-w-md">
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            {deciding?.servantName} — {deciding?.reason}
          </p>
          <Field label="تعليق / ملاحظة">
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="danger" onClick={() => handleDecision('rejected')}>
              <X className="w-4 h-4" />
              <span>رفض</span>
            </Button>
            <Button size="sm" variant="secondary" onClick={() => handleDecision('info_requested')}>
              طلب توضيح
            </Button>
            <Button size="sm" variant="primary" onClick={() => handleDecision('approved')}>
              <Check className="w-4 h-4" />
              <span>قبول</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function AnnouncementsView({
  user,
  serviceId,
  announcements,
  classes,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  announcements: Announcement[];
  classes: ServiceClass[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const canCreate = hasPermission(user, 'manage_announcements') || user.role === 'admin';
  const [form, setForm] = useState({
    title: '',
    body: '',
    targetAudience: 'all' as Announcement['targetAudience'],
    targetClassId: '',
    status: 'published' as Announcement['status'],
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveAnnouncement(
        {
          ...form,
          serviceId,
          createdBy: user.uid,
          authorName: user.displayName,
        },
        user
      );
      showToast('تم نشر الإعلان بنجاح');
      setModalOpen(false);
      setForm({ title: '', body: '', targetAudience: 'all', targetClassId: '', status: 'published' });
      await onRefresh();
    } catch {
      showToast('تعذر نشر الإعلان', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="إعلانات الخدمة"
        subtitle="منشورات داخلية معزولة تماماً داخل بيئة الخدمة"
        action={
          canCreate ? (
            <Button onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>إعلان جديد</span>
            </Button>
          ) : undefined
        }
      />

      {announcements.length === 0 ? (
        <EmptyState
          icon={<Megaphone className="w-6 h-6" />}
          title="لا توجد إعلانات حالياً"
          description="يمكن لأمين الخدمة نشر إعلانات عامة أو موجهة لفصل أو فئة محددة."
          action={canCreate ? <Button onClick={() => setModalOpen(true)}>نشر أول إعلان</Button> : undefined}
        />
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <article key={a.id} className="surface-card rounded-2xl p-6 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-bold">{a.title}</h3>
                <StatusText status={a.status} />
              </div>
              <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                {a.body}
              </p>
              <p className="text-xs text-[var(--text-muted)] pt-2">
                {a.authorName} · {formatArabicDate(a.createdAt)} · الفئة:{' '}
                {a.targetAudience === 'all' ? 'الجميع' : a.targetAudience === 'servants' ? 'الخدام' : a.targetAudience === 'students' ? 'المخدومين' : 'فصل محدد'}
              </p>
            </article>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="إنشاء إعلان جديد">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="عنوان الإعلان" required>
            <Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="الجمهور المستهدف">
              <Select value={form.targetAudience} onChange={(e) => setForm({ ...form, targetAudience: e.target.value as Announcement['targetAudience'] })}>
                <option value="all">الجميع</option>
                <option value="servants">الخدام فقط</option>
                <option value="students">المخدومين فقط</option>
                <option value="class">فصل محدد</option>
              </Select>
            </Field>
            {form.targetAudience === 'class' && (
              <Field label="اختر الفصل">
                <Select value={form.targetClassId} onChange={(e) => setForm({ ...form, targetClassId: e.target.value })}>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.nameAr}</option>)}
                </Select>
              </Field>
            )}
          </div>
          <Field label="نص الإعلان" required>
            <Textarea required rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
            <Button type="submit">نشر الإعلان</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function FollowUpsView({
  user,
  serviceId,
  students,
  followUps,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  students: Student[];
  followUps: FollowUpRecord[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    studentId: students[0]?.id || '',
    type: 'visit' as FollowUpRecord['type'],
    followUpDate: getTodayISO(),
    summary: '',
    isConfidential: true,
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === form.studentId);
    if (!stu) return;
    try {
      await saveFollowUp(
        {
          serviceId,
          studentId: stu.id,
          studentName: stu.fullNameAr,
          type: form.type,
          followUpDate: form.followUpDate,
          summary: form.summary,
          isConfidential: form.isConfidential,
          createdBy: user.uid,
          authorName: user.displayName,
        },
        user
      );
      showToast('تم حفظ ملاحظة الافتقاد بأمان');
      setModalOpen(false);
      setForm({ ...form, summary: '' });
      await onRefresh();
    } catch {
      showToast('تعذر حفظ الملاحظة', 'error');
    }
  };

  const typeLabels: Record<FollowUpRecord['type'], string> = {
    visit: 'زيارة منزلية',
    call: 'اتصال هاتفي',
    parent: 'تواصل مع ولي الأمر',
    absence: 'افتقاد غياب',
    note: 'ملاحظة رعوية',
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="الافتقاد والرعاية الرعوية"
        subtitle="ملاحظات سرية لا تظهر إطلاقاً للمخدومين أو لغير المصرح لهم"
        action={
          <Button onClick={() => setModalOpen(true)} disabled={students.length === 0}>
            <Plus className="w-4 h-4" />
            <span>تسجيل متابعة</span>
          </Button>
        }
      />

      {followUps.length === 0 ? (
        <EmptyState
          icon={<HeartHandshake className="w-6 h-6" />}
          title="لا توجد سجلات افتقاد بعد"
          description="وثّق الزيارات والاتصالات ومتابعة الغياب بأمان تام."
        />
      ) : (
        <div className="space-y-3">
          {followUps.map((f) => (
            <div key={f.id} className="surface-card rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold text-sm">{f.studentName}</h3>
                <span className="text-xs text-[var(--accent-text)]">{typeLabels[f.type]}</span>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">{f.summary}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {f.authorName} · {f.followUpDate}
                {f.isConfidential ? ' · سري' : ''}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="تسجيل افتقاد جديد" maxWidth="max-w-md">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label="المخدوم" required>
            <Select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullNameAr}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="نوع المتابعة">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as FollowUpRecord['type'] })}>
                {Object.entries(typeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="التاريخ">
              <Input type="date" value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} />
            </Field>
          </div>
          <Field label="التفاصيل" required>
            <Textarea required value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
            <Button type="submit">حفظ</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
