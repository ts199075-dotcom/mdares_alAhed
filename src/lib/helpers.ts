import * as XLSX from 'xlsx';
import type {
  AttendanceRecord,
  AttendanceSession,
  ServiceId,
  Student,
  UserProfile,
  PermissionKey,
} from '../types';
import { BOOTSTRAPPED_OWNER_EMAIL } from './firebase';

export const HOBBIES_BOYS: string[] = [
  'كرة القدم',
  'كرة السلة',
  'السباحة',
  'تنس الطاولة',
  'الشطرنج',
  'الرياضة واللياقة',
  'القراءة',
  'الرسم والتصميم',
  'الموسيقى والعزف',
  'الترانيم والكورال',
  'المسرح والتمثيل',
  'التصوير والمونتاج',
  'البرمجة والتقنية',
  'الكشافة والرحلات',
  'الكتابة والشعر',
  'الأعمال اليدوية',
];

export const HOBBIES_GIRLS: string[] = [
  'الرسم والتلوين',
  'التصميم الجرافيكي',
  'الأشغال اليدوية والكروشيه',
  'القراءة والكتابة',
  'الترانيم والكورال',
  'الموسيقى والعزف',
  'المسرح والتمثيل',
  'التصوير والمونتاج',
  'الطبخ والحلويات',
  'السباحة',
  'كرة السلة / اليد',
  'الرياضة واللياقة',
  'التنسيق والديكور',
  'اللغات والخطابة',
  'الكشافة والرحلات',
  'خدمة الطفولة والأنشطة',
];

export function getHobbiesByService(serviceId: ServiceId): string[] {
  return serviceId === 'girls' ? HOBBIES_GIRLS : HOBBIES_BOYS;
}

export function isOwnerEmail(email?: string | null, verified?: boolean): boolean {
  return Boolean(verified && email && email.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL);
}

export function hasPermission(user: UserProfile | null, perm: PermissionKey): boolean {
  if (!user || user.status !== 'active') return false;
  if (user.role === 'admin') return true;
  if (user.role === 'assistant') {
    return Array.isArray(user.permissions) && user.permissions.includes(perm);
  }
  if (user.role === 'servant') {
    const servantAllowed: PermissionKey[] = [
      'view_students',
      'manage_attendance',
      'manage_preparations',
      'manage_followups',
    ];
    return (
      servantAllowed.includes(perm) &&
      (Array.isArray(user.permissions) && user.permissions.includes(perm)
        ? true
        : perm === 'view_students' || perm === 'manage_preparations')
    );
  }
  return false;
}

export function safeExternalUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return null;
}

export function calculateAge(birthDate?: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age -= 1;
  }
  return Math.max(0, age);
}

