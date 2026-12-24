export type ServiceId = 'boys' | 'girls';

export type UserRole = 'admin' | 'assistant' | 'servant' | 'student';

export type UserStatus = 'active' | 'pending' | 'suspended';

export type PermissionKey =
  | 'view_students'
  | 'add_students'
  | 'edit_students'
  | 'archive_students'
  | 'approve_registrations'
  | 'manage_servants'
  | 'manage_attendance'
  | 'edit_attendance'
  | 'view_reports'
  | 'export_reports'
  | 'manage_preparations'
  | 'review_preparations'
  | 'manage_absences'
  | 'manage_announcements'
  | 'manage_notifications'
  | 'manage_classes'
  | 'manage_followups'
  | 'manage_rewards'
  | 'manage_settings';

export const ALL_PERMISSIONS: { key: PermissionKey; labelAr: string; group: string }[] = [
  { key: 'view_students', labelAr: 'عرض المخدومين', group: 'المخدومين' },
  { key: 'add_students', labelAr: 'إضافة مخدومين', group: 'المخدومين' },
  { key: 'edit_students', labelAr: 'تعديل المخدومين', group: 'المخدومين' },
  { key: 'archive_students', labelAr: 'أرشفة المخدومين', group: 'المخدومين' },
  { key: 'approve_registrations', labelAr: 'اعتماد طلبات التسجيل', group: 'المخدومين' },
  { key: 'manage_servants', labelAr: 'إدارة الخدام', group: 'الإدارة' },
  { key: 'manage_classes', labelAr: 'إدارة الفصول', group: 'الإدارة' },
  { key: 'manage_attendance', labelAr: 'تسجيل الحضور والغياب', group: 'الحضور' },
  { key: 'edit_attendance', labelAr: 'تعديل سجلات الحضور', group: 'الحضور' },
  { key: 'view_reports', labelAr: 'عرض التقارير والإحصائيات', group: 'التقارير' },
  { key: 'export_reports', labelAr: 'تصدير التقارير', group: 'التقارير' },
  { key: 'manage_rewards', labelAr: 'إدارة المكافآت', group: 'التقارير' },
  { key: 'manage_preparations', labelAr: 'إدارة التحضيرات', group: 'الخدمة' },
  { key: 'review_preparations', labelAr: 'مراجعة واعتماد التحضيرات', group: 'الخدمة' },
  { key: 'manage_absences', labelAr: 'إدارة طلبات الاعتذار', group: 'الخدمة' },
  { key: 'manage_followups', labelAr: 'الافتقاد والمتابعة الرعوية', group: 'الخدمة' },
  { key: 'manage_announcements', labelAr: 'إدارة الإعلانات', group: 'التواصل' },
  { key: 'manage_notifications', labelAr: 'إدارة الإشعارات', group: 'التواصل' },
  { key: 'manage_settings', labelAr: 'إدارة الإعدادات', group: 'الإدارة' },
];

export const ROLE_LABELS_AR: Record<UserRole, string> = {
  admin: 'باصون · أمين الخدمة',
  assistant: 'باصون · أمين مساعد',
  servant: 'باصون · خادم',
  student: 'مخدوم',
};

export const ROLE_LABELS_GIRLS_AR: Record<UserRole, string> = {
  admin: 'تاسوني · أمينة الخدمة',
  assistant: 'تاسوني · أمينة مساعدة',
  servant: 'تاسوني · خادمة',
  student: 'مخدومة',
};

export function getRoleLabel(role: UserRole, serviceId: ServiceId): string {
  return serviceId === 'girls' ? ROLE_LABELS_GIRLS_AR[role] : ROLE_LABELS_AR[role];
}

export function getLeaderTitle(serviceId: ServiceId): string {
  return serviceId === 'girls' ? 'تاسوني' : 'باصون';
}

