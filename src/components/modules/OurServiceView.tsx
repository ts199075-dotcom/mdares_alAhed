import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Heart,
  HeartHandshake,
  Image as ImageIcon,
  Plus,
  Save,
  Shirt,
  Sparkles,
  Trash2,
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
  StatusText,
  Textarea,
  useToast,
} from '../ui/Primitives';
import { deleteAcademicYear, saveAcademicYear, updateAttendanceSessionDetails } from '../../lib/db';
import {
  ARABIC_MONTHS,
  WEEK_LABELS_AR,
  compressImageToDataUrl,
  formatArabicDate,
  formatFileSize,
  formatTimeArabic,
  getWeekOfMonth,
  isSafeAttachmentUrl,
  isSafeImageUrl,
} from '../../lib/helpers';
import type {
  AcademicYear,
  AttendanceRecord,
  AttendanceSession,
  FollowUpRecord,
  Preparation,
  ServiceClass,
  ServiceId,
  Student,
  UserProfile,
} from '../../types';
import { getStudentTerm } from '../../types';

interface OurServiceViewProps {
  user: UserProfile;
  serviceId: ServiceId;
  academicYears: AcademicYear[];
  students: Student[];
  classes: ServiceClass[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  preparations: Preparation[];
  followUps: FollowUpRecord[];
  onOpenAttendanceDate?: (date?: string) => void;
  onRefresh: () => Promise<void>;
}

export function OurServiceView({
  user,
  serviceId,
  academicYears,
  students,
  classes,
  sessions,
  records,
  preparations,
  followUps,
  onOpenAttendanceDate,
  onRefresh,
}: OurServiceViewProps) {
  const { showToast } = useToast();
  const isBoys = serviceId === 'boys';
  const canEdit = user.role === 'admin' || user.role === 'assistant' || user.role === 'servant';
  const canAddYear = user.role === 'admin';

  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const [addYearOpen, setAddYearOpen] = useState(false);
  const [newYearValue, setNewYearValue] = useState(String(new Date().getFullYear()));
  const [confirmDeleteYear, setConfirmDeleteYear] = useState<string | null>(null);
  const [deletingYear, setDeletingYear] = useState(false);

  // Edit day details & photos modal
  const [editDayOpen, setEditDayOpen] = useState(false);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [draftPhotos, setDraftPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingDay, setSavingDay] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nameAr])), [classes]);
  const activeStudents = useMemo(() => students.filter((s) => s.status === 'active'), [students]);

  // Strict per-service years ONLY (never auto-inject a shared year across Boys and Girls!)
  const serviceAcademicYears = useMemo(
    () => academicYears.filter((y) => y.serviceId === serviceId),
    [academicYears, serviceId]
  );

  const years = useMemo(() => {
    const set = new Set<string>();
    for (const y of serviceAcademicYears) {
      const m = y.name.match(/\b(20\d{2})\b/);
      if (m) set.add(m[1]);
      else if (/^\d{4}$/.test(y.name.trim())) set.add(y.name.trim());
    }
    for (const s of sessions) {
      if (s.serviceId === serviceId && /^\d{4}/.test(s.date)) set.add(s.date.slice(0, 4));
    }
    for (const p of preparations) {
      if (p.serviceId === serviceId && /^\d{4}/.test(p.serviceDate)) set.add(p.serviceDate.slice(0, 4));
    }
    for (const f of followUps) {
      if (f.serviceId === serviceId && /^\d{4}/.test(f.followUpDate)) set.add(f.followUpDate.slice(0, 4));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [serviceAcademicYears, sessions, preparations, followUps, serviceId]);

  const getMatchingYearDocs = (yr: string) =>
    serviceAcademicYears.filter((y) => y.name.trim() === yr || y.name.includes(yr));

  const handleConfirmDeleteYear = async () => {
    if (!confirmDeleteYear) return;
    setDeletingYear(true);
    try {
      const docs = getMatchingYearDocs(confirmDeleteYear);
      for (const d of docs) {
        await deleteAcademicYear(d, user);
      }
      showToast(`تم حذف سنة ${confirmDeleteYear} من ${serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'} فقط`);
      setConfirmDeleteYear(null);
      await onRefresh();
    } catch {
      showToast('تعذر حذف السنة، تأكد من الصلاحيات', 'error');
    } finally {
      setDeletingYear(false);
    }
  };

  const handleAddYear = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newYearValue.trim();
    if (!/^\d{4}$/.test(cleaned)) {
      showToast('أدخل سنة صحيحة مكونة من 4 أرقام مثل 2027', 'error');
      return;
    }
    try {
      await saveAcademicYear(
        {
          serviceId,
          name: cleaned,
          isCurrent: cleaned === String(new Date().getFullYear()),
        },
        user
      );
      showToast(`تمت إضافة سنة ${cleaned} إلى خدمتنا`);
      setAddYearOpen(false);
      await onRefresh();
    } catch {
      showToast('تعذر إضافة السنة', 'error');
    }
  };

  // Filtered data helpers
  const sessionsInYear = (yr: string) => sessions.filter((s) => s.date.startsWith(yr));
  const prepsInYear = (yr: string) => preparations.filter((p) => p.serviceDate.startsWith(yr));
  const followUpsInYear = (yr: string) => followUps.filter((f) => f.followUpDate.startsWith(yr));

  const monthKey = (yr: string, m: number) => `${yr}-${String(m).padStart(2, '0')}`;

  const getSessionsInMonth = (yr: string, m: number) => {
    const k = monthKey(yr, m);
    return sessions.filter((s) => s.date.startsWith(k)).sort((a, b) => a.date.localeCompare(b.date));
  };

  const getPrepsInMonth = (yr: string, m: number) => {
    const k = monthKey(yr, m);
    return preparations.filter((p) => p.serviceDate.startsWith(k));
  };

  const getFollowUpsInMonth = (yr: string, m: number) => {
    const k = monthKey(yr, m);
    return followUps.filter((f) => f.followUpDate.startsWith(k));
  };

  const openEditDay = (session: AttendanceSession) => {
    setLessonTitle(session.lessonTitle || '');
    setLessonSummary(session.lessonSummary || '');
    setDraftPhotos(Array.isArray(session.photos) ? session.photos : []);
    setPhotoUrlInput('');
    setEditDayOpen(true);
  };

  const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (draftPhotos.length >= 8) {
      showToast('الحد الأقصى 8 صور لكل يوم خدمة', 'info');
      return;
    }
    setUploadingPhoto(true);
    try {
      const remaining = 8 - draftPhotos.length;
      const toProcess = files.slice(0, remaining);
      const encoded: string[] = [];
      for (const f of toProcess) {
        const dataUrl = await compressImageToDataUrl(f, 820, 0.7);
        encoded.push(dataUrl);
      }
      setDraftPhotos((prev) => [...prev, ...encoded].slice(0, 8));
      showToast(`تم تجهيز ${encoded.length} صورة — اضغط حفظ التعديلات للتأكيد`);
    } catch {
      showToast('تعذر قراءة الصورة المختارة', 'error');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddPhotoUrl = () => {
    const url = photoUrlInput.trim();
    if (!url) return;
    if (!isSafeImageUrl(url)) {
      showToast('أدخل رابط صورة يبدأ بـ https://', 'error');
      return;
    }
    if (draftPhotos.length >= 8) {
      showToast('الحد الأقصى 8 صور لكل يوم خدمة', 'info');
      return;
    }
    setDraftPhotos((prev) => [...prev, url]);
    setPhotoUrlInput('');
  };

  const handleSaveDayDetails = async (session: AttendanceSession) => {
    setSavingDay(true);
    try {
      await updateAttendanceSessionDetails(
        serviceId,
        session,
        {
          lessonTitle: lessonTitle.trim(),
          lessonSummary: lessonSummary.trim(),
          photos: draftPhotos,
        },
        user
      );
      showToast('تم حفظ تفاصيل وصور اليوم بنجاح');
      setEditDayOpen(false);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ تفاصيل اليوم', 'error');
    } finally {
      setSavingDay(false);
    }
  };

  // Breadcrumb Navigation Bar
  const selectedMonthObj = selectedMonth ? ARABIC_MONTHS.find((m) => m.num === selectedMonth) : null;

  const renderBreadcrumb = () => (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button
        type="button"
        onClick={() => {
          setSelectedYear(null);
          setSelectedMonth(null);
          setSelectedWeek(null);
          setSelectedSessionId(null);
        }}
        className={`cursor-pointer hover:underline ${
          !selectedYear ? 'font-bold text-[var(--text-primary)]' : 'text-[var(--accent-text)]'
        }`}
      >
        خدمتنا (السنوات)
      </button>
      {selectedYear && (
        <>
          <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
          <button
            type="button"
            onClick={() => {
              setSelectedMonth(null);
              setSelectedWeek(null);
              setSelectedSessionId(null);
            }}
            className={`cursor-pointer hover:underline font-mono ${
              !selectedMonth ? 'font-bold text-[var(--text-primary)]' : 'text-[var(--accent-text)]'
            }`}
          >
            {selectedYear}
          </button>
        </>
      )}
      {selectedMonthObj && (
        <>
          <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
          <button
            type="button"
            onClick={() => {
              setSelectedWeek(null);
              setSelectedSessionId(null);
            }}
            className={`cursor-pointer hover:underline ${
              selectedWeek === null ? 'font-bold text-[var(--text-primary)]' : 'text-[var(--accent-text)]'
            }`}
          >
            شهر {selectedMonthObj.num} — {selectedMonthObj.name}
          </button>
        </>
      )}
      {selectedWeek !== null && (
        <>
          <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
          <span className="font-bold text-[var(--text-primary)]">
            {WEEK_LABELS_AR[selectedWeek] || `الأسبوع ${selectedWeek}`}
          </span>
        </>
      )}
    </div>
  );

  // LEVEL 1: YEARS
  if (!selectedYear) {
    return (
      <div className="space-y-6">
        <SectionHeader
          title="خدمتنا — أرشيف السنوات"
          subtitle={`تصفح تاريخ ${serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'}: سنة ← شهر ← أسبوع ← تفاصيل اليوم الكاملة`}
          action={
            canAddYear ? (
              <Button onClick={() => setAddYearOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>إضافة سنة</span>
              </Button>
            ) : undefined
          }
        />

        {renderBreadcrumb()}

        {years.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="w-7 h-7" />}
            title={`لا توجد سنوات مضافة لـ ${serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'} بعد`}
            description="كل خدمة مستقلة تماماً عن الأخرى — عند إضافة سنة هنا لن تظهر في الخدمة الأخرى."
            action={
              canAddYear ? (
                <Button onClick={() => setAddYearOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>إضافة أول سنة</span>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {years.map((yr) => {
              const yrSessions = sessionsInYear(yr);
              const yrPreps = prepsInYear(yr);
              const yrFollowUps = followUpsInYear(yr);
              const yrPhotos = yrSessions.reduce((sum, s) => sum + (s.photos?.length || 0), 0);
              const yrRecords = records.filter((r) => r.date.startsWith(yr));
              const avgPct =
                yrRecords.length > 0
                  ? Math.round((yrRecords.filter((r) => r.servicePresent).length / yrRecords.length) * 100)
                  : 0;
              const deletableDocs = getMatchingYearDocs(yr);

              return (
                <div
                  key={yr}
                  className="surface-card rounded-3xl p-6 text-right hover:border-[var(--border-strong)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_var(--accent-glow)] transition-all duration-200 flex flex-col gap-5 group relative"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className="text-right flex flex-col gap-5 cursor-pointer w-full"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
                        <FolderOpen className="w-6 h-6" />
                      </div>
                      <span className="font-mono text-2xl font-extrabold tabular-nums text-[var(--text-primary)] group-hover:text-[var(--accent-text)] transition-colors">
                        {yr}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div className="surface-elevated rounded-xl p-2.5">
                        <span className="text-[var(--text-muted)] block">الاجتماعات</span>
                        <span className="font-mono font-bold text-base tabular-nums">{yrSessions.length}</span>
                      </div>
                      <div className="surface-elevated rounded-xl p-2.5">
                        <span className="text-[var(--text-muted)] block">متوسط الحضور</span>
                        <span className="font-mono font-bold text-base tabular-nums text-emerald-400">{avgPct}%</span>
                      </div>
                      <div className="surface-elevated rounded-xl p-2.5">
                        <span className="text-[var(--text-muted)] block">التحضيرات</span>
                        <span className="font-mono font-bold text-base tabular-nums">{yrPreps.length}</span>
                      </div>
                      <div className="surface-elevated rounded-xl p-2.5">
                        <span className="text-[var(--text-muted)] block">الصور / الافتقاد</span>
                        <span className="font-mono font-bold text-base tabular-nums">
                          {yrPhotos} / {yrFollowUps.length}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center justify-between text-xs text-[var(--accent-text)] font-medium pt-2 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className="inline-flex items-center gap-1 cursor-pointer hover:underline"
                    >
                      <span>فتح شهور السنة (1 إلى 12)</span>
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    {canAddYear && deletableDocs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteYear(yr)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/12 transition-colors cursor-pointer"
                        title={`حذف سنة ${yr} من هذه الخدمة فقط`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Modal open={addYearOpen} onClose={() => setAddYearOpen(false)} title={`إضافة سنة إلى ${serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'}`} maxWidth="max-w-sm">
          <form onSubmit={handleAddYear} className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              ستُضاف هذه السنة في <strong>{serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'} فقط</strong> ولا تظهر في الخدمة الأخرى.
            </p>
            <Field label="السنة (مثال: 2026)" required>
              <Input
                required
                value={newYearValue}
                onChange={(e) => setNewYearValue(e.target.value)}
                placeholder="2026"
                dir="ltr"
                className="text-right font-mono"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setAddYearOpen(false)}>إلغاء</Button>
              <Button type="submit">إضافة</Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={Boolean(confirmDeleteYear)}
          onClose={() => !deletingYear && setConfirmDeleteYear(null)}
          title={`تأكيد حذف سنة ${confirmDeleteYear || ''}`}
          maxWidth="max-w-sm"
        >
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              سيتم حذف سنة <strong className="text-[var(--text-primary)]">{confirmDeleteYear}</strong> من{' '}
              <strong>{serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'} فقط</strong> ولن تتأثر الخدمة الأخرى.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={deletingYear} onClick={() => setConfirmDeleteYear(null)}>
                إلغاء
              </Button>
              <Button variant="danger" disabled={deletingYear} onClick={handleConfirmDeleteYear}>
                <Trash2 className="w-4 h-4" />
                <span>{deletingYear ? 'جاري الحذف...' : 'حذف السنة'}</span>
              </Button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // LEVEL 2: MONTHS (1 to 12)
  if (!selectedMonth) {
    return (
      <div className="space-y-6">
        <SectionHeader
          title={`خدمتنا — سنة ${selectedYear}`}
          subtitle="اختر أي شهر من 1 إلى 12 لعرض الأسابيع والاجتماعات والصور والدروس"
          action={
            <Button variant="secondary" onClick={() => setSelectedYear(null)}>
              <ArrowRight className="w-4 h-4" />
              <span>كل السنوات</span>
            </Button>
          }
        />

        {renderBreadcrumb()}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {ARABIC_MONTHS.map((m) => {
            const mSessions = getSessionsInMonth(selectedYear, m.num);
            const mPreps = getPrepsInMonth(selectedYear, m.num);
            const mFollowUps = getFollowUpsInMonth(selectedYear, m.num);
            const mPhotos = mSessions.reduce((sum, s) => sum + (s.photos?.length || 0), 0);
            const hasActivity = mSessions.length > 0 || mPreps.length > 0 || mFollowUps.length > 0;

            return (
              <button
                key={m.num}
                type="button"
                onClick={() => setSelectedMonth(m.num)}
                className={`surface-card rounded-2xl p-5 text-right transition-all cursor-pointer flex flex-col gap-3 hover:border-[var(--border-strong)] ${
                  hasActivity ? 'border-[var(--border-strong)]/60' : 'opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-9 h-9 rounded-xl font-mono font-bold text-sm flex items-center justify-center ${
                      hasActivity
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {m.num}
                  </span>
                  <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
                </div>
                <div>
                  <h3 className="font-bold text-base">{m.name}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
                    {mSessions.length} اجتماع · {mPreps.length} تحضير
                  </p>
                </div>
                {(mPhotos > 0 || mFollowUps.length > 0) && (
                  <div className="text-[11px] text-[var(--accent-text)] flex items-center gap-3 pt-1 border-t border-[var(--border-subtle)]">
                    {mPhotos > 0 && <span>{mPhotos} صورة</span>}
                    {mFollowUps.length > 0 && <span>{mFollowUps.length} افتقاد</span>}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // LEVEL 3: WEEKS inside Selected Month
  const mSessions = getSessionsInMonth(selectedYear, selectedMonth);
  const mPreps = getPrepsInMonth(selectedYear, selectedMonth);
  const mFollowUps = getFollowUpsInMonth(selectedYear, selectedMonth);

  if (selectedWeek === null) {
    const weeks = [1, 2, 3, 4, 5].map((w) => {
      const startDay = (w - 1) * 7 + 1;
      const endDay = Math.min(31, w * 7);
      const wSessions = mSessions.filter((s) => getWeekOfMonth(s.date) === w);
      const wPreps = mPreps.filter((p) => getWeekOfMonth(p.serviceDate) === w);
      const wFollowUps = mFollowUps.filter((f) => getWeekOfMonth(f.followUpDate) === w);
      const wPhotos = wSessions.reduce((sum, s) => sum + (s.photos?.length || 0), 0);
      return { week: w, startDay, endDay, wSessions, wPreps, wFollowUps, wPhotos };
    });

    return (
      <div className="space-y-6">
        <SectionHeader
          title={`شهر ${selectedMonthObj?.name} (${selectedMonth}) — ${selectedYear}`}
          subtitle="اختر أي أسبوع لعرض مين حضر، مين محضرش، إيه اللي اتشرح، الصور، والافتقادات"
          action={
            <Button variant="secondary" onClick={() => setSelectedMonth(null)}>
              <ArrowRight className="w-4 h-4" />
              <span>شهور {selectedYear}</span>
            </Button>
          }
        />

        {renderBreadcrumb()}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {weeks.map((wk) => {
            const hasData = wk.wSessions.length > 0 || wk.wPreps.length > 0 || wk.wFollowUps.length > 0;
            const totalPresent = records.filter(
              (r) =>
                wk.wSessions.some((s) => s.id === r.sessionId) && r.servicePresent
            ).length;

            return (
              <button
                key={wk.week}
                type="button"
                onClick={() => {
                  setSelectedWeek(wk.week);
                  setSelectedSessionId(wk.wSessions[0]?.id || null);
                }}
                className={`surface-card rounded-2xl p-5 text-right transition-all cursor-pointer flex flex-col gap-3 hover:border-[var(--border-strong)] ${
                  hasData ? 'border-[var(--border-strong)]/60' : 'opacity-85 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center">
                      <Calendar className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">{WEEK_LABELS_AR[wk.week]}</h3>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                        من {wk.startDay} إلى {wk.endDay} {selectedMonthObj?.name}
                      </p>
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
                </div>

                {wk.wSessions.length > 0 ? (
                  <div className="space-y-1 text-xs text-[var(--text-secondary)]">
                    {wk.wSessions.map((s) => (
                      <p key={s.id} className="truncate text-[var(--text-primary)] font-medium">
                        • {s.lessonTitle || s.title} ({s.date})
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">لا يوجد اجتماع حضور مسجل في هذا الأسبوع</p>
                )}

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px]">
                  <span className="text-emerald-400 font-medium tabular-nums">حضور: {totalPresent}</span>
                  <span className="text-[var(--accent-text)] font-medium tabular-nums">تحضير: {wk.wPreps.length}</span>
                  <span className="text-amber-400 font-medium tabular-nums">صور: {wk.wPhotos}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // LEVEL 4: FULL WEEK / DAY DETAIL
  const wSessions = mSessions.filter((s) => getWeekOfMonth(s.date) === selectedWeek);
  const wPreps = mPreps.filter((p) => getWeekOfMonth(p.serviceDate) === selectedWeek);
  const wFollowUps = mFollowUps.filter((f) => getWeekOfMonth(f.followUpDate) === selectedWeek);
  const activeSession =
    wSessions.find((s) => s.id === selectedSessionId) || wSessions[0] || null;

  const sessionRecords = activeSession
    ? records.filter((r) => r.sessionId === activeSession.id)
    : [];
  const presentRows = sessionRecords.filter((r) => r.servicePresent);
  const presentStudentIds = new Set(presentRows.map((r) => r.studentId));
  const studentMap = new Map(students.map((s) => [s.id, s]));

  const attendees = presentRows
    .map((r) => ({ record: r, student: studentMap.get(r.studentId) }))
    .filter((item): item is { record: AttendanceRecord; student: Student } => Boolean(item.student));

  const absentees = activeSession
    ? activeStudents.filter((s) => !presentStudentIds.has(s.id))
    : [];

  const liturgyCount = sessionRecords.filter((r) => r.liturgyPresent).length;
  const communionCount = sessionRecords.filter((r) => r.communionPresent).length;
  const tunicCount = isBoys ? sessionRecords.filter((r) => r.tunicPresent).length : 0;
  const sessionPhotos = activeSession?.photos?.filter((u) => isSafeImageUrl(u)) || [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`${WEEK_LABELS_AR[selectedWeek]} — ${selectedMonthObj?.name} ${selectedYear}`}
        subtitle="كل ما حدث في هذا الأسبوع: الحاضرون، الغائبون، الدرس المشروح، الصور، والافتقادات"
        action={
          <div className="flex flex-wrap gap-2">
            {activeSession && onOpenAttendanceDate && (
              <Button variant="secondary" size="sm" onClick={() => onOpenAttendanceDate(activeSession.date)}>
                <CalendarCheck className="w-4 h-4" />
                <span>فتح الجمعة في الحضور</span>
              </Button>
            )}
            {activeSession && canEdit && (
              <Button variant="primary" size="sm" onClick={() => openEditDay(activeSession)}>
                <Camera className="w-4 h-4" />
                <span>تعديل الدرس والصور</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSelectedWeek(null);
                setSelectedSessionId(null);
              }}
            >
              <ArrowRight className="w-4 h-4" />
              <span>أسابيع الشهر</span>
            </Button>
          </div>
        }
      />

      {renderBreadcrumb()}

      {/* Session Switcher if multiple sessions occurred in same week */}
      {wSessions.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {wSessions.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSessionId(s.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                activeSession?.id === s.id
                  ? 'bg-[var(--accent)] border-transparent text-white'
                  : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {s.title} · {s.date}
            </button>
          ))}
        </div>
      )}

      {/* Attendance KPI Summary */}
      {activeSession ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="surface-card rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">الحاضرون</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-400 mt-1">{attendees.length}</p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">الغائبون</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-rose-400 mt-1">{absentees.length}</p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">حضور القداس</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-blue-400 mt-1">{liturgyCount}</p>
          </div>
          <div className="surface-card rounded-2xl p-4">
            <p className="text-xs text-[var(--text-muted)]">التناول</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-400 mt-1">{communionCount}</p>
          </div>
          {isBoys && (
            <div className="surface-card rounded-2xl p-4">
              <p className="text-xs text-[var(--text-muted)]">لبس التونية</p>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--accent-text)] mt-1">{tunicCount}</p>
            </div>
          )}
        </div>
      ) : (
        <EmptyState
          icon={<CalendarCheck className="w-6 h-6" />}
          title="لا توجد جلسة حضور مسجلة في هذا الأسبوع"
          description="عندما يسجل الخادم الحضور والغياب لأي يوم في هذا الأسبوع سيظهر هنا تلقائياً بالكامل."
          action={
            onOpenAttendanceDate ? (
              <Button
                onClick={() =>
                  onOpenAttendanceDate(
                    `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(
                      Math.min(28, (selectedWeek - 1) * 7 + 1)
                    ).padStart(2, '0')}`
                  )
                }
              >
                <Plus className="w-4 h-4" />
                <span>الذهاب لتسجيل الحضور</span>
              </Button>
            ) : undefined
          }
        />
      )}

      {/* What Was Taught (Session Summary + Preparations) */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--accent-text)]" />
            <h3 className="font-bold text-base">إيه اللي اتشرح في الأسبوع ده</h3>
          </div>
          {activeSession && (
            <span className="text-xs text-[var(--text-muted)] font-mono">{formatArabicDate(activeSession.date)}</span>
          )}
        </div>

        {(activeSession?.lessonTitle || activeSession?.lessonSummary) && (
          <div className="surface-elevated rounded-xl p-4 space-y-1.5">
            {activeSession.lessonTitle && <h4 className="font-bold text-sm">{activeSession.lessonTitle}</h4>}
            {activeSession.lessonSummary && (
              <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                {activeSession.lessonSummary}
              </p>
            )}
          </div>
        )}

        {wPreps.length > 0 ? (
          <div className="space-y-3">
            {wPreps.map((p) => (
              <div key={p.id} className="surface-elevated rounded-xl p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm">{p.title}</h4>
                    <p className="text-xs text-[var(--text-muted)]">
                      إعداد: {p.servantName} · {classMap.get(p.classId) || 'عام'} · {p.serviceDate}
                    </p>
                  </div>
                  <StatusText status={p.status} />
                </div>
                <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{p.content}</p>
              </div>
            ))}
          </div>
        ) : !activeSession?.lessonTitle && !activeSession?.lessonSummary ? (
          <p className="text-sm text-[var(--text-muted)]">
            لم يُسجَّل درس أو تحضير لهذا الأسبوع بعد.
          </p>
        ) : null}
      </div>

      {/* Day Photos Gallery */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[var(--accent-text)]" />
            <h3 className="font-bold text-base">صور اليوم ({sessionPhotos.length})</h3>
          </div>
          {activeSession && canEdit && (
            <Button size="sm" variant="secondary" onClick={() => openEditDay(activeSession)}>
              <Camera className="w-4 h-4" />
              <span>رفع / إدارة الصور</span>
            </Button>
          )}
        </div>

        {sessionPhotos.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">لا توجد صور مرفوعة لهذا اليوم بعد.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {sessionPhotos.map((src, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setLightboxUrl(src)}
                className="aspect-video rounded-xl overflow-hidden border border-[var(--border-subtle)] hover:border-[var(--border-strong)] cursor-pointer bg-[var(--canvas)]"
              >
                <img src={src} alt={`صورة الخدمة ${idx + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {activeSession?.attachments && activeSession.attachments.length > 0 && (
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-2.5">
            <h4 className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-amber-400" />
              <span>ملفات PDF ومرفقات اليوم ({activeSession.attachments.length})</span>
            </h4>
            <div className="flex flex-wrap gap-2">
              {activeSession.attachments.map((att, idx) => {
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
                    className="inline-flex items-center gap-2 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)] px-3 py-2 text-xs text-[var(--text-primary)] transition-all duration-200 max-w-full"
                  >
                    {att.type === 'pdf' ? (
                      <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : att.type === 'image' ? (
                      <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <ExternalLink className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                    )}
                    <span className="truncate max-w-[200px]">{att.name}</span>
                    {att.sizeBytes ? (
                      <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                        ({formatFileSize(att.sizeBytes)})
                      </span>
                    ) : null}
                    {isDataUrl ? (
                      <Download className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                    ) : (
                      <ExternalLink className="w-3.5 h-3.5 text-[var(--accent-text)] shrink-0" />
                    )}
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Attendees vs Absentees */}
      {activeSession && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Who Attended */}
          <div className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-subtle)]">
              <UserCheck className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-sm">
                مين اللي حضر ({attendees.length})
              </h3>
            </div>
            {attendees.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">لا يوجد حضور مسجل بعد.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] max-h-[380px] overflow-y-auto scrollbar-thin">
                {attendees.map(({ student, record }) => (
                  <div key={student.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar name={student.fullNameAr} src={student.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{student.fullNameAr}</p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {classMap.get(student.classId || '') || student.grade}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span title="حضر الخدمة" className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </span>
                      {record.liturgyPresent && (
                        <span title="حضر القداس" className="w-7 h-7 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center">
                          <Sparkles className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {record.communionPresent && (
                        <span title="تناول" className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
                          <Heart className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {isBoys && record.tunicPresent && (
                        <span title="لبس التونية" className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center">
                          <Shirt className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Who Was Absent */}
          <div className="surface-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-subtle)]">
              <UserX className="w-5 h-5 text-rose-400" />
              <h3 className="font-bold text-sm">
                مين محضرش ({absentees.length})
              </h3>
            </div>
            {absentees.length === 0 ? (
              <p className="text-xs text-emerald-400 py-4">ما شاء الله! جميع {getStudentTerm(serviceId, true)} حضروا.</p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] max-h-[380px] overflow-y-auto scrollbar-thin">
                {absentees.map((student) => {
                  const lastFu = followUps.find((f) => f.studentId === student.id);
                  return (
                    <div key={student.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={student.fullNameAr} src={student.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{student.fullNameAr}</p>
                          <p className="text-[11px] text-[var(--text-muted)] font-mono" dir="ltr">
                            {student.phone || student.parentPhone || '—'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] shrink-0 ${
                          lastFu ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {lastFu ? `اُفتقد ${lastFu.followUpDate}` : 'يحتاج افتقاد'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Follow-Ups Logged During This Week */}
      <div className="surface-card rounded-2xl p-6 space-y-3">
        <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-subtle)]">
          <HeartHandshake className="w-5 h-5 text-[var(--accent-text)]" />
          <h3 className="font-bold text-base">الافتقادات المسجلة في هذا الأسبوع ({wFollowUps.length})</h3>
        </div>
        {wFollowUps.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">لا توجد زيارات أو اتصالات افتقاد مسجلة في هذا الأسبوع.</p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {wFollowUps.map((f) => (
              <div key={f.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold">{f.studentName}</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">{f.summary}</p>
                </div>
                <div className="text-xs text-[var(--text-muted)] flex items-center gap-2 shrink-0">
                  <span>الخادم: {f.authorName}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {f.followUpDate} {formatTimeArabic(f.followUpTime, f.createdAt)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Day Lesson & Photos Modal */}
      <Modal
        open={editDayOpen && Boolean(activeSession)}
        onClose={() => setEditDayOpen(false)}
        title={`تعديل تفاصيل وصور يوم ${activeSession?.date || ''}`}
      >
        {activeSession && (
          <div className="space-y-4">
            <Field label="عنوان الدرس اللي اتشرح">
              <Input
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="مثال: المحبة في المسيح"
              />
            </Field>
            <Field label="ملخص ما تم شرحه في اليوم">
              <Textarea
                rows={4}
                value={lessonSummary}
                onChange={(e) => setLessonSummary(e.target.value)}
                placeholder="أهم نقاط الدرس والترانيم والأنشطة..."
              />
            </Field>

            <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  صور اليوم ({draftPhotos.length} / 8)
                </span>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handlePhotoFile}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={uploadingPhoto || draftPhotos.length >= 8}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? 'جاري التجهيز...' : 'اختيار صور من الجهاز'}</span>
                  </Button>
                </div>
              </div>

              <div className="flex gap-2">
                <Input
                  value={photoUrlInput}
                  onChange={(e) => setPhotoUrlInput(e.target.value)}
                  placeholder="أو الصق رابط صورة https://..."
                  dir="ltr"
                  className="text-right"
                />
                <Button type="button" variant="secondary" onClick={handleAddPhotoUrl}>
                  إضافة
                </Button>
              </div>

              {draftPhotos.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {draftPhotos.map((src, i) => (
                    <div key={i} className="relative aspect-video rounded-lg overflow-hidden border border-[var(--border-subtle)]">
                      <img src={src} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setDraftPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-1 left-1 w-6 h-6 rounded-full bg-black/70 text-rose-300 flex items-center justify-center cursor-pointer"
                        aria-label="حذف الصورة"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button variant="secondary" onClick={() => setEditDayOpen(false)}>إلغاء</Button>
              <Button onClick={() => handleSaveDayDetails(activeSession)} disabled={savingDay}>
                <Save className="w-4 h-4" />
                <span>{savingDay ? 'جاري الحفظ...' : 'حفظ التفاصيل والصور'}</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Photo Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            className="absolute top-5 left-5 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
            onClick={() => setLightboxUrl(null)}
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="صورة الخدمة"
            className="max-w-full max-h-[88vh] rounded-2xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