export function getUpcomingBirthdays(
  students: Student[],
  daysWindow = 30
): Array<{ student: Student; daysUntil: number; upcomingAge: number; dateLabel: string }> {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return students
    .filter((s) => s.status === 'active' && Boolean(s.birthDate))
    .map((student) => {
      const dob = new Date(student.birthDate);
      if (Number.isNaN(dob.getTime())) return null;
      let next = new Date(todayStart.getFullYear(), dob.getMonth(), dob.getDate());
      if (next < todayStart) {
        next = new Date(todayStart.getFullYear() + 1, dob.getMonth(), dob.getDate());
      }
      const diffMs = next.getTime() - todayStart.getTime();
      const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
      const upcomingAge = next.getFullYear() - dob.getFullYear();
      const dateLabel = next.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
      return { student, daysUntil, upcomingAge, dateLabel };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null && item.daysUntil <= daysWindow)
    .sort((a, b) => a.daysUntil - b.daysUntil);
}

export function isBirthdayTodayCairo(birthDate?: string): boolean {
  if (!birthDate) return false;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return false;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const m = Number(parts.find((p) => p.type === 'month')?.value);
  const d = Number(parts.find((p) => p.type === 'day')?.value);
  return dob.getMonth() + 1 === m && dob.getDate() === d;
}

export function formatArabicDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('ar-EG', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatTodayArabic(): string {
  return new Date().toLocaleDateString('ar-EG', {
    timeZone: 'Africa/Cairo',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getTodayISO(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function computeAttendanceStats(
  sessions: AttendanceSession[],
  records: AttendanceRecord[],
  activeStudentsCount: number,
  serviceId: ServiceId
) {
  const totalSessions = sessions.length;
  if (totalSessions === 0 || activeStudentsCount === 0) {
    return {
      totalSessions,
      servicePercent: 0,
      liturgyPercent: 0,
      communionPercent: 0,
      tunicPercent: 0,
      latestPresent: 0,
      latestAbsent: 0,
    };
  }
  const latestSession = [...sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
  const latestRecords = records.filter((r) => r.sessionId === latestSession.id);
  const latestPresent = latestRecords.filter((r) => r.servicePresent).length;
  const latestAbsent = Math.max(0, activeStudentsCount - latestPresent);

  const servicePresentCount = records.filter((r) => r.servicePresent).length;
  const liturgyCount = records.filter((r) => r.liturgyPresent).length;
  const communionCount = records.filter((r) => r.communionPresent).length;
  const tunicCount = serviceId === 'boys' ? records.filter((r) => r.tunicPresent).length : 0;
  const denominator = Math.max(1, records.length);

  return {
    totalSessions,
    servicePercent: Math.round((servicePresentCount / denominator) * 100),
    liturgyPercent: Math.round((liturgyCount / denominator) * 100),
    communionPercent: Math.round((communionCount / denominator) * 100),
    tunicPercent: serviceId === 'boys' ? Math.round((tunicCount / denominator) * 100) : 0,
    latestPresent,
    latestAbsent,
  };
}

export function computeMonthlyAttendanceChart(
  sessions: AttendanceSession[],
  records: AttendanceRecord[],
  activeStudentsCount: number
): Array<{ month: string; percent: number; sessions: number }> {
  const buckets = new Map<string, { label: string; present: number; total: number; sessionIds: Set<string> }>();
  const sortedSessions = [...sessions].sort((a, b) => a.date.localeCompare(b.date));

  for (const s of sortedSessions) {
    const key = s.date.slice(0, 7);
    const d = new Date(`${s.date}T12:00:00Z`);
    const label = Number.isNaN(d.getTime())
      ? key
      : d.toLocaleDateString('ar-EG', { month: 'long' });
    if (!buckets.has(key)) {
      buckets.set(key, { label, present: 0, total: 0, sessionIds: new Set() });
    }
    const bucket = buckets.get(key)!;
    bucket.sessionIds.add(s.id);
    const sessionRecords = records.filter((r) => r.sessionId === s.id);
    bucket.present += sessionRecords.filter((r) => r.servicePresent).length;
    bucket.total += Math.max(sessionRecords.length, activeStudentsCount);
  }

  return Array.from(buckets.values())
    .slice(-6)
    .map((b) => ({
      month: b.label,
      percent: b.total > 0 ? Math.round((b.present / b.total) * 100) : 0,
      sessions: b.sessionIds.size,
    }));
}

export function computeRewardEligibility(
  students: Student[],
  sessions: AttendanceSession[],
  records: AttendanceRecord[],
  windowSessions = 4,
  minPercent = 75
) {
  const recentSessions = [...sessions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, windowSessions);
  const sessionIds = new Set(recentSessions.map((s) => s.id));
  const sessionsCount = recentSessions.length;

  if (sessionsCount === 0) return [];

  return students
    .filter((s) => s.status === 'active')
    .map((student) => {
      const sRecords = records.filter(
        (r) => r.studentId === student.id && sessionIds.has(r.sessionId)
      );
      const attendedCount = sRecords.filter((r) => r.servicePresent).length;
      const liturgyCount = sRecords.filter((r) => r.liturgyPresent).length;
      const attendancePercent = Math.round((attendedCount / sessionsCount) * 100);
      return {
        student,
        sessionsCount,
        attendedCount,
        liturgyCount,
        attendancePercent,
        eligible: attendancePercent >= minPercent,
      };
    })
    .sort((a, b) => b.attendancePercent - a.attendancePercent || b.attendedCount - a.attendedCount);
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, string | number | boolean>[]) {
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}
