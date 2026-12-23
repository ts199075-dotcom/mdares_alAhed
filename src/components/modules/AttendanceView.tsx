import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Check, Printer, Save, Search } from 'lucide-react';
import {
  Avatar,
  Button,
  EmptyState,
  Input,
  SectionHeader,
  Select,
  useToast,
} from '../ui/Primitives';
import { createOrGetAttendanceSession, saveAttendanceBatch } from '../../lib/db';
import { formatArabicDate, getTodayISO } from '../../lib/helpers';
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
  const { showToast } = useToast();
  const isBoys = serviceId === 'boys';

  // Student-only self attendance view
  if (user.role === 'student') {
    const me = students[0];
    const myRecords = me ? records.filter((r) => r.studentId === me.id) : [];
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

  const [selectedDate, setSelectedDate] = useState(sessions[0]?.date || getTodayISO());
  const [sessionTitle, setSessionTitle] = useState(`اجتماع الجمعة ${selectedDate}`);
  const [classFilter, setClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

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
  }, [activeSession, records, students, selectedDate, isBoys]);

  const toggleField = (studentId: string, field: keyof Omit<RowDraft, 'notes'>) => {
    setDrafts((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: !prev[studentId]?.[field],
      },
    }));
  };

  const markAllService = (value: boolean) => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const s of activeStudents) {
        next[s.id] = { ...next[s.id], servicePresent: value };
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (activeStudents.length === 0) return;
    setSaving(true);
    try {
      const session = await createOrGetAttendanceSession(
        serviceId,
        selectedDate,
        sessionTitle,
        '2026-2027',
        user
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
      showToast(`تم حفظ سجل حضور يوم ${selectedDate} بنجاح`);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ الحضور، تحقق من الصلاحيات', 'error');
    } finally {
      setSaving(false);
    }
  };

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nameAr])), [classes]);
  const presentCount = activeStudents.filter((s) => drafts[s.id]?.servicePresent).length;
  const attendancePct =
    activeStudents.length > 0 ? Math.round((presentCount / activeStudents.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="تسجيل الحضور والغياب الأسبوعي"
        subtitle={
          isBoys
            ? 'يشمل الخدمة والقداس والتناول والتونية — بدون تكرار للسجلات'
            : 'يشمل الخدمة والقداس والتناول — بدون تكرار للسجلات'
        }
        action={
          <>
            <Button variant="secondary" onClick={() => window.print()} className="no-print">
              <Printer className="w-4 h-4" />
              <span>طباعة الكشف</span>
            </Button>
            <Button onClick={handleSave} disabled={saving || activeStudents.length === 0} className="no-print">
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الحضور'}</span>
            </Button>
          </>
        }
      />

      {/* Session Controls */}
      <div className="surface-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        <div>
          <label className="text-[11px] text-[var(--text-muted)] block mb-1">تاريخ الجمعة</label>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
        <div>
          <label className="text-[11px] text-[var(--text-muted)] block mb-1">عنوان الاجتماع</label>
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

      {/* Summary & Bulk Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="text-sm text-[var(--text-secondary)]">
          تاريخ: <strong className="text-[var(--text-primary)]">{formatArabicDate(selectedDate)}</strong>
          <span className="mx-2">·</span>
          الحضور: <strong className="font-mono tabular-nums text-[var(--accent-text)]">{presentCount}/{activeStudents.length} ({attendancePct}%)</strong>
        </div>
        <div className="flex items-center gap-2 no-print">
          <Button size="sm" variant="secondary" onClick={() => markAllService(true)}>تحديد الكل حاضر</Button>
          <Button size="sm" variant="ghost" onClick={() => markAllService(false)}>إلغاء التحديد</Button>
        </div>
      </div>

      {/* Attendance Sheet Table */}
      {activeStudents.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-6 h-6" />}
          title="لا يوجد أسماء لتسجيل الحضور"
          description="أضف المخدومين أولاً أو عدّل خيارات الفلترة."
        />
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--surface-elevated)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3.5 px-4 text-right font-semibold">الاسم والفصل</th>
                  <th className="py-3.5 px-3 text-center font-semibold">الخدمة</th>
                  <th className="py-3.5 px-3 text-center font-semibold">القداس</th>
                  <th className="py-3.5 px-3 text-center font-semibold">التناول</th>
                  {isBoys && <th className="py-3.5 px-3 text-center font-semibold">التونية</th>}
                  <th className="py-3.5 px-4 text-right font-semibold">ملاحظات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {activeStudents.map((s) => {
                  const row = drafts[s.id] || {
                    servicePresent: false,
                    liturgyPresent: false,
                    communionPresent: false,
                    tunicPresent: false,
                    notes: '',
                  };
                  const toggleBtn = (active: boolean, onClick: () => void, label: string) => (
                    <button
                      type="button"
                      onClick={onClick}
                      aria-label={label}
                      className={`w-9 h-9 rounded-xl mx-auto flex items-center justify-center border transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                          : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-transparent hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  );
                  return (
                    <tr key={s.id} className="hover:bg-[var(--surface-elevated)]/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <Avatar name={s.fullNameAr} src={s.photoUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{s.fullNameAr}</p>
                            <p className="text-xs text-[var(--text-muted)] truncate">
                              {classMap.get(s.classId || '') || s.grade}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {toggleBtn(row.servicePresent, () => toggleField(s.id, 'servicePresent'), 'حضور الخدمة')}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {toggleBtn(row.liturgyPresent, () => toggleField(s.id, 'liturgyPresent'), 'حضور القداس')}
                      </td>
                      <td className="py-3 px-3 text-center">
                        {toggleBtn(row.communionPresent, () => toggleField(s.id, 'communionPresent'), 'التناول')}
                      </td>
                      {isBoys && (
                        <td className="py-3 px-3 text-center">
                          {toggleBtn(row.tunicPresent, () => toggleField(s.id, 'tunicPresent'), 'التونية')}
                        </td>
                      )}
                      <td className="py-3 px-4 min-w-[160px]">
                        <Input
                          value={row.notes}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [s.id]: { ...row, notes: e.target.value },
                            }))
                          }
                          placeholder="ملاحظة..."
                          className="min-h-[34px] py-1 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
