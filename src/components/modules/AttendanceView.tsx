import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Heart,
  Printer,
  Save,
  Search,
  Shirt,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Avatar,
  Button,
  EmptyState,
  Field,
  Input,
  SectionHeader,
  Select,
  Textarea,
  useToast,
} from '../ui/Primitives';
import { createOrGetAttendanceSession, saveAttendanceBatch } from '../../lib/db';
import { compressImageToDataUrl, formatArabicDate, getTodayISO } from '../../lib/helpers';
import type {
  AttendanceRecord,
  AttendanceSession,
  ServiceClass,
  ServiceId,
  Student,
  UserProfile,
} from '../../types';

interface RowDraft {
  servicePresent: boolean;
  liturgyPresent: boolean;
  communionPresent: boolean;
  tunicPresent: boolean;
  notes: string;
}

function StudentSelfAttendance({
  isBoys,
  students,
  records,
}: {
  isBoys: boolean;
  students: Student[];
  records: AttendanceRecord[];
}) {
  const me = students[0];
  const myRecords = me
    ? records.filter((r) => r.studentId === me.id).sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <div className="space-y-6">
      <SectionHeader title="سجل حضوري" subtitle="تفاصيل حضور الخدمة والقداس والتناول" />
      {myRecords.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-6 h-6" />}
          title="لا يوجد سجل حضور بعد"
          description="ستظهر هنا تواريخ حضورك بمجرد تسجيل اجتماعات الخدمة."
        />
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[var(--surface-elevated)] text-xs text-[var(--text-secondary)]">
              <tr>
                <th className="py-3 px-4 text-right">التاريخ</th>
                <th className="py-3 px-4 text-center">الخدمة</th>
                <th className="py-3 px-4 text-center">القداس</th>
                <th className="py-3 px-4 text-center">التناول</th>
                {isBoys && <th className="py-3 px-4 text-center">التونية</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {myRecords.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 font-mono tabular-nums text-xs">{r.date}</td>
                  <td className="py-3 px-4 text-center">{r.servicePresent ? '✓' : '—'}</td>
                  <td className="py-3 px-4 text-center">{r.liturgyPresent ? '✓' : '—'}</td>
                  <td className="py-3 px-4 text-center">{r.communionPresent ? '✓' : '—'}</td>
                  {isBoys && <td className="py-3 px-4 text-center">{r.tunicPresent ? '✓' : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AttendanceView({
  user,
  serviceId,
  students,
  classes,
  sessions,
  records,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  students: Student[];
  classes: ServiceClass[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  onRefresh: () => Promise<void>;
}) {
  const isBoys = serviceId === 'boys';

  if (user.role === 'student') {
    return <StudentSelfAttendance isBoys={isBoys} students={students} records={records} />;
  }

  return (
    <StaffAttendanceSheet
      user={user}
      serviceId={serviceId}
      isBoys={isBoys}
      students={students}
      classes={classes}
      sessions={sessions}
      records={records}
      onRefresh={onRefresh}
    />
  );
}

function StaffAttendanceSheet({
  user,
  serviceId,
  isBoys,
  students,
  classes,
  sessions,
  records,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  isBoys: boolean;
  students: Student[];
  classes: ServiceClass[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [selectedDate, setSelectedDate] = useState(sessions[0]?.date || getTodayISO());
  const [sessionTitle, setSessionTitle] = useState(`اجتماع الجمعة ${selectedDate}`);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [sessionPhotos, setSessionPhotos] = useState<string[]>([]);
  const [showLessonPanel, setShowLessonPanel] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.date === selectedDate) || null,
    [sessions, selectedDate]
  );

  const activeStudents = useMemo(
    () =>
      students.filter((s) => {
        if (s.status !== 'active') return false;
        if (classFilter !== 'all' && (s.classId || '') !== classFilter) return false;
        if (search.trim() && !s.fullNameAr.toLowerCase().includes(search.trim().toLowerCase())) return false;
        return true;
      }),
    [students, classFilter, search]
  );

  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});

  useEffect(() => {
    const next: Record<string, RowDraft> = {};
    for (const s of students) {
      const existing = activeSession
        ? records.find((r) => r.sessionId === activeSession.id && r.studentId === s.id)
        : undefined;
      next[s.id] = {
        servicePresent: existing?.servicePresent ?? false,
        liturgyPresent: existing?.liturgyPresent ?? false,
        communionPresent: existing?.communionPresent ?? false,
        tunicPresent: isBoys ? (existing?.tunicPresent ?? false) : false,
        notes: existing?.notes || '',
      };
    }
    setDrafts(next);
    setSessionTitle(activeSession?.title || `اجتماع الجمعة ${selectedDate}`);
    setLessonTitle(activeSession?.lessonTitle || '');
    setLessonSummary(activeSession?.lessonSummary || '');
    setSessionPhotos(Array.isArray(activeSession?.photos) ? activeSession.photos : []);
    setLastSavedAt(null);
  }, [activeSession, records, students, selectedDate, isBoys]);

  const toggleField = (studentId: string, field: keyof Omit<RowDraft, 'notes'>) => {
    setDrafts((prev) => {
      const current = prev[studentId] || {
        servicePresent: false,
        liturgyPresent: false,
        communionPresent: false,
        tunicPresent: false,
        notes: '',
      };
      return {
        ...prev,
        [studentId]: {
          ...current,
          [field]: !current[field],
        },
      };
    });
  };

  const markAllService = (value: boolean) => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of activeStudents) {
        const current = next[s.id] || {
          servicePresent: false,
          liturgyPresent: false,
          communionPresent: false,
          tunicPresent: false,
          notes: '',
        };
        next[s.id] = { ...current, servicePresent: value };
      }
      return next;
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (sessionPhotos.length >= 8) {
      showToast('الحد الأقصى 8 صور لكل يوم', 'info');
      return;
    }
    setUploadingPhoto(true);
    try {
      const encoded: string[] = [];
      for (const f of files.slice(0, 8 - sessionPhotos.length)) {
        encoded.push(await compressImageToDataUrl(f, 820, 0.7));
      }
      setSessionPhotos((prev) => [...prev, ...encoded].slice(0, 8));
      showToast(`تم تجهيز ${encoded.length} صورة — اضغط حفظ الحضور لتثبيتها`);
    } catch {
      showToast('تعذر تحميل الصورة', 'error');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async () => {
    if (activeStudents.length === 0) return;
    setSaving(true);
    try {
      const session = await createOrGetAttendanceSession(
        serviceId,
        selectedDate,
        sessionTitle.trim() || `اجتماع الجمعة ${selectedDate}`,
        selectedDate.slice(0, 4),
        user,
        {
          lessonTitle: lessonTitle.trim(),
          lessonSummary: lessonSummary.trim(),
          photos: sessionPhotos,
        }
      );
      await saveAttendanceBatch(
        serviceId,
        session,
        activeStudents.map((s) => ({
          studentId: s.id,
          classId: s.classId,
          servicePresent: drafts[s.id]?.servicePresent ?? false,
          liturgyPresent: drafts[s.id]?.liturgyPresent ?? false,
          communionPresent: drafts[s.id]?.communionPresent ?? false,
          tunicPresent: isBoys ? (drafts[s.id]?.tunicPresent ?? false) : false,
          notes: drafts[s.id]?.notes || '',
        })),
        user
      );
      const timeStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      setLastSavedAt(timeStr);
      showToast(`تم حفظ حضور يوم ${selectedDate} بنجاح — يظهر الآن عند أمين الخدمة وفي "خدمتنا"`);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ الحضور، تحقق من الصلاحيات والاتصال بالإنترنت', 'error');
    } finally {
      setSaving(false);
    }
  };

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nameAr])), [classes]);
  const presentCount = activeStudents.filter((s) => drafts[s.id]?.servicePresent).length;
  const liturgyCount = activeStudents.filter((s) => drafts[s.id]?.liturgyPresent).length;
  const communionCount = activeStudents.filter((s) => drafts[s.id]?.communionPresent).length;
  const tunicCount = isBoys ? activeStudents.filter((s) => drafts[s.id]?.tunicPresent).length : 0;
  const attendancePct =
    activeStudents.length > 0 ? Math.round((presentCount / activeStudents.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="تسجيل الحضور والغياب بالأيقونات"
        subtitle={
          isBoys
            ? 'علّم أمام كل مخدوم: حضور الخدمة، القداس، التناول، والتونية — ثم اضغط حفظ لتظهر فوراً عند أمين الخدمة'
            : 'علّم أمام كل مخدومة: حضور الخدمة، القداس، والتناول — ثم اضغط حفظ لتظهر فوراً عند أمينة الخدمة'
        }
        action={
          <>
            <Button variant="secondary" onClick={() => window.print()} className="no-print">
              <Printer className="w-4 h-4" />
              <span>طباعة</span>
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || activeStudents.length === 0}
              className="no-print"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الحضور'}</span>
            </Button>
          </>
        }
      />

      {lastSavedAt && (
        <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300 flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            تم الحفظ بنجاح الساعة {lastSavedAt} — البيانات محفوظة وتظهر الآن عند أمين الخدمة وفي «خدمتنا».
          </span>
        </div>
      )}

      {/* Session Controls */}
      <div className="surface-card rounded-2xl p-4 space-y-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] text-[var(--text-muted)] block mb-1">تاريخ الخدمة / الجمعة</label>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <div>
            <label className="text-[11px] text-[var(--text-muted)] block mb-1">عنوان اليوم / الاجتماع</label>
            <Input
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="text-[11px] text-[var(--text-muted)] block mb-1">تصفية بالفصل</label>
            <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
              <option value="all">كل الفصول</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.nameAr}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="text-[11px] text-[var(--text-muted)] block mb-1">بحث بالاسم</label>
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث..."
                className="pr-9"
              />
            </div>
          </div>
        </div>

        {/* Optional Lesson Summary & Day Photos toggle */}
        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowLessonPanel((v) => !v)}
            className="text-xs font-semibold text-[var(--accent-text)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>
              {showLessonPanel
                ? 'إخفاء تفاصيل الدرس والصور'
                : `إضافة الدرس اللي اتشرح وصور اليوم لـ «خدمتنا» (${sessionPhotos.length} صورة)`}
            </span>
          </button>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => markAllService(true)}>تحديد الكل حاضر</Button>
            <Button size="sm" variant="ghost" onClick={() => markAllService(false)}>إلغاء التحديد</Button>
          </div>
        </div>

        {showLessonPanel && (
          <div className="surface-elevated rounded-xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="عنوان الدرس اللي اتشرح">
                <Input
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  placeholder="مثال: الثبات في المسيح"
                />
              </Field>
              <div className="flex items-end">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={uploadingPhoto || sessionPhotos.length >= 8}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    {uploadingPhoto ? 'جاري التجهيز...' : `رفع صور اليوم (${sessionPhotos.length}/8)`}
                  </span>
                </Button>
              </div>
            </div>
            <Field label="ملخص اليوم وما تم شرحه">
              <Textarea
                rows={2}
                value={lessonSummary}
                onChange={(e) => setLessonSummary(e.target.value)}
                placeholder="ملخص سريع يظهر داخل أرشيف خدمتنا لهذا الأسبوع..."
              />
            </Field>
            {sessionPhotos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {sessionPhotos.map((src, i) => (
                  <div key={i} className="relative aspect-video rounded-lg overflow-hidden border border-[var(--border-subtle)]">
                    <img src={src} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setSessionPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/75 text-rose-300 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Counters Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs sm:text-sm">
        <div className="text-[var(--text-secondary)]">
          تاريخ: <strong className="text-[var(--text-primary)]">{formatArabicDate(selectedDate)}</strong>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-xs">
          <span className="text-emerald-400">الخدمة: {presentCount}/{activeStudents.length} ({attendancePct}%)</span>
          <span className="text-blue-400">القداس: {liturgyCount}</span>
          <span className="text-amber-400">التناول: {communionCount}</span>
          {isBoys && <span className="text-[var(--accent-text)]">التونية: {tunicCount}</span>}
        </div>
      </div>

      {/* Icon Toggle List (works beautifully on mobile & desktop!) */}
      {activeStudents.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-6 h-6" />}
          title="لا يوجد أسماء لتسجيل الحضور"
          description="أضف المخدومين أولاً أو عدّل خيارات الفلترة."
        />
      ) : (
        <div className="space-y-2.5">
          {activeStudents.map((s) => {
            const row = drafts[s.id] || {
              servicePresent: false,
              liturgyPresent: false,
              communionPresent: false,
              tunicPresent: false,
              notes: '',
            };

            const iconToggle = (
              active: boolean,
              label: string,
              icon: React.ReactNode,
              activeClass: string,
              onClick: () => void
            ) => (
              <button
                type="button"
                onClick={onClick}
                aria-pressed={active}
                title={label}
                className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? activeClass
                    : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {icon}
                <span>{label}</span>
              </button>
            );

            return (
              <div
                key={s.id}
                className="surface-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:border-[var(--border-strong)]/70 transition-colors"
              >
                {/* Student Name & Class */}
                <div className="flex items-center gap-3 min-w-[200px]">
                  <Avatar name={s.fullNameAr} src={s.photoUrl} size="md" />
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{s.fullNameAr}</p>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {classMap.get(s.classId || '') || s.grade}
                    </p>
                  </div>
                </div>

                {/* Labeled Icon Toggles directly next to Student Name */}
                <div className="flex flex-wrap items-center gap-2">
                  {iconToggle(
                    row.servicePresent,
                    'حضور الخدمة',
                    <CheckCircle2 className="w-4 h-4 shrink-0" />,
                    'bg-emerald-500/20 border-emerald-400/60 text-emerald-300',
                    () => toggleField(s.id, 'servicePresent')
                  )}
                  {iconToggle(
                    row.liturgyPresent,
                    'القداس',
                    <Sparkles className="w-4 h-4 shrink-0" />,
                    'bg-blue-500/20 border-blue-400/60 text-blue-300',
                    () => toggleField(s.id, 'liturgyPresent')
                  )}
                  {iconToggle(
                    row.communionPresent,
                    'التناول',
                    <Heart className="w-4 h-4 shrink-0" />,
                    'bg-amber-500/20 border-amber-400/60 text-amber-300',
                    () => toggleField(s.id, 'communionPresent')
                  )}
                  {isBoys &&
                    iconToggle(
                      row.tunicPresent,
                      'لبس التونية',
                      <Shirt className="w-4 h-4 shrink-0" />,
                      'bg-[var(--accent-soft)] border-[var(--border-strong)] text-[var(--accent-text)]',
                      () => toggleField(s.id, 'tunicPresent')
                    )}
                </div>

                {/* Quick Note */}
                <div className="lg:w-44 shrink-0">
                  <Input
                    value={row.notes}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [s.id]: { ...row, notes: e.target.value },
                      }))
                    }
                    placeholder="ملاحظة..."
                    className="min-h-[36px] py-1 text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Sticky Save Bar for long lists */}
      {activeStudents.length > 0 && (
        <div className="flex justify-end pt-2 no-print">
          <Button size="lg" onClick={handleSave} disabled={saving}>
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري حفظ الحضور...' : 'حفظ الحضور وإرساله لأمين الخدمة'}</span>
          </Button>
        </div>
      )}
    </div>
  );
}
