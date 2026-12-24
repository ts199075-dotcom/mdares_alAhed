import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileText,
  Heart,
  Image as ImageIcon,
  Link2,
  Plus,
  Printer,
  Save,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  Upload,
  X,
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
import {
  ARABIC_MONTHS,
  WEEK_LABELS_AR,
  compressImageToDataUrl,
  formatArabicDate,
  formatFileSize,
  getClosestFridayISO,
  getFridaysOfYear,
  getTodayISO,
  isSafeAttachmentUrl,
  readFileAsDataUrl,
  safeExternalUrl,
} from '../../lib/helpers';
import type {
  AcademicYear,
  AttendanceRecord,
  AttendanceSession,
  PreparationAttachment,
  ServiceClass,
  ServiceId,
  Student,
  UserProfile,
} from '../../types';

const MAX_INLINE_BUDGET_BYTES = 760 * 1024;
const MAX_SINGLE_PDF_BYTES = 680 * 1024;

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
  academicYears,
  students,
  classes,
  sessions,
  records,
  initialDate,
  onClearInitialDate,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  academicYears: AcademicYear[];
  students: Student[];
  classes: ServiceClass[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  initialDate?: string | null;
  onClearInitialDate?: () => void;
  onRefresh: () => Promise<void>;
}) {
  const isBoys = serviceId === 'boys';

  if (user.role === 'student') {
    return <StudentSelfAttendance isBoys={isBoys} students={students} records={records} />;
  }

  return (
    <StaffAttendanceManager
      user={user}
      serviceId={serviceId}
      isBoys={isBoys}
      academicYears={academicYears}
      students={students}
      classes={classes}
      sessions={sessions}
      records={records}
      initialDate={initialDate}
      onClearInitialDate={onClearInitialDate}
      onRefresh={onRefresh}
    />
  );
}