export function formatDisplayName(
  name: string,
  role: UserRole,
  serviceId: ServiceId
): string {
  const raw = (name || '').trim();
  if (role === 'student') return raw;
  const cleaned = raw
    .replace(/^(أ\.|أستاذة|أستاذ|م\.|د\.)\s*/u, '')
    .trim();
  if (!cleaned) return getLeaderTitle(serviceId);
  if (cleaned.startsWith('باصون') || cleaned.startsWith('تاسوني')) {
    // Normalize if legacy title doesn't match service
    if (serviceId === 'girls' && cleaned.startsWith('باصون')) {
      return cleaned.replace(/^باصون\s*/u, 'تاسوني ');
    }
    if (serviceId === 'boys' && cleaned.startsWith('تاسوني')) {
      return cleaned.replace(/^تاسوني\s*/u, 'باصون ');
    }
    return cleaned;
  }
  return `${getLeaderTitle(serviceId)} ${cleaned}`;
}

export function getServiceLabel(serviceId: ServiceId): string {
  return serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات';
}

export function getStudentTerm(serviceId: ServiceId, plural = false): string {
  if (plural) return serviceId === 'boys' ? 'المخدومين' : 'المخدومات';
  return serviceId === 'boys' ? 'المخدوم' : 'المخدومة';
}

