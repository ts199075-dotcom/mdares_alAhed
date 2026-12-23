import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, BarChart3, BellRing, Cake, CheckCircle2 } from 'lucide-react';
import {
  Avatar,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  StatTile,
  useToast,
} from '../ui/Primitives';
import {
  calculateAge,
  computeAttendanceStats,
  computeRewardEligibility,
  getUpcomingBirthdays,
  isBirthdayTodayCairo,
} from '../../lib/helpers';
import { awardReward, recordBirthdayNotification } from '../../lib/db';
import type {
  AttendanceRecord,
  AttendanceSession,
  RewardRecord,
  ServiceClass,
  ServiceId,
  ServiceSettings,
  Student,
  UserProfile,
} from '../../types';

export function ReportsView({
  serviceId,
  students,
  classes,
  sessions,
  records,
}: {
  serviceId: ServiceId;
  students: Student[];
  classes: ServiceClass[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
}) {
  const [period, setPeriod] = useState<'weekly' | 'monthly' | 'quarterly' | 'semiannual' | 'annual'>('monthly');

  const scopedSessions = useMemo(() => {
    const now = new Date();
    const daysMap = { weekly: 7, monthly: 31, quarterly: 92, semiannual: 183, annual: 366 };
    const cutoff = new Date(now.getTime() - daysMap[period] * 24 * 60 * 60 * 1000);
    return sessions.filter((s) => new Date(`${s.date}T12:00:00Z`) >= cutoff);
  }, [sessions, period]);

  const scopedIds = useMemo(() => new Set(scopedSessions.map((s) => s.id)), [scopedSessions]);
  const scopedRecords = useMemo(() => records.filter((r) => scopedIds.has(r.sessionId)), [records, scopedIds]);
  const activeStudents = students.filter((s) => s.status === 'active');
  const stats = computeAttendanceStats(scopedSessions, scopedRecords, activeStudents.length, serviceId);

  const classChart = useMemo(() => {
    return classes.map((c) => {
      const cStudents = new Set(activeStudents.filter((s) => s.classId === c.id).map((s) => s.id));
      const cRecs = scopedRecords.filter((r) => cStudents.has(r.studentId));
      const present = cRecs.filter((r) => r.servicePresent).length;
      const pct = cRecs.length > 0 ? Math.round((present / cRecs.length) * 100) : 0;
      return { name: c.nameAr, percent: pct };
    });
  }, [classes, activeStudents, scopedRecords]);

  const rankings = useMemo(() => {
    if (scopedSessions.length === 0) return [];
    return activeStudents
      .map((s) => {
        const sr = scopedRecords.filter((r) => r.studentId === s.id);
        const attended = sr.filter((r) => r.servicePresent).length;
        const pct = Math.round((attended / scopedSessions.length) * 100);
        return { student: s, attended, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [activeStudents, scopedRecords, scopedSessions]);

  const followUpNeeded = rankings.filter((r) => r.pct < 50);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="التقارير والتحليلات"
        subtitle="إحصائيات دقيقة محسوبة من جلسات الجمعة المسجلة فعلياً"
        action={
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)]">
            {([
              ['weekly', 'أسبوعي'],
              ['monthly', 'شهري'],
              ['quarterly', 'ربع سنوي'],
              ['semiannual', 'نصف سنوي'],
              ['annual', 'سنوي'],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setPeriod(k)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap ${
                  period === k ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)] hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile label="الاجتماعات المسجلة" value={stats.totalSessions} icon={<BarChart3 className="w-5 h-5" />} tone="accent" />
        <StatTile label="نسبة حضور الخدمة" value={`${stats.servicePercent}%`} icon={<BarChart3 className="w-5 h-5" />} tone="emerald" />
        <StatTile label="نسبة القداس" value={`${stats.liturgyPercent}%`} icon={<BarChart3 className="w-5 h-5" />} tone="amber" />
        <StatTile
          label={serviceId === 'boys' ? 'نسبة التونية' : 'نسبة التناول'}
          value={`${serviceId === 'boys' ? stats.tunicPercent : stats.communionPercent}%`}
          icon={<BarChart3 className="w-5 h-5" />}
          tone="rose"
        />
      </div>

      {classChart.length > 0 && (
        <div className="surface-card rounded-2xl p-6">
          <h3 className="text-base font-bold mb-4">مقارنة أداء الفصول</h3>
          <div dir="ltr" className="w-full h-[240px]">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={classChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
                <Tooltip contentStyle={{ backgroundColor: '#0e1630', border: '1px solid rgba(148,163,184,0.2)', borderRadius: '12px', color: '#fff' }} />
                <Bar dataKey="percent" fill="var(--chart-bar)" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold">الأكثر التزاماً بالحضور</h3>
          {rankings.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">لا توجد بيانات حضور في هذه الفترة.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {rankings.slice(0, 6).map((r) => (
                <div key={r.student.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span>{r.student.fullNameAr}</span>
                  <span className="font-mono tabular-nums text-emerald-400">{r.pct}% ({r.attended}/{scopedSessions.length})</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="surface-card rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold">يحتاجون افتقاد ومتابعة</h3>
          {followUpNeeded.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">ممتاز! لا توجد غيابات متكررة حالياً.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {followUpNeeded.slice(0, 6).map((r) => (
                <div key={r.student.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span>{r.student.fullNameAr}</span>
                  <span className="font-mono tabular-nums text-rose-400">{r.pct}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function RewardsView({
  user,
  serviceId,
  students,
  sessions,
  records,
  rewards,
  settings,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  students: Student[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  rewards: RewardRecord[];
  settings: ServiceSettings;
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [selected, setSelected] = useState<ReturnType<typeof computeRewardEligibility>[number] | null>(null);
  const [rewardTitle, setRewardTitle] = useState('شهادة تقدير وهدية شهرية');
  const [notes, setNotes] = useState('');

  const eligibility = useMemo(
    () =>
      computeRewardEligibility(
        students,
        sessions,
        records,
        settings.rewardWindowSessions,
        settings.rewardMinPercent
      ),
    [students, sessions, records, settings]
  );

  const handleConfirmAward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await awardReward(
        {
          serviceId,
          studentId: selected.student.id,
          studentName: selected.student.fullNameAr,
          classId: selected.student.classId,
          periodType: 'monthly',
          periodLabel: new Date().toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' }),
          attendancePercent: selected.attendancePercent,
          sessionsCount: selected.sessionsCount,
          attendedCount: selected.attendedCount,
          rewardTitle,
          notes,
          awardedBy: user.uid,
        },
        user
      );
      showToast('تم تسجيل المكافأة بنجاح');
      setSelected(null);
      await onRefresh();
    } catch {
      showToast('تعذر تسجيل المكافأة', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="نظام المكافآت الشهرية"
        subtitle={`المعيار الحالي: آخر ${settings.rewardWindowSessions} اجتماعات بنسبة ≥ ${settings.rewardMinPercent}% (يُعتمد يدوياً بواسطة أمين الخدمة)`}
      />

      {eligibility.length === 0 ? (
        <EmptyState
          icon={<Award className="w-6 h-6" />}
          title="لا توجد بيانات كافية لحساب الاستحقاق"
          description="قم بتسجيل جلسات حضور الجمعة أولاً ليتم حساب المستحقين تلقائياً."
        />
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[var(--surface-elevated)] text-xs text-[var(--text-secondary)]">
              <tr>
                <th className="py-3.5 px-4 text-right">الاسم</th>
                <th className="py-3.5 px-4 text-center">الحضور</th>
                <th className="py-3.5 px-4 text-center">النسبة</th>
                <th className="py-3.5 px-4 text-center">الاستحقاق</th>
                <th className="py-3.5 px-4 text-left">اعتماد</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {eligibility.map((item) => (
                <tr key={item.student.id}>
                  <td className="py-3 px-4 font-semibold">{item.student.fullNameAr}</td>
                  <td className="py-3 px-4 text-center font-mono tabular-nums">{item.attendedCount}/{item.sessionsCount}</td>
                  <td className="py-3 px-4 text-center font-mono tabular-nums">{item.attendancePercent}%</td>
                  <td className="py-3 px-4 text-center">
                    <span className={item.eligible ? 'text-emerald-400 text-xs font-semibold' : 'text-[var(--text-muted)] text-xs'}>
                      {item.eligible ? 'مستحق' : 'غير مستحق'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-left">
                    {item.eligible && (
                      <Button size="sm" variant="secondary" onClick={() => setSelected(item)}>
                        <Award className="w-3.5 h-3.5" />
                        <span>منح مكافأة</span>
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rewards.length > 0 && (
        <div className="surface-card rounded-2xl p-6 space-y-3">
          <h3 className="text-base font-bold">سجل المكافآت المعتمدة</h3>
          <div className="divide-y divide-[var(--border-subtle)]">
            {rewards.map((r) => (
              <div key={r.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-semibold">{r.studentName}</span>
                  <span className="mx-2 text-[var(--text-muted)]">·</span>
                  <span className="text-xs text-[var(--text-secondary)]">{r.rewardTitle}</span>
                </div>
                <span className="text-xs text-[var(--accent-text)]">{r.periodLabel} ({r.attendancePercent}%)</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="تأكيد منح مكافأة" maxWidth="max-w-md">
        <form onSubmit={handleConfirmAward} className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            اعتماد مكافأة لـ <strong className="text-[var(--text-primary)]">{selected?.student.fullNameAr}</strong> بنسبة حضور {selected?.attendancePercent}%.
          </p>
          <Field label="وصف المكافأة" required>
            <Input required value={rewardTitle} onChange={(e) => setRewardTitle(e.target.value)} />
          </Field>
          <Field label="ملاحظات">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setSelected(null)}>إلغاء</Button>
            <Button type="submit">تأكيد واعتماد</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function BirthdaysView({
  user,
  serviceId,
  students,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  students: Student[];
}) {
  const { showToast } = useToast();
  const upcoming = useMemo(() => getUpcomingBirthdays(students, 60), [students]);

  const handleNotifyToday = async () => {
    const todays = students.filter((s) => s.status === 'active' && isBirthdayTodayCairo(s.birthDate));
    if (todays.length === 0) {
      showToast('لا توجد أعياد ميلاد اليوم بتوقيت القاهرة', 'info');
      return;
    }
    for (const s of todays) {
      await recordBirthdayNotification(serviceId, s, calculateAge(s.birthDate) || 0, user);
    }
    showToast(`تم تسجيل وإرسال ${todays.length} إشعار عيد ميلاد بدون تكرار`);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="أعياد الميلاد"
        subtitle="التوقيت المعتمد للتنبيهات التلقائية: 12:00 منتصف الليل بتوقيت القاهرة (Africa/Cairo) عبر Cloud Functions"
        action={
          <Button variant="secondary" onClick={handleNotifyToday}>
            <BellRing className="w-4 h-4" />
            <span>فحص أعياد اليوم</span>
          </Button>
        }
      />

      {upcoming.length === 0 ? (
        <EmptyState
          icon={<Cake className="w-6 h-6" />}
          title="لا توجد أعياد ميلاد خلال الـ 60 يوماً القادمة"
          description="ستظهر التذكيرات هنا تلقائياً فور إضافة تواريخ ميلاد المخدومين."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {upcoming.map((item) => (
            <div key={item.student.id} className="surface-card rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={item.student.fullNameAr} src={item.student.photoUrl} size="lg" />
                <div className="min-w-0">
                  <h3 className="font-bold text-sm truncate">{item.student.fullNameAr}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {item.dateLabel} · يتم {item.upcomingAge} سنة
                  </p>
                </div>
              </div>
              <span className={`text-xs font-semibold shrink-0 ${item.daysUntil === 0 ? 'text-emerald-400' : 'text-[var(--accent-text)]'}`}>
                {item.daysUntil === 0 ? 'اليوم' : `بعد ${item.daysUntil} يوم`}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="surface-elevated rounded-2xl p-4 flex items-center gap-3 text-xs text-[var(--text-secondary)]">
        <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
        <span>
          كود المهمة المجدولة (Scheduled Cloud Function) جاهز في ملف <code className="font-mono text-[var(--text-primary)]">functions/src/index.ts</code> للنشر على خطة Firebase Blaze.
        </span>
      </div>
    </div>
  );
}
