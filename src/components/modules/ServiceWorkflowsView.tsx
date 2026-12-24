import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarX2,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  HeartHandshake,
  Image as ImageIcon,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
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
  Textarea,
  useToast,
} from '../ui/Primitives';
import { PreparationUploadModal } from '../ui/PreparationUploadModal';
import {
  decideAbsenceRequest,
  deletePreparation,
  fetchPreparationComments,
  reviewPreparation,
  saveAnnouncement,
  saveFollowUp,
  submitAbsenceRequest,
  updatePreparationContent,
} from '../../lib/db';
import {
  formatArabicDate,
  formatFileSize,
  formatTimeArabic,
  getCurrentTimeHHMM,
  getTodayISO,
  hasPermission,
  isSafeAttachmentUrl,
  safeExternalUrl,
} from '../../lib/helpers';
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
import { formatDisplayName, getLeaderTitle, getStudentTerm } from '../../types';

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
  const [editMode, setEditMode] = useState(false);
  const [editDraft, setEditDraft] = useState({ title: '', serviceDate: '', content: '', notes: '' });
  const [comments, setComments] = useState<PreparationComment[]>([]);
  const [feedback, setFeedback] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'mine' | Preparation['status']>('all');
  const [confirmDelete, setConfirmDelete] = useState<Preparation | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Strict workflow rule: Admin ONLY reviews/accepts/edits servant-submitted preparations — Admin NEVER uploads new ones!
  const isAdmin = user.role === 'admin';
  const canUpload = !isAdmin && (user.role === 'servant' || hasPermission(user, 'manage_preparations'));
  const canReview = isAdmin || hasPermission(user, 'review_preparations');
  const leaderTitle = getLeaderTitle(serviceId);
  const adminTitle = serviceId === 'boys' ? 'باصون أمين الخدمة' : 'تاسوني أمينة الخدمة';
  const classMap = new Map(classes.map((c) => [c.id, c.nameAr]));

  useEffect(() => {
    if (reviewing) {
      void fetchPreparationComments(reviewing.id).then(setComments);
      setFeedback(reviewing.feedback || '');
      setEditMode(false);
      setEditDraft({
        title: reviewing.title,
        serviceDate: reviewing.serviceDate,
        content: reviewing.content,
        notes: reviewing.notes || '',
      });
    }
  }, [reviewing]);

  const filteredPreparations = useMemo(() => {
    return preparations.filter((p) => {
      if (statusFilter === 'all') return true;
      if (statusFilter === 'mine') return p.servantUid === user.uid;
      return p.status === statusFilter;
    });
  }, [preparations, statusFilter, user.uid]);

  const handleReview = async (status: Preparation['status']) => {
    if (!reviewing) return;
    try {
      await reviewPreparation(reviewing, status, feedback, user);
      showToast(status === 'approved' ? 'تم قبول واعتماد التحضير وإشعار الخادم' : 'تم تحديث حالة التحضير وإشعار الخادم');
      setReviewing(null);
      await onRefresh();
    } catch {
      showToast('تعذر تحديث الحالة', 'error');
    }
  };

  const handleSaveEdit = async (andApprove: boolean) => {
    if (!reviewing) return;
    setSavingEdit(true);
    try {
      await updatePreparationContent(
        reviewing,
        {
          title: editDraft.title,
          content: editDraft.content,
          notes: editDraft.notes,
          serviceDate: editDraft.serviceDate,
          ...(andApprove ? { status: 'approved' as const } : {}),
        },
        user
      );
      showToast(andApprove ? 'تم تعديل التحضير واعتماده بنجاح' : 'تم حفظ التعديلات وإشعار الخادم');
      setReviewing(null);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ التعديلات', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deletePreparation(confirmDelete, user);
      showToast('تم حذف التحضير');
      if (reviewing?.id === confirmDelete.id) setReviewing(null);
      setConfirmDelete(null);
      await onRefresh();
    } catch {
      showToast('تعذر حذف التحضير', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const renderAttachmentLink = (att: Preparation['attachments'][number], idx: number) => {
    const href = isSafeAttachmentUrl(att.url);
    if (!href) return null;
    const isDataUrl = href.startsWith('data:');
    return (
      <a
        key={`${att.name}-${idx}`}
        href={href}
        download={isDataUrl ? att.name : undefined}
        target={isDataUrl ? undefined : '_blank'}
        rel={isDataUrl ? undefined : 'noopener noreferrer'}
        className="inline-flex items-center gap-2 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] px-3 py-1.5 text-xs text-[var(--text-primary)] transition-all duration-200 max-w-full"
      >
        {att.type === 'pdf' ? (
          <FileText className="w-3.5 h-3.5 text-rose-400 shrink-0" />
        ) : att.type === 'image' ? (
          <ImageIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        ) : (
          <ExternalLink className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
        )}
        <span className="truncate max-w-[180px]">{att.name}</span>
        {att.sizeBytes ? (
          <span className="text-[10px] text-[var(--text-muted)] shrink-0">
            ({formatFileSize(att.sizeBytes)})
          </span>
        ) : null}
        {isDataUrl ? (
          <Download className="w-3 h-3 text-[var(--accent-text)] shrink-0" />
        ) : (
          <ExternalLink className="w-3 h-3 text-[var(--accent-text)] shrink-0" />
        )}
      </a>
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="التحضير وملفات PDF"
        subtitle={
          isAdmin
            ? `هنا تصلك التحضيرات وملفات PDF المرفوعة من ${serviceId === 'boys' ? 'الخدام (باصون)' : 'الخادمات (تاسوني)'} فقط — يمكنك المتابعة أو القبول أو التعديل عليها`
            : `ارفع تحضيرك الأسبوعي وأرفق ملفات PDF أو صور الدرس لتصل فوراً إلى ${adminTitle}`
        }
        action={
          canUpload ? (
            <Button onClick={() => setModalOpen(true)}>
              <Upload className="w-4 h-4" />
              <span>رفع تحضير / PDF جديد</span>
            </Button>
          ) : undefined
        }
      />

      {/* Filter Bar */}
      {preparations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: `الكل (${preparations.length})` },
              ...(canUpload
                ? [
                    {
                      id: 'mine',
                      label: `تحضيراتي (${preparations.filter((p) => p.servantUid === user.uid).length})`,
                    },
                  ]
                : []),
              {
                id: 'submitted',
                label: `بانتظار المراجعة (${preparations.filter((p) => p.status === 'submitted' || p.status === 'under_review').length})`,
              },
              {
                id: 'approved',
                label: `معتمد (${preparations.filter((p) => p.status === 'approved').length})`,
              },
              {
                id: 'requires_changes',
                label: `يحتاج تعديل (${preparations.filter((p) => p.status === 'requires_changes').length})`,
              },
            ] as Array<{ id: 'all' | 'mine' | Preparation['status']; label: string }>
          ).map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                  active
                    ? 'bg-[var(--accent)] border-transparent text-white shadow-[0_6px_18px_var(--accent-glow)]'
                    : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      )}

      {filteredPreparations.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title={preparations.length === 0 ? 'لا توجد تحضيرات مرفوعة بعد' : 'لا توجد تحضيرات مطابقة للفلتر'}
          description={
            isAdmin
              ? `بمجرد أن يرفع أي ${leaderTitle} تحضير الدرس أو ملف PDF، سيظهر لك هنا لتقبله أو تعدّله.`
              : `ارفع أول تحضير أسبوعي وأرفق ملف PDF ليصل فوراً إلى ${adminTitle} للمراجعة.`
          }
          action={
            canUpload && preparations.length === 0 ? (
              <Button onClick={() => setModalOpen(true)}>
                <Upload className="w-4 h-4" />
                <span>رفع أول تحضير / PDF</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPreparations.map((p) => {
            const canDeletePrep = isAdmin || (p.servantUid === user.uid && p.status === 'submitted');
            return (
              <div key={p.id} className="surface-card rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-base truncate">{p.title}</h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {formatDisplayName(p.servantName, 'servant', serviceId)} · {classMap.get(p.classId) || 'فصل عام'} · {p.serviceDate}
                    </p>
                  </div>
                  <StatusText status={p.status} />
                </div>
                <p className="text-sm text-[var(--text-secondary)] line-clamp-2">{p.content}</p>
                {p.attachments && p.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {p.attachments.map((att, idx) => renderAttachmentLink(att, idx))}
                  </div>
                )}
                <div className="pt-2 mt-auto flex items-center justify-between gap-2 border-t border-[var(--border-subtle)]">
                  <span className="text-xs text-[var(--text-muted)]">
                    المرفقات: {p.attachments?.length || 0} · نسخة {p.version || 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {canDeletePrep && (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(p)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/12 transition-all duration-200 cursor-pointer"
                        title="حذف التحضير"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setReviewing(p)}>
                      {canReview ? <Edit3 className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                      <span>{canReview ? 'متابعة / قبول / تعديل' : 'التفاصيل'}</span>
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Upload Modal (Servants Only) */}
      {canUpload && (
        <PreparationUploadModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          user={user}
          serviceId={serviceId}
          classes={classes}
          onSubmitted={onRefresh}
        />
      )}

      {/* Review / Accept / Edit Modal */}
      <Modal open={Boolean(reviewing)} onClose={() => setReviewing(null)} title={reviewing?.title || ''}>
        {reviewing && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>إعداد: {formatDisplayName(reviewing.servantName, 'servant', serviceId)} · {reviewing.serviceDate}</span>
              <StatusText status={reviewing.status} />
            </div>

            {editMode && canReview ? (
              <div className="space-y-3 surface-elevated rounded-xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="عنوان الدرس" required>
                    <Input
                      required
                      value={editDraft.title}
                      onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                    />
                  </Field>
                  <Field label="تاريخ الخدمة" required>
                    <Input
                      type="date"
                      required
                      value={editDraft.serviceDate}
                      onChange={(e) => setEditDraft({ ...editDraft, serviceDate: e.target.value })}
                    />
                  </Field>
                </div>
                <Field label="محتوى التحضير" required>
                  <Textarea
                    rows={6}
                    required
                    value={editDraft.content}
                    onChange={(e) => setEditDraft({ ...editDraft, content: e.target.value })}
                  />
                </Field>
                <Field label="ملاحظات">
                  <Input
                    value={editDraft.notes}
                    onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                  />
                </Field>
                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <Button size="sm" variant="ghost" onClick={() => setEditMode(false)}>إلغاء التعديل</Button>
                  <Button size="sm" variant="secondary" disabled={savingEdit} onClick={() => handleSaveEdit(false)}>
                    حفظ التعديلات فقط
                  </Button>
                  <Button size="sm" variant="primary" disabled={savingEdit} onClick={() => handleSaveEdit(true)}>
                    <Check className="w-4 h-4" />
                    <span>حفظ واعتماد التحضير</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="surface-elevated rounded-xl p-4 text-sm whitespace-pre-wrap leading-relaxed">
                {reviewing.content}
              </div>
            )}

            {reviewing.attachments?.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-[var(--text-secondary)]">الملفات والمرفقات (PDF / صور / روابط)</h4>
                <div className="flex flex-wrap gap-2">
                  {reviewing.attachments.map((att, i) => renderAttachmentLink(att, i))}
                </div>
                {reviewing.attachments
                  .filter((att) => att.type === 'image' && isSafeAttachmentUrl(att.url))
                  .map((att, i) => (
                    <img
                      key={`img-${i}`}
                      src={isSafeAttachmentUrl(att.url) || ''}
                      alt={att.name}
                      className="rounded-xl border border-[var(--border-subtle)] max-h-64 object-contain bg-black/20"
                    />
                  ))}
              </div>
            )}

            {comments.length > 0 && (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <h4 className="text-xs font-bold text-[var(--text-secondary)]">سجل التعليقات والمراجعة</h4>
                {comments.map((c) => (
                  <div key={c.id} className="surface-elevated rounded-lg p-2.5 text-xs">
                    <span className="font-semibold">{formatDisplayName(c.authorName, c.authorRole, serviceId)}: </span>
                    <span className="text-[var(--text-secondary)]">{c.message}</span>
                  </div>
                ))}
              </div>
            )}

            {canReview && !editMode && (
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <Field label={`تعليق / ملاحظات ${adminTitle}`}>
                  <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                </Field>
                <div className="flex flex-wrap justify-between gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setEditMode(true)}>
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل التحضير</span>
                  </Button>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="danger" onClick={() => handleReview('requires_changes')}>
                      طلب تعديلات
                    </Button>
                    <Button size="sm" variant="primary" onClick={() => handleReview('approved')}>
                      <Check className="w-4 h-4" />
                      <span>قبول واعتماد التحضير</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => !deleting && setConfirmDelete(null)}
        title="تأكيد حذف التحضير"
      >
        {confirmDelete && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              هل أنت متأكد من حذف تحضير <strong className="text-[var(--text-primary)]">{confirmDelete.title}</strong> نهائياً؟
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={deleting} onClick={() => setConfirmDelete(null)}>
                إلغاء
              </Button>
              <Button variant="danger" disabled={deleting} onClick={handleDeleteConfirm}>
                <Trash2 className="w-4 h-4" />
                <span>{deleting ? 'جاري الحذف...' : 'تأكيد الحذف'}</span>
              </Button>
            </div>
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
  classes = [],
  followUps,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  students: Student[];
  classes?: ServiceClass[];
  followUps: FollowUpRecord[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [viewMode, setViewMode] = useState<'students' | 'history'>('students');
  const [statusFilter, setStatusFilter] = useState<'all' | 'done' | 'pending'>('all');
  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    studentId: students[0]?.id || '',
    type: 'visit' as FollowUpRecord['type'],
    followUpDate: getTodayISO(),
    followUpTime: getCurrentTimeHHMM(),
    summary: '',
    isConfidential: true,
  });

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'active'),
    [students]
  );

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nameAr])), [classes]);

  // Map each student to their latest follow-up record (if any)
  const latestFollowUpByStudent = useMemo(() => {
    const map = new Map<string, FollowUpRecord>();
    const sorted = [...followUps].sort((a, b) => {
      const dateCmp = b.followUpDate.localeCompare(a.followUpDate);
      if (dateCmp !== 0) return dateCmp;
      return b.createdAt.localeCompare(a.createdAt);
    });
    for (const f of sorted) {
      if (!map.has(f.studentId)) map.set(f.studentId, f);
    }
    return map;
  }, [followUps]);

  const followedUpCount = useMemo(
    () => activeStudents.filter((s) => latestFollowUpByStudent.has(s.id)).length,
    [activeStudents, latestFollowUpByStudent]
  );
  const notFollowedUpCount = activeStudents.length - followedUpCount;
  const coveragePct =
    activeStudents.length > 0 ? Math.round((followedUpCount / activeStudents.length) * 100) : 0;

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeStudents.filter((s) => {
      const done = latestFollowUpByStudent.has(s.id);
      if (statusFilter === 'done' && !done) return false;
      if (statusFilter === 'pending' && done) return false;
      if (classFilter !== 'all' && (s.classId || '') !== classFilter) return false;
      if (q && !s.fullNameAr.toLowerCase().includes(q) && !(s.phone || '').includes(q)) return false;
      return true;
    });
  }, [activeStudents, latestFollowUpByStudent, statusFilter, classFilter, search]);

  const openLogForStudent = (studentId: string) => {
    setForm({
      studentId,
      type: 'visit',
      followUpDate: getTodayISO(),
      followUpTime: getCurrentTimeHHMM(),
      summary: '',
      isConfidential: true,
    });
    setModalOpen(true);
  };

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
          followUpTime: form.followUpTime || getCurrentTimeHHMM(),
          summary: form.summary,
          isConfidential: form.isConfidential,
          createdBy: user.uid,
          authorName: user.displayName,
        },
        user
      );
      showToast(`تم تسجيل افتقاد ${stu.fullNameAr} بنجاح بالتاريخ والساعة`);
      setModalOpen(false);
      setForm({ ...form, summary: '' });
      await onRefresh();
    } catch {
      showToast('تعذر حفظ سجل الافتقاد', 'error');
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
        subtitle={`كل ${getStudentTerm(serviceId, true)} مع حالة الافتقاد، التاريخ والساعة، واسم الخادم اللي افتقد`}
        action={
          <Button
            onClick={() => openLogForStudent(activeStudents[0]?.id || '')}
            disabled={activeStudents.length === 0}
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل افتقاد</span>
          </Button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">إجمالي {getStudentTerm(serviceId, true)}</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums mt-1">{activeStudents.length}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">تم افتقادهم</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-400 mt-1">{followedUpCount}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">لم يُفتقدوا بعد</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-400 mt-1">{notFollowedUpCount}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">نسبة التغطية</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--accent-text)] mt-1">{coveragePct}%</p>
        </div>
      </div>

      {/* View Toggle: All Students Status vs Full History */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setViewMode('students')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              viewMode === 'students' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            قائمة كل {getStudentTerm(serviceId, true)} ({activeStudents.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              viewMode === 'history' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
            }`}
          >
            السجل الكامل للافتقادات ({followUps.length})
          </button>
        </div>
      </div>

      {viewMode === 'students' ? (
        <>
          {/* Filters */}
          <div className="surface-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم أو الهاتف..."
                className="pr-9"
              />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | 'done' | 'pending')}>
              <option value="all">الكل ({activeStudents.length})</option>
              <option value="pending">لم يُفتقد بعد ({notFollowedUpCount})</option>
              <option value="done">تم افتقاده ({followedUpCount})</option>
            </Select>
            <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="all">كل الفصول</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.nameAr}</option>
              ))}
            </Select>
          </div>

          {filteredStudents.length === 0 ? (
            <EmptyState
              icon={<HeartHandshake className="w-6 h-6" />}
              title="لا توجد أسماء مطابقة"
              description="غيّر خيارات البحث أو أضف مخدومين أولاً."
            />
          ) : (
            <div className="space-y-3">
              {filteredStudents.map((stu) => {
                const last = latestFollowUpByStudent.get(stu.id);
                return (
                  <div
                    key={stu.id}
                    className={`surface-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border ${
                      last ? 'border-emerald-500/20' : 'border-amber-500/25'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <Avatar name={stu.fullNameAr} src={stu.photoUrl} size="md" />
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-sm">{stu.fullNameAr}</h3>
                          {last ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                              <UserCheck className="w-3.5 h-3.5" />
                              تم الافتقاد
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                              <UserX className="w-3.5 h-3.5" />
                              لم يُفتقد بعد
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {classMap.get(stu.classId || '') || stu.grade}
                          {stu.phone || stu.parentPhone ? (
                            <span className="mx-1.5 font-mono" dir="ltr">· {stu.phone || stu.parentPhone}</span>
                          ) : null}
                        </p>

                        {last && (
                          <div className="surface-elevated rounded-xl px-3 py-2 text-xs space-y-1 mt-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-[var(--text-secondary)]">
                              <span className="text-[var(--accent-text)] font-semibold">{typeLabels[last.type]}</span>
                              <span>·</span>
                              <span>الخادم: <strong className="text-[var(--text-primary)]">{last.authorName}</strong></span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Clock className="w-3 h-3" />
                                {last.followUpDate} · الساعة {formatTimeArabic(last.followUpTime, last.createdAt)}
                              </span>
                            </div>
                            <p className="text-[var(--text-secondary)]">{last.summary}</p>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 flex justify-end">
                      <Button
                        size="sm"
                        variant={last ? 'secondary' : 'primary'}
                        onClick={() => openLogForStudent(stu.id)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{last ? 'افتقاد جديد' : 'تسجيل افتقاد'}</span>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : followUps.length === 0 ? (
        <EmptyState
          icon={<HeartHandshake className="w-6 h-6" />}
          title="لا توجد سجلات افتقاد بعد"
          description="وثّق الزيارات والاتصالات ومتابعة الغياب بالتاريخ والساعة."
        />
      ) : (
        <div className="space-y-3">
          {followUps.map((f) => (
            <div key={f.id} className="surface-card rounded-2xl p-5 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold text-sm">{f.studentName}</h3>
                <span className="text-xs text-[var(--accent-text)] font-medium">{typeLabels[f.type]}</span>
              </div>
              <p className="text-sm text-[var(--text-secondary)]">{f.summary}</p>
              <p className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                <span>الخادم: <strong className="text-[var(--text-primary)]">{f.authorName}</strong></span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="w-3 h-3" />
                  {f.followUpDate} · الساعة {formatTimeArabic(f.followUpTime, f.createdAt)}
                </span>
                {f.isConfidential ? <span>· سري</span> : null}
              </p>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="تسجيل افتقاد بالتاريخ والساعة" maxWidth="max-w-md">
        <form onSubmit={handleSave} className="space-y-4">
          <Field label={getStudentTerm(serviceId)} required>
            <Select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              {activeStudents.map((s) => <option key={s.id} value={s.id}>{s.fullNameAr}</option>)}
            </Select>
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="نوع المتابعة">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as FollowUpRecord['type'] })}>
                {Object.entries(typeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="التاريخ" required>
              <Input type="date" required value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} />
            </Field>
            <Field label="الساعة" required>
              <Input type="time" required value={form.followUpTime} onChange={(e) => setForm({ ...form, followUpTime: e.target.value })} />
            </Field>
          </div>
          <p className="text-xs text-[var(--accent-text)]">
            سيتم تسجيل الافتقاد باسم الخادم: <strong>{user.displayName}</strong>
          </p>
          <Field label="تفاصيل الافتقاد" required>
            <Textarea
              required
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="مثال: تم الاطمئنان عليه وحالته بخير وسيحضر الجمعة القادمة..."
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
            <Button type="submit">حفظ الافتقاد</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