export function getServantTerm(serviceId: ServiceId, plural = false): string {
  if (plural) return serviceId === 'boys' ? 'الخدام (باصون)' : 'الخادمات (تاسوني)';
  return serviceId === 'boys' ? 'باصون' : 'تاسوني';
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  phone?: string;
  serviceId: ServiceId;
  role: UserRole;
  status: UserStatus;
  permissions: PermissionKey[];
  assignedClassIds?: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface RegistrationRequest {
  id: string;
  serviceId: ServiceId;
  applicantType?: 'student' | 'servant';
  submitterUid: string;
  fullNameAr: string;
  fullNameEn?: string;
  email?: string;
  photoUrl?: string;
  birthDate: string;
  gender: 'male' | 'female';
  address?: string;
  phone: string;
  parentName?: string;
  parentPhone: string;
  parentRelationship?: string;
  emergencyContact?: string;
  schoolName?: string;
  education?: string;
  educationalLevel?: string;
  responsibilities?: string;
  stage: 'middle' | 'high';
  grade: string;
  academicYear?: string;
  classId?: string;
  hobbies?: string;
  talents?: string;
  skills?: string;
  interests?: string;
  notes?: string;
  customFields?: Record<string, string>;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Student {
  id: string;
  serviceId: ServiceId;
  userId?: string;
  fullNameAr: string;
  fullNameEn?: string;
  photoUrl?: string;
  birthDate: string;
  gender: 'male' | 'female';
  address?: string;
  phone?: string;
  parentName?: string;
  parentPhone?: string;
  parentRelationship?: string;
  emergencyContact?: string;
  schoolName?: string;
  stage: 'middle' | 'high';
  grade: string;
  academicYear?: string;
  classId?: string;
  hobbies?: string;
  talents?: string;
  skills?: string;
  interests?: string;
  notes?: string;
  customFields?: Record<string, string>;
  status: 'active' | 'suspended' | 'archived';
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Servant {
  id: string;
  serviceId: ServiceId;
  userId?: string;
  fullNameAr: string;
  email?: string;
  photoUrl?: string;
  birthDate?: string;
  phone: string;
  address?: string;
  education?: string;
  educationalLevel?: string;
  assignedClassIds: string[];
  responsibilities?: string;
  joiningDate?: string;
  status: 'active' | 'suspended' | 'archived';
  notes?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Assistant {
  id: string;
  serviceId: ServiceId;
  userId?: string;
  fullNameAr: string;
  email: string;
  photoUrl?: string;
  phone?: string;
  permissions: PermissionKey[];
  status: 'active' | 'suspended';
  notes?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ServiceClass {
  id: string;
  serviceId: ServiceId;
  nameAr: string;
  stage: 'middle' | 'high' | 'custom';
  grade: string;
  academicYear?: string;
  servantIds: string[];
  assistantServantIds: string[];
  meetingDay?: string;
  room?: string;
  notes?: string;
  isActive: boolean;
  createdBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AcademicYear {
  id: string;
  serviceId: ServiceId;
  name: string;
  startDate?: string;
  endDate?: string;
  isCurrent: boolean;
  createdAt: string;
}

export interface AttendanceSession {
  id: string;
  serviceId: ServiceId;
  date: string;
  title: string;
  lessonTitle?: string;
  lessonSummary?: string;
  photos?: string[];
  attachments?: PreparationAttachment[];
  academicYear?: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  serviceId: ServiceId;
  sessionId: string;
  date: string;
  studentId: string;
  classId?: string;
  servicePresent: boolean;
  liturgyPresent: boolean;
  communionPresent: boolean;
  tunicPresent: boolean;
  notes?: string;
  recordedBy: string;
  updatedAt?: string;
}

export interface PreparationAttachment {
  name: string;
  url: string;
  type: 'pdf' | 'image' | 'file';
  sizeBytes?: number;
}

export interface Preparation {
  id: string;
  serviceId: ServiceId;
  servantUid: string;
  servantName: string;
  classId: string;
  title: string;
  serviceDate: string;
  content: string;
  notes?: string;
  attachments: PreparationAttachment[];
  status: 'submitted' | 'under_review' | 'approved' | 'requires_changes';
  version: number;
  feedback?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PreparationComment {
  id: string;
  authorUid: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  createdAt: string;
}

export interface AbsenceRequest {
  id: string;
  serviceId: ServiceId;
  servantUid: string;
  servantName: string;
  requestedDate: string;
  reason: string;
  explanation?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  status: 'pending' | 'approved' | 'rejected' | 'info_requested';
  adminComment?: string;
  reviewedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Announcement {
  id: string;
  serviceId: ServiceId;
  title: string;
  body: string;
  targetAudience: 'all' | 'servants' | 'students' | 'class';
  targetClassId?: string;
  status: 'draft' | 'scheduled' | 'published' | 'archived';
  scheduledAt?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  readBy: string[];
  createdBy: string;
  authorName: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AppNotification {
  id: string;
  serviceId: ServiceId;
  recipientUid: string;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  relatedType?: string;
  relatedId?: string;
  createdAt: string;
}

export interface BirthdayNotificationLog {
  id: string;
  serviceId: ServiceId;
  studentId: string;
  studentName: string;
  year: number;
  age: number;
  birthDate: string;
  notifiedAt: string;
}

export interface RewardRecord {
  id: string;
  serviceId: ServiceId;
  studentId: string;
  studentName: string;
  classId?: string;
  periodType: 'monthly' | 'quarterly' | 'semiannual' | 'annual';
  periodLabel: string;
  attendancePercent: number;
  sessionsCount: number;
  attendedCount: number;
  rewardTitle: string;
  notes?: string;
  awardedBy: string;
  awardedAt: string;
}

export interface FollowUpRecord {
  id: string;
  serviceId: ServiceId;
  studentId: string;
  studentName: string;
  type: 'visit' | 'call' | 'parent' | 'absence' | 'note';
  summary: string;
  isConfidential: boolean;
  followUpDate: string;
  followUpTime?: string;
  createdBy: string;
  authorName: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  serviceId: ServiceId;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
  createdAt: string;
}

export interface CustomRegistrationField {
  id: string;
  fieldKey: string;
  labelAr: string;
  labelEn?: string;
  fieldType: 'text' | 'textarea' | 'number' | 'select' | 'date';
  section: 'personal' | 'educational' | 'interests' | 'family';
  options?: string[];
  required: boolean;
  isActive: boolean;
  createdBy?: string;
  createdAt: string;
}

export interface ServiceSettings {
  serviceId: ServiceId;
  serviceNameAr: string;
  assistantManagementEnabled: boolean;
  rewardMinPercent: number;
  rewardWindowSessions: number;
  trackLiturgy: boolean;
  trackCommunion: boolean;
  trackTunic: boolean;
  birthdayNotificationsEnabled: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export type NavSectionId =
  | 'dashboard'
  | 'our_service'
  | 'students'
  | 'registrations'
  | 'servants'
  | 'assistants'
  | 'classes'
  | 'attendance'
  | 'reports'
  | 'rewards'
  | 'preparations'
  | 'absences'
  | 'birthdays'
  | 'announcements'
  | 'notifications'
  | 'followups'
  | 'activity_logs'
  | 'exports'
  | 'settings'
  | 'profile';