function StaffAttendanceManager({
  user,
  serviceId,
  isBoys,
  academicYears,
  students,
  classes,
  sessions,
  records,
  initialDate,
  onClearInitialDate,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  isBoys: boolean;
  academicYears: AcademicYear[];
  students: Student[];
  classes: ServiceClass[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  initialDate?: string | null;
  onClearInitialDate?: () => void;
  onRefresh: () => Promise<void>;
}) {
  const currentYear = Number(getTodayISO().slice(0, 4)) || new Date().getFullYear();
  const closestFriday = useMemo(() => getClosestFridayISO(), []);

  // Strictly compute saved years belonging to THIS service only (never share across Boys/Girls!)
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    for (const y of academicYears) {
      if (y.serviceId !== serviceId) continue;
      const m = y.name.match(/\b(20\d{2})\b/);
      if (m) set.add(Number(m[1]));
    }
    for (const s of sessions) {
      if (s.serviceId !== serviceId) continue;
      const y = Number(s.date.slice(0, 4));
      if (!Number.isNaN(y) && y >= 2020) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [academicYears, sessions, serviceId]);

  const [selectedYear, setSelectedYear] = useState<number>(availableYears[0] || currentYear);
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'recorded' | 'empty'>('all');
  const [selectedDate, setSelectedDate] = useState<string | null>(initialDate || null);

  useEffect(() => {
    if (initialDate) {
      setSelectedDate(initialDate);
      const y = Number(initialDate.slice(0, 4));
      if (!Number.isNaN(y) && y >= 2020) setSelectedYear(y);
      onClearInitialDate?.();
    }
  }, [initialDate, onClearInitialDate]);

  const yearFridays = useMemo(() => getFridaysOfYear(selectedYear), [selectedYear]);
  const sessionByDate = useMemo(() => {
    const map = new Map<string, AttendanceSession>();
    for (const s of sessions) map.set(s.date, s);
    return map;
  }, [sessions]);

  const activeStudentsCount = useMemo(
    () => students.filter((s) => s.status === 'active').length,
    [students]
  );

  // If a Friday is selected, render its full Attendance + Photos + PDF/Files workspace
  if (selectedDate) {
    return (
      <FridayDetailWorkspace
        user={user}
        serviceId={serviceId}
        isBoys={isBoys}
        selectedDate={selectedDate}
        onChangeDate={(nextDate) => {
          setSelectedDate(nextDate);
          const y = Number(nextDate.slice(0, 4));
          if (!Number.isNaN(y) && y >= 2020) setSelectedYear(y);
        }}
        onBackToYear={() => setSelectedDate(null)}
        students={students}
        classes={classes}
        sessions={sessions}
        records={records}
        onRefresh={onRefresh}
      />
    );
  }

  // Stage 1: All Fridays of the Year Calendar Directory
  const recordedFridaysCount = yearFridays.filter((f) => sessionByDate.has(f.date)).length;
  const totalPhotosYear = yearFridays.reduce(
    (sum, f) => sum + (sessionByDate.get(f.date)?.photos?.length || 0),
    0
  );
  const totalFilesYear = yearFridays.reduce(
    (sum, f) => sum + (sessionByDate.get(f.date)?.attachments?.length || 0),
    0
  );

  const filteredFridays = yearFridays.filter((f) => {
    if (selectedMonth !== 'all' && f.month !== selectedMonth) return false;
    const exists = sessionByDate.has(f.date);
    if (statusFilter === 'recorded' && !exists) return false;
    if (statusFilter === 'empty' && exists) return false;
    return true;
  });

  // Group filtered Fridays by month 1..12
  const groupedByMonth = ARABIC_MONTHS.map((m) => ({
    ...m,
    fridays: filteredFridays.filter((f) => f.month === m.num),
  })).filter((g) => g.fridays.length > 0);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`كل جمعات السنة — ${selectedYear}`}
        subtitle={`اختر أي جمعة من السنة (${yearFridays.length} جمعة) لتسجيل الحضور ورفع صور أو ملفات PDF لليوم`}
        action={
          <Button variant="primary" onClick={() => setSelectedDate(closestFriday)}>
            <CalendarCheck className="w-4 h-4" />
            <span>فتح جمعة هذا الأسبوع ({closestFriday})</span>
          </Button>
        }
      />

      {/* Year Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">إجمالي جمعات {selectedYear}</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums mt-1">{yearFridays.length}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">جمعات مسجلة</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-400 mt-1">
            {recordedFridaysCount}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">صور مرفوعة</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[var(--accent-text)] mt-1">
            {totalPhotosYear}
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-xs text-[var(--text-muted)]">ملفات PDF ومرفقات</p>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-amber-400 mt-1">
            {totalFilesYear}
          </p>
        </div>
      </div>

      {/* Controls: Year + Status + Month Pills */}
      <div className="surface-card rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Year Switcher — ONLY years belonging to this service (never shared) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--text-muted)] ml-1">سنوات هذه الخدمة:</span>
            {availableYears.length === 0 ? (
              <span className="text-xs text-[var(--text-secondary)]">
                عرض جمعات {selectedYear} مؤقتاً (يمكنك إضافة السنة من «خدمتنا»)
              </span>
            ) : (
              availableYears.map((yr) => {
                const active = selectedYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setSelectedYear(yr);
                      setSelectedMonth('all');
                    }}
                    className={`px-4 py-2 rounded-xl font-mono text-sm font-bold border transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                      active
                        ? 'bg-[var(--accent)] border-transparent text-white shadow-[0_6px_18px_var(--accent-glow)]'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {yr}
                  </button>
                );
              })
            )}
            <Select
              value={String(selectedYear)}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setSelectedMonth('all');
              }}
              className="w-28 min-h-[36px] py-1 text-xs font-mono"
            >
              {[currentYear - 1, currentYear, currentYear + 1, currentYear + 2]
                .filter((y, i, arr) => arr.indexOf(y) === i)
                .map((y) => (
                  <option key={y} value={String(y)}>
                    عرض {y}
                  </option>
                ))}
            </Select>
          </div>

          {/* Status Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'كل الجمعات' },
                { id: 'recorded', label: `المسجلة (${recordedFridaysCount})` },
                { id: 'empty', label: `غير المسجلة (${yearFridays.length - recordedFridaysCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
                  statusFilter === opt.id
                    ? 'bg-[var(--accent-soft)] border-[var(--border-strong)] text-[var(--accent-text)]'
                    : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Month Filter Pills */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setSelectedMonth('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer ${
              selectedMonth === 'all'
                ? 'bg-[var(--accent)] border-transparent text-white'
                : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
            }`}
          >
            كل الشهور (1–12)
          </button>
          {ARABIC_MONTHS.map((m) => {
            const countInMonth = yearFridays.filter(
              (f) => f.month === m.num && sessionByDate.has(f.date)
            ).length;
            const active = selectedMonth === m.num;
            return (
              <button
                key={m.num}
                type="button"
                onClick={() => setSelectedMonth(m.num)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all duration-200 cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-[var(--accent)] border-transparent text-white shadow-[0_4px_14px_var(--accent-glow)]'
                    : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                <span>{m.name}</span>
                {countInMonth > 0 && (
                  <span
                    className={`text-[10px] font-mono px-1 rounded ${
                      active ? 'bg-white/25 text-white' : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {countInMonth}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Fridays Grouped by Month */}
      {groupedByMonth.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-6 h-6" />}
          title="لا توجد جمعات مطابقة للفلتر"
          description="غيّر خيار الفلتر أو اختر شهراً آخر لعرض كل جمعات السنة."
        />
      ) : (
        <div className="space-y-6">
          {groupedByMonth.map((group) => (
            <div key={group.num} className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <h3 className="text-base font-bold flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] font-mono text-xs font-bold flex items-center justify-center">
                    {group.num}
                  </span>
                  <span>
                    {group.name} {selectedYear}
                  </span>
                </h3>
                <span className="text-xs text-[var(--text-muted)]">
                  {group.fridays.length} جمعة
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {group.fridays.map((fr) => {
                  const session = sessionByDate.get(fr.date);
                  const isCurrentFriday = fr.date === closestFriday;
                  const sRecords = session
                    ? records.filter((r) => r.sessionId === session.id)
                    : [];
                  const present = sRecords.filter((r) => r.servicePresent).length;
                  const denom = Math.max(sRecords.length, activeStudentsCount, 1);
                  const pct = session && sRecords.length > 0 ? Math.round((present / denom) * 100) : 0;
                  const photosCount = session?.photos?.length || 0;
                  const filesCount = session?.attachments?.length || 0;

                  return (
                    <button
                      key={fr.date}
                      type="button"
                      onClick={() => setSelectedDate(fr.date)}
                      className={`surface-card rounded-2xl p-4 text-right flex flex-col gap-3 transition-all duration-200 cursor-pointer hover:-translate-y-1 hover:border-[var(--border-strong)] hover:shadow-[0_12px_28px_var(--accent-glow)] active:scale-[0.98] ${
                        isCurrentFriday
                          ? 'ring-2 ring-[var(--accent)]/60 border-[var(--border-strong)]'
                          : session
                            ? 'border-emerald-500/35'
                            : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-[var(--text-primary)]">
                            الجمعة {fr.day} {fr.monthName}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] font-mono mt-0.5 tabular-nums">
                            {fr.date} · {WEEK_LABELS_AR[fr.weekOfMonth]}
                          </p>
                        </div>
                        {isCurrentFriday ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[var(--accent)] text-white shrink-0">
                            هذا الأسبوع
                          </span>
                        ) : session ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <ChevronLeft className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        )}
                      </div>

                      {session ? (
                        <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                          {session.lessonTitle && (
                            <p className="text-xs text-[var(--text-secondary)] truncate">
                              {session.lessonTitle}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-emerald-400 font-semibold font-mono tabular-nums">
                              حضور: {present} ({pct}%)
                            </span>
                            <div className="flex items-center gap-2 text-[var(--text-muted)]">
                              {photosCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-[var(--accent-text)]">
                                  <Camera className="w-3 h-3" />
                                  {photosCount}
                                </span>
                              )}
                              {filesCount > 0 && (
                                <span className="inline-flex items-center gap-1 text-amber-400">
                                  <FileText className="w-3 h-3" />
                                  {filesCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span>لم تُسجّل بعد</span>
                          <span className="text-[var(--accent-text)] font-semibold">
                            دخول وتسجيل ←
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FridayDetailWorkspace({
  user,
  serviceId,
  isBoys,
  selectedDate,
  onChangeDate,
  onBackToYear,
  students,
  classes,
  sessions,
  records,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  isBoys: boolean;
  selectedDate: string;
  onChangeDate: (date: string) => void;
  onBackToYear: () => void;
  students: Student[];
  classes: ServiceClass[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [sessionTitle, setSessionTitle] = useState(`اجتماع الجمعة ${selectedDate}`);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonSummary, setLessonSummary] = useState('');
  const [sessionPhotos, setSessionPhotos] = useState<string[]>([]);
  const [sessionAttachments, setSessionAttachments] = useState<PreparationAttachment[]>([]);
  const [showMediaPanel, setShowMediaPanel] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [linkName, setLinkName] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingMediaOnly, setSavingMediaOnly] = useState(false);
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
        if (search.trim() && !s.fullNameAr.toLowerCase().includes(search.trim().toLowerCase())) {
          return false;
        }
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
    setSessionAttachments(
      Array.isArray(activeSession?.attachments) ? activeSession.attachments : []
    );
    setLastSavedAt(null);
  }, [activeSession, records, students, selectedDate, isBoys]);

  const shiftDateByDays = (days: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
    dt.setUTCDate(dt.getUTCDate() + days);
    const ny = dt.getUTCFullYear();
    const nm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const nd = String(dt.getUTCDate()).padStart(2, '0');
    onChangeDate(`${ny}-${nm}-${nd}`);
  };

  const inlineBytesUsed = useMemo(() => {
    const photosSize = sessionPhotos.reduce(
      (sum, p) => sum + (p.startsWith('data:') ? p.length : 0),
      0
    );
    const filesSize = sessionAttachments.reduce(
      (sum, a) => sum + (a.url.startsWith('data:') ? a.url.length : 0),
      0
    );
    return photosSize + filesSize;
  }, [sessionPhotos, sessionAttachments]);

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
      showToast('الحد الأقصى 8 صور لكل جمعة', 'info');
      return;
    }
    setUploadingPhoto(true);
    try {
      const encoded: string[] = [];
      let running = inlineBytesUsed;
      for (const f of files.slice(0, 8 - sessionPhotos.length)) {
        const dataUrl = await compressImageToDataUrl(f, 720, 0.65);
        if (running + dataUrl.length > MAX_INLINE_BUDGET_BYTES) {
          showToast(
            'وصلت مساحة اليوم للحد الأقصى — يمكنك إضافة باقي الصور أو الملفات كرابط Google Drive.',
            'error'
          );
          break;
        }
        running += dataUrl.length;
        encoded.push(dataUrl);
      }
      if (encoded.length > 0) {
        setSessionPhotos((prev) => [...prev, ...encoded].slice(0, 8));
        showToast(`تم تجهيز ${encoded.length} صورة — اضغط حفظ لتثبيتها في يوم ${selectedDate}`);
      }
    } catch {
      showToast('تعذر تحميل الصورة', 'error');
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (sessionAttachments.length >= 10) {
      showToast('الحد الأقصى 10 ملفات وروابط لكل جمعة', 'info');
      return;
    }
    setUploadingFile(true);
    try {
      const added: PreparationAttachment[] = [];
      let running = inlineBytesUsed;
      for (const file of files.slice(0, 10 - sessionAttachments.length)) {
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const isImg = file.type.startsWith('image/');
        if (!isPdf && !isImg) {
          showToast(
            `لرفع "${file.name}" (مثل Word أو PowerPoint أو فيديو)، ارفعه على Google Drive وضع الرابط بالأسفل.`,
            'info'
          );
          continue;
        }
        if (isPdf) {
          if (file.size > MAX_SINGLE_PDF_BYTES) {
            showToast(
              `ملف "${file.name}" أكبر من 680 كيلوبايت — يمكنك رفعه على Google Drive ووضع رابطه بالأسفل.`,
              'error'
            );
            continue;
          }
          const dataUrl = await readFileAsDataUrl(file);
          if (running + dataUrl.length > MAX_INLINE_BUDGET_BYTES) {
            showToast(
              'المساحة المباشرة لهذه الجمعة امتلأت — أضف الملف كرابط Google Drive بالأسفل.',
              'error'
            );
            break;
          }
          running += dataUrl.length;
          added.push({
            name: file.name,
            url: dataUrl,
            type: 'pdf',
            sizeBytes: file.size,
          });
        } else {
          const dataUrl = await compressImageToDataUrl(file, 820, 0.68);
          if (running + dataUrl.length > MAX_INLINE_BUDGET_BYTES) {
            showToast(
              'المساحة المباشرة لهذه الجمعة امتلأت — أضف الملف كرابط Google Drive بالأسفل.',
              'error'
            );
            break;
          }
          running += dataUrl.length;
          added.push({
            name: file.name,
            url: dataUrl,
            type: 'image',
            sizeBytes: Math.round((dataUrl.length * 3) / 4),
          });
        }
      }
      if (added.length > 0) {
        setSessionAttachments((prev) => [...prev, ...added].slice(0, 10));
        showToast(`تم تجهيز ${added.length} ملف — اضغط حفظ لتثبيتها في يوم ${selectedDate}`);
      }
    } catch {
      showToast('تعذر قراءة الملف', 'error');
    } finally {
      setUploadingFile(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  const handleAddExternalLink = () => {
    const safeUrl = safeExternalUrl(linkUrl);
    if (!safeUrl) {
      showToast('أدخل رابطاً صحيحاً يبدأ بـ https:// (مثل Google Drive أو YouTube)', 'error');
      return;
    }
    if (sessionAttachments.length >= 10) {
      showToast('الحد الأقصى 10 ملفات وروابط لكل جمعة', 'info');
      return;
    }
    const lower = safeUrl.toLowerCase();
    const type: PreparationAttachment['type'] = lower.includes('.pdf')
      ? 'pdf'
      : /\.(png|jpg|jpeg|webp)$/i.test(lower)
        ? 'image'
        : 'file';
    setSessionAttachments((prev) => [
      ...prev,
      {
        name: linkName.trim() || (type === 'pdf' ? 'ملف PDF' : 'ملف / رابط اليوم'),
        url: safeUrl,
        type,
      },
    ]);
    setLinkName('');
    setLinkUrl('');
  };

  const persistMediaOnly = async () => {
    setSavingMediaOnly(true);
    try {
      await createOrGetAttendanceSession(
        serviceId,
        selectedDate,
        sessionTitle.trim() || `اجتماع الجمعة ${selectedDate}`,
        selectedDate.slice(0, 4),
        user,
        {
          lessonTitle: lessonTitle.trim(),
          lessonSummary: lessonSummary.trim(),
          photos: sessionPhotos,
          attachments: sessionAttachments,
        }
      );
      const timeStr = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      setLastSavedAt(timeStr);
      showToast(`تم حفظ صور وملفات جمعة ${selectedDate} بنجاح`);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ الصور والملفات، جرّب تقليل حجم الملفات أو وضع رابط خارجي', 'error');
    } finally {
      setSavingMediaOnly(false);
    }
  };

  const handleSave = async () => {
    if (activeStudents.length === 0) {
      await persistMediaOnly();
      return;
    }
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
          attachments: sessionAttachments,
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
      showToast(`تم حفظ حضور وصور وملفات يوم ${selectedDate} بنجاح`);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ الحضور، تحقق من حجم الملفات والاتصال بالإنترنت', 'error');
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
        title={`حضور ${formatArabicDate(selectedDate)}`}
        subtitle={
          isBoys
            ? 'سجّل حضور المخدومين بالأيقونات وارفع صور أو ملفات PDF الخاصة بهذه الجمعة'
            : 'سجّل حضور المخدومات بالأيقونات وارفع صور أو ملفات PDF الخاصة بهذه الجمعة'
        }
        action={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Button variant="secondary" onClick={onBackToYear}>
              <ArrowRight className="w-4 h-4" />
              <span>كل جمعات السنة</span>
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>طباعة</span>
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الكل'}</span>
            </Button>
          </div>
        }
      />

      {/* Previous / Next Friday Navigation Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <Button size="sm" variant="secondary" onClick={() => shiftDateByDays(-7)}>
          <ChevronRight className="w-4 h-4" />
          <span>الجمعة السابقة</span>
        </Button>
        <div className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
          {selectedDate} · {activeSession ? 'مسجلة مسبقاً (تعديل)' : 'جمعة جديدة'}
        </div>
        <Button size="sm" variant="secondary" onClick={() => shiftDateByDays(7)}>
          <span>الجمعة التالية</span>
          <ChevronLeft className="w-4 h-4" />
        </Button>
      </div>

      {lastSavedAt && (
        <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 px-4 py-3 text-xs text-emerald-300 flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            تم الحفظ بنجاح الساعة {lastSavedAt} — البيانات والصور والملفات تظهر الآن عند أمين الخدمة وفي «خدمتنا».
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
              onChange={(e) => onChangeDate(e.target.value)}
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
                <option key={c.id} value={c.id}>
                  {c.nameAr}
                </option>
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

        {/* Toggle Lesson, Photos & Files Panel */}
        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowMediaPanel((v) => !v)}
            className="text-xs font-semibold text-[var(--accent-text)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>
              {showMediaPanel
                ? `إخفاء تفاصيل الدرس والصور والملفات (${sessionPhotos.length} صورة · ${sessionAttachments.length} ملف)`
                : `إظهار الدرس والصور وملفات PDF (${sessionPhotos.length} صورة · ${sessionAttachments.length} ملف)`}
            </span>
          </button>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => markAllService(true)}>
              تحديد الكل حاضر
            </Button>
            <Button size="sm" variant="ghost" onClick={() => markAllService(false)}>
              إلغاء التحديد
            </Button>
          </div>
        </div>

        {showMediaPanel && (
          <div className="surface-elevated rounded-2xl p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="عنوان الدرس اللي اتشرح">
                <Input
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  placeholder="مثال: الثبات في المسيح"
                />
              </Field>
              <Field label="ملخص سريع لليوم">
                <Input
                  value={lessonSummary}
                  onChange={(e) => setLessonSummary(e.target.value)}
                  placeholder="أهم ما حدث أو تم شرحه في الجمعة..."
                />
              </Field>
            </div>

            {/* Photos Upload */}
            <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>صور اليوم ({sessionPhotos.length}/8)</span>
                </span>
                <div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={uploadingPhoto || sessionPhotos.length >= 8}
                    onClick={() => photoInputRef.current?.click()}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? 'جاري التجهيز...' : 'رفع صور من الجهاز'}</span>
                  </Button>
                </div>
              </div>
              {sessionPhotos.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {sessionPhotos.map((src, i) => (
                    <div
                      key={i}
                      className="relative aspect-video rounded-lg overflow-hidden border border-[var(--border-subtle)] group"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxUrl(src)}
                        className="w-full h-full block cursor-pointer"
                      >
                        <img src={src} alt={`صورة ${i + 1}`} className="w-full h-full object-cover" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSessionPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                        className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/75 text-rose-300 flex items-center justify-center cursor-pointer"
                        title="حذف الصورة"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* PDF / Files / Links Upload */}
            <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-amber-400" />
                    <span>ملفات PDF والروابط ({sessionAttachments.length}/10)</span>
                  </span>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    ارفع PDF أو صور مباشرة، أو ضع رابط Google Drive / YouTube لأي ملف آخر (فيديو، Word، PowerPoint).
                  </p>
                </div>
                <div>
                  <input
                    ref={docInputRef}
                    type="file"
                    accept="application/pdf,image/*"
                    multiple
                    className="hidden"
                    onChange={handleDocUpload}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={uploadingFile || sessionAttachments.length >= 10}
                    onClick={() => docInputRef.current?.click()}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingFile ? 'جاري التجهيز...' : 'رفع PDF / ملف'}</span>
                  </Button>
                </div>
              </div>

              {/* Add External Link */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-5">
                  <Input
                    value={linkName}
                    onChange={(e) => setLinkName(e.target.value)}
                    placeholder="اسم الملف أو الرابط (اختياري)"
                  />
                </div>
                <div className="sm:col-span-5">
                  <Input
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="رابط Drive / PDF / فيديو (https://...)"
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
                    onClick={handleAddExternalLink}
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة</span>
                  </Button>
                </div>
              </div>

              {sessionAttachments.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sessionAttachments.map((att, idx) => {
                    const href = isSafeAttachmentUrl(att.url);
                    const isDataUrl = href?.startsWith('data:') ?? false;
                    return (
                      <div
                        key={`${att.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {att.type === 'pdf' ? (
                            <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                          ) : att.type === 'image' ? (
                            <ImageIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Link2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{att.name}</p>
                            {att.sizeBytes ? (
                              <p className="text-[10px] text-[var(--text-muted)]">
                                {formatFileSize(att.sizeBytes)}
                              </p>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {href && (
                            <a
                              href={href}
                              download={isDataUrl ? att.name : undefined}
                              target={isDataUrl ? undefined : '_blank'}
                              rel={isDataUrl ? undefined : 'noopener noreferrer'}
                              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--accent-text)] hover:bg-[var(--surface-elevated)]"
                              title={isDataUrl ? 'تحميل الملف' : 'فتح الرابط'}
                            >
                              {isDataUrl ? (
                                <Download className="w-3.5 h-3.5" />
                              ) : (
                                <ExternalLink className="w-3.5 h-3.5" />
                              )}
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setSessionAttachments((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            title="إزالة الملف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={savingMediaOnly}
                  onClick={persistMediaOnly}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingMediaOnly ? 'جاري الحفظ...' : 'حفظ الصور والملفات فقط'}</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Live Counters Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs sm:text-sm">
        <div className="text-[var(--text-secondary)]">
          تاريخ:{' '}
          <strong className="text-[var(--text-primary)]">{formatArabicDate(selectedDate)}</strong>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-xs">
          <span className="text-emerald-400">
            الخدمة: {presentCount}/{activeStudents.length} ({attendancePct}%)
          </span>
          <span className="text-blue-400">القداس: {liturgyCount}</span>
          <span className="text-amber-400">التناول: {communionCount}</span>
          {isBoys && <span className="text-[var(--accent-text)]">التونية: {tunicCount}</span>}
        </div>
      </div>

      {/* Icon Toggle List */}
      {activeStudents.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-6 h-6" />}
          title="لا يوجد أسماء لتسجيل الحضور"
          description="يمكنك حفظ صور وملفات هذه الجمعة فقط أو إضافة المخدومين أولاً."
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
                className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap hover:-translate-y-0.5 active:scale-[0.97] ${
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
                <div className="flex items-center gap-3 min-w-[200px]">
                  <Avatar name={s.fullNameAr} src={s.photoUrl} size="md" />
                  <div className="min-w-0">
                    <p className="font-bold text-sm truncate">{s.fullNameAr}</p>
                    <p className="text-xs text-[var(--text-muted)] truncate">
                      {classMap.get(s.classId || '') || s.grade}
                    </p>
                  </div>
                </div>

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

      {/* Bottom Save Bar */}
      <div className="flex flex-wrap justify-between items-center gap-3 pt-2 no-print">
        <Button variant="secondary" onClick={onBackToYear}>
          <ArrowRight className="w-4 h-4" />
          <span>العودة لكل جمعات السنة</span>
        </Button>
        <Button size="lg" onClick={handleSave} disabled={saving}>
          <Save className="w-4 h-4" />
          <span>{saving ? 'جاري حفظ الحضور...' : 'حفظ الحضور والصور والملفات'}</span>
        </Button>
      </div>

      {/* Lightbox */}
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
