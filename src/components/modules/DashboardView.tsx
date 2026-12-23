import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BookOpen,
  Cake,
  CalendarCheck,
  CalendarX2,
  ClipboardList,
  FolderOpen,
  Heart,
  Sparkles,
  UserCheck,
  Users,
  ArrowLeft,
} from 'lucide-react';
import { Avatar, Button, StatTile } from '../ui/Primitives';
import {
  computeAttendanceStats,
  computeMonthlyAttendanceChart,
  computeRewardEligibility,
  formatTodayArabic,
  getUpcomingBirthdays,
} from '../../lib/helpers';
import type {
  AbsenceRequest,
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  NavSectionId,
  Preparation,
  RegistrationRequest,
  Servant,
  ServiceId,
  ServiceSettings,
  Student,
  UserProfile,
} from '../../types';
import { getStudentTerm } from '../../types';

interface DashboardViewProps {
  user: UserProfile;
  serviceId: ServiceId;
  students: Student[];
  servants: Servant[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  registrations: RegistrationRequest[];
  preparations: Preparation[];
  absences: AbsenceRequest[];
  announcements: Announcement[];
  settings: ServiceSettings;
  onNavigate: (section: NavSectionId) => void;
}

export function DashboardView({
  user,
  serviceId,
  students,
  servants,
  sessions,
  records,
  registrations,
  preparations,
  absences,
  announcements,
  settings,
  onNavigate,
}: DashboardViewProps) {
  const activeStudents = students.filter((s) => s.status === 'active');
  const stats = computeAttendanceStats(sessions, records, activeStudents.length, serviceId);
  const chartData = computeMonthlyAttendanceChart(sessions, records, activeStudents.length);
  const rewardEligibility = computeRewardEligibility(
    students,
    sessions,
    records,
    settings.rewardWindowSessions,
    settings.rewardMinPercent
  );
  const eligibleCount = rewardEligibility.filter((r) => r.eligible).length;
  const upcomingBirthdays = getUpcomingBirthdays(students, 30).slice(0, 4);

  const pendingRegistrations = registrations.filter((r) => r.status === 'pending').length;
  const pendingPreparations = preparations.filter(
    (p) => p.status === 'submitted' || p.status === 'under_review'
  ).length;
  const pendingAbsences = absences.filter((a) => a.status === 'pending').length;
  const latestAnnouncements = announcements.filter((a) => a.status === 'published').slice(0, 3);

  // Student-only dashboard view
  if (user.role === 'student') {
    const myStudent = students[0];
    const myRecords = myStudent ? records.filter((r) => r.studentId === myStudent.id) : [];
    const myPresent = myRecords.filter((r) => r.servicePresent).length;
    const myPct = myRecords.length > 0 ? Math.round((myPresent / myRecords.length) * 100) : 0;

    return (
      <div className="space-y-6">
        <div
          className="surface-card rounded-3xl p-6 sm:p-8"
          style={{ background: 'var(--banner-gradient)' }}
        >
          <p className="text-xs text-[var(--text-secondary)] mb-2">{formatTodayArabic()}</p>
          <h1 className="text-2xl sm:text-3xl font-bold">مرحباً بك يا {user.displayName}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            نتمنى لك يوماً مباركاً في خدمة {serviceId === 'boys' ? 'الأولاد' : 'البنات'}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatTile label="نسبة حضوري" value={`${myPct}%`} icon={<CalendarCheck className="w-6 h-6" />} tone="emerald" />
          <StatTile label="مرات الحضور" value={myPresent} icon={<Users className="w-6 h-6" />} tone="accent" />
          <StatTile label="الإعلانات المتاحة" value={latestAnnouncements.length} icon={<Sparkles className="w-6 h-6" />} tone="amber" />
        </div>
        {latestAnnouncements.length > 0 && (
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold">أحدث الإعلانات</h2>
            <div className="divide-y divide-[var(--border-subtle)]">
              {latestAnnouncements.map((a) => (
                <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                  <h3 className="font-semibold text-sm">{a.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Banner (Option A centerpiece) */}
      <div
        className="surface-card rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        style={{ background: 'var(--banner-gradient)' }}
      >
        <div className="space-y-1.5">
          <p className="text-xs text-[var(--text-secondary)]">{formatTodayArabic()}</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)]">
            مرحباً بك يا {user.displayName}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            كنيسة الملاك ميخائيل والأمير تادرس الشطبي · {serviceId === 'boys' ? 'ولاد الأمير' : 'بنات الأمير'} (إعدادي وثانوي)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="primary" onClick={() => onNavigate('our_service')}>
            <FolderOpen className="w-4 h-4" />
            <span>خدمتنا</span>
          </Button>
          <Button variant="secondary" onClick={() => onNavigate('attendance')}>
            <CalendarCheck className="w-4 h-4" />
            <span>تسجيل الحضور</span>
          </Button>
          <Button variant="secondary" onClick={() => onNavigate('students')}>
            <Users className="w-4 h-4" />
            <span>إدارة {getStudentTerm(serviceId, true)}</span>
          </Button>
        </div>
      </div>

      {/* Primary 4 KPI Tiles (Option A horizontal grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatTile
          label="نسبة الحضور"
          value={`${stats.servicePercent}%`}
          subtext={`${stats.totalSessions} اجتماع مسجل`}
          icon={serviceId === 'girls' ? <Heart className="w-6 h-6" /> : <CalendarCheck className="w-6 h-6" />}
          tone={serviceId === 'girls' ? 'rose' : 'emerald'}
        />
        <StatTile
          label={`إجمالي ${getStudentTerm(serviceId, true)}`}
          value={activeStudents.length}
          subtext={`${students.length} سجل شامل المؤرشف`}
          icon={<Users className="w-6 h-6" />}
          tone="accent"
        />
        <StatTile
          label={serviceId === 'boys' ? 'حاضر هذا الأسبوع' : 'حاضرات هذا الأسبوع'}
          value={stats.latestPresent}
          subtext={`غائب: ${stats.latestAbsent}`}
          icon={<CalendarCheck className="w-6 h-6" />}
          tone="accent"
        />
        <StatTile
          label={serviceId === 'boys' ? 'مستحق مكافأة' : 'مستحقة مكافأة'}
          value={eligibleCount}
          subtext={`معيار الالتزام ≥ ${settings.rewardMinPercent}%`}
          icon={<Award className="w-6 h-6" />}
          tone="amber"
        />
      </div>

      {/* Secondary Action Strip (pending tasks from live DB) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          onClick={() => onNavigate('registrations')}
          className="surface-card rounded-xl px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer text-right"
        >
          <span className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <ClipboardList className="w-4 h-4 text-amber-400 shrink-0" />
            <span>طلبات تسجيل معلقة</span>
          </span>
          <span className="font-mono font-bold text-base tabular-nums">{pendingRegistrations}</span>
        </button>
        <button
          onClick={() => onNavigate('preparations')}
          className="surface-card rounded-xl px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer text-right"
        >
          <span className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <BookOpen className="w-4 h-4 text-blue-400 shrink-0" />
            <span>تحضيرات للمراجعة</span>
          </span>
          <span className="font-mono font-bold text-base tabular-nums">{pendingPreparations}</span>
        </button>
        <button
          onClick={() => onNavigate('absences')}
          className="surface-card rounded-xl px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer text-right"
        >
          <span className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <CalendarX2 className="w-4 h-4 text-rose-400 shrink-0" />
            <span>طلبات اعتذار</span>
          </span>
          <span className="font-mono font-bold text-base tabular-nums">{pendingAbsences}</span>
        </button>
        <button
          onClick={() => onNavigate('servants')}
          className="surface-card rounded-xl px-4 py-3 flex items-center justify-between gap-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer text-right"
        >
          <span className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{serviceId === 'boys' ? 'الخدام النشطون' : 'الخادمات النشطات'}</span>
          </span>
          <span className="font-mono font-bold text-base tabular-nums">
            {servants.filter((s) => s.status === 'active').length}
          </span>
        </button>
      </div>

      {/* Main 2-Column Row: Monthly Chart + Upcoming Events */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Attendance Chart */}
        <div className="lg:col-span-7 surface-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-lg font-bold">نسبة الحضور خلال الأشهر</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                مبنية على الاجتماعات المسجلة فعلياً فقط
              </p>
            </div>
            <button
              onClick={() => onNavigate('reports')}
              className="text-xs text-[var(--accent-text)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>التفاصيل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          {chartData.length === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center gap-3 text-[var(--text-secondary)]">
              <CalendarCheck className="w-8 h-8 opacity-50" />
              <p className="text-sm">لا توجد جلسات حضور مسجلة بعد</p>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('attendance')}>
                ابدأ تسجيل أول اجتماع جمعة
              </Button>
            </div>
          ) : (
            <div className="flex-1 min-h-[250px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={chartData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#94a3b8', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(148,163,184,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0e1630',
                      border: '1px solid rgba(148,163,184,0.2)',
                      borderRadius: '12px',
                      color: '#f1f5f9',
                      fontSize: '12px',
                    }}
                    formatter={(value: unknown) => [`${String(value)}%`, 'نسبة الحضور']}
                  />
                  <Bar
                    dataKey="percent"
                    fill="var(--chart-bar)"
                    radius={[10, 10, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Upcoming Birthdays & Events */}
        <div className="lg:col-span-5 surface-card rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="text-lg font-bold">أقرب الأحداث وأعياد الميلاد</h2>
            <button
              onClick={() => onNavigate('birthdays')}
              className="text-xs text-[var(--accent-text)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>عرض الكل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
          {upcomingBirthdays.length === 0 && latestAnnouncements.length === 0 ? (
            <div className="flex-1 min-h-[220px] flex flex-col items-center justify-center text-center gap-2 text-[var(--text-secondary)]">
              <Cake className="w-8 h-8 opacity-50" />
              <p className="text-sm">لا توجد أعياد ميلاد خلال 30 يوماً أو إعلانات منشورة</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] flex-1">
              {upcomingBirthdays.map((item) => (
                <div key={item.student.id} className="py-3 first:pt-0 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={item.student.fullNameAr} src={item.student.photoUrl} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">عيد ميلاد {item.student.fullNameAr}</p>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {item.dateLabel} · يتم {item.upcomingAge} سنة
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[var(--accent-text)] shrink-0">
                    {item.daysUntil === 0 ? 'اليوم' : `بعد ${item.daysUntil} يوم`}
                  </span>
                </div>
              ))}
              {latestAnnouncements.slice(0, 2).map((ann) => (
                <div key={ann.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{ann.title}</p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">{ann.body}</p>
                  </div>
                  <button
                    onClick={() => onNavigate('announcements')}
                    className="text-xs text-[var(--accent-text)] hover:underline shrink-0 cursor-pointer"
                  >
                    قراءة
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Fellowship Footer Banner (Option A bottom ribbon) */}
      <div
        className="surface-card rounded-2xl px-6 py-4 flex items-center justify-between gap-4"
        style={{ background: 'var(--banner-gradient)' }}
      >
        <div className="flex items-center gap-3">
          {serviceId === 'girls' ? (
            <Heart className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
          ) : (
            <Sparkles className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
          )}
          <span className="font-bold text-base">
            {serviceId === 'boys' ? 'معاً في خدمة أفضل' : 'معاً في محبة المسيح'}
          </span>
        </div>
        <button
          onClick={() => onNavigate('exports')}
          className="text-xs font-medium text-[var(--text-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <span>تصدير تقرير الخدمة</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
