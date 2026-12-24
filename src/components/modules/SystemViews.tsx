import React, { useState } from 'react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from 'firebase/auth';
import {
  Activity,
  Bell,
  CheckCheck,
  Download,
  KeyRound,
  Plus,
  Printer,
  Settings,
  Trash2,
  UserCircle,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  Avatar,
  Button,
  EmptyState,
  Field,
  Input,
  SectionHeader,
  Select,
  useToast,
} from '../ui/Primitives';
import { PhotoUploader } from '../ui/PhotoUploader';
import {
  deleteCustomField,
  markAllNotificationsRead,
  markNotificationRead,
  saveCustomField,
  saveServiceSettings,
  updateMyProfilePhoto,
} from '../../lib/db';
import { exportToExcel, formatArabicDate } from '../../lib/helpers';
import type {
  ActivityLog,
  AppNotification,
  AttendanceRecord,
  AttendanceSession,
  CustomRegistrationField,
  RewardRecord,
  Servant,
  ServiceId,
  ServiceSettings,
  Student,
  UserProfile,
} from '../../types';
import { formatDisplayName, getRoleLabel, getServiceLabel } from '../../types';

export function NotificationsView({
  notifications,
  onRefresh,
}: {
  notifications: AppNotification[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const handleReadAll = async () => {
    await markAllNotificationsRead(notifications);
    showToast('تم تحديد جميع الإشعارات كمقروءة');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="مركز الإشعارات"
        subtitle={`${notifications.filter((n) => !n.isRead).length} إشعار غير مقروء`}
        action={
          notifications.some((n) => !n.isRead) ? (
            <Button variant="secondary" size="sm" onClick={handleReadAll}>
              <CheckCheck className="w-4 h-4" />
              <span>تحديد الكل كمقروء</span>
            </Button>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-6 h-6" />}
          title="لا توجد إشعارات حالياً"
          description="ستظهر هنا تنبيهات التسجيل والحضور والتحضيرات وأعياد الميلاد."
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={async () => {
                if (!n.isRead) {
                  await markNotificationRead(n.id);
                  await onRefresh();
                }
              }}
              className={`surface-card rounded-2xl p-4 cursor-pointer transition-colors ${
                n.isRead ? 'opacity-75' : 'border-[var(--border-strong)] bg-[var(--surface-elevated)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-bold text-sm">{n.title}</h3>
                <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                  {formatArabicDate(n.createdAt)}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ActivityLogsView({ logs }: { logs: ActivityLog[] }) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="سجل النشاط والتدقيق"
        subtitle="سجل غير قابل للتعديل أو الحذف لكل العمليات الهامة داخل الخدمة"
      />
      {logs.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-6 h-6" />}
          title="لا توجد أنشطة مسجلة بعد"
          description="كل عملية إضافة أو تعديل أو اعتماد تُسجَّل هنا تلقائياً."
        />
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--surface-elevated)] text-xs text-[var(--text-secondary)]">
                <tr>
                  <th className="py-3 px-4 text-right">المستخدم</th>
                  <th className="py-3 px-4 text-right">العملية</th>
                  <th className="py-3 px-4 text-right">التفاصيل</th>
                  <th className="py-3 px-4 text-right">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 whitespace-nowrap font-medium">{log.actorName}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-[var(--accent-text)]">{log.action}</td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">{log.details || '—'}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-[var(--text-muted)]">
                      {formatArabicDate(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExportsView({
  serviceId,
  students,
  servants,
  sessions,
  records,
  rewards,
}: {
  serviceId: ServiceId;
  students: Student[];
  servants: Servant[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  rewards: RewardRecord[];
}) {
  const { showToast } = useToast();
  const prefix = serviceId === 'boys' ? 'boys_service' : 'girls_service';

  const exportStudents = () => {
    exportToExcel(
      `${prefix}_students`,
      'المخدومين',
      students.map((s) => ({
        الاسم: s.fullNameAr,
        الصف: s.grade,
        المدرسة: s.schoolName || '',
        الهاتف: s.phone || '',
        'ولي الأمر': s.parentName || '',
        'هاتف ولي الأمر': s.parentPhone || '',
        الحالة: s.status,
      }))
    );
    showToast('تم تصدير كشف المخدومين بصيغة Excel');
  };

  const exportServants = () => {
    exportToExcel(
      `${prefix}_servants`,
      'الخدام',
      servants.map((s) => ({
        الاسم: s.fullNameAr,
        الهاتف: s.phone,
        المسؤوليات: s.responsibilities || '',
        الحالة: s.status,
      }))
    );
    showToast('تم تصدير كشف الخدام بصيغة Excel');
  };

  const exportAttendance = () => {
    const stuMap = new Map(students.map((s) => [s.id, s.fullNameAr]));
    exportToExcel(
      `${prefix}_attendance`,
      'الحضور',
      records.map((r) => ({
        التاريخ: r.date,
        الاسم: stuMap.get(r.studentId) || r.studentId,
        الخدمة: r.servicePresent ? 'حاضر' : 'غائب',
        القداس: r.liturgyPresent ? 'حاضر' : 'غائب',
        التناول: r.communionPresent ? 'نعم' : 'لا',
        ...(serviceId === 'boys' ? { التونية: r.tunicPresent ? 'نعم' : 'لا' } : {}),
        ملاحظات: r.notes || '',
      }))
    );
    showToast('تم تصدير سجل الحضور بصيغة Excel');
  };

  const exportRewards = () => {
    exportToExcel(
      `${prefix}_rewards`,
      'المكافآت',
      rewards.map((r) => ({
        الاسم: r.studentName,
        الفترة: r.periodLabel,
        'نسبة الحضور': `${r.attendancePercent}%`,
        المكافأة: r.rewardTitle,
      }))
    );
    showToast('تم تصدير سجل المكافآت بصيغة Excel');
  };

  const items = [
    { title: 'تقرير المخدومين الشامل', desc: `${students.length} سجل`, action: exportStudents },
    { title: 'تقرير فريق الخدام', desc: `${servants.length} سجل`, action: exportServants },
    { title: 'سجل الحضور والغياب', desc: `${sessions.length} اجتماع`, action: exportAttendance },
    { title: 'تقرير المكافآت والتقدير', desc: `${rewards.length} مكافأة`, action: exportRewards },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="تصدير التقارير والطباعة"
        subtitle="التصدير يحترم عزل الخدمة وصلاحيات المستخدم الحالية"
        action={
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="w-4 h-4" />
            <span>طباعة PDF</span>
          </Button>
        }
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {items.map((item) => (
          <div key={item.title} className="surface-card rounded-2xl p-6 flex items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-base">{item.title}</h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">{item.desc}</p>
            </div>
            <Button size="sm" variant="primary" onClick={item.action}>
              <Download className="w-4 h-4" />
              <span>Excel</span>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsView({
  user,
  serviceId,
  settings,
  customFields,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  settings: ServiceSettings;
  customFields: CustomRegistrationField[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [draft, setDraft] = useState(settings);
  const [newField, setNewField] = useState({
    labelAr: '',
    fieldKey: '',
    fieldType: 'text' as CustomRegistrationField['fieldType'],
    section: 'personal' as CustomRegistrationField['section'],
    required: false,
  });

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveServiceSettings(draft, user);
      showToast('تم حفظ إعدادات الخدمة بنجاح');
      await onRefresh();
    } catch {
      showToast('تعذر حفظ الإعدادات', 'error');
    }
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = (newField.fieldKey || `field_${Date.now()}`).replace(/[^a-zA-Z0-9_]/g, '_');
    try {
      await saveCustomField(
        {
          labelAr: newField.labelAr,
          fieldKey: key,
          fieldType: newField.fieldType,
          section: newField.section,
          required: newField.required,
          isActive: true,
        },
        user
      );
      showToast('تمت إضافة الحقل وسيظهر تلقائياً في خدمتي الأولاد والبنات');
      setNewField({ labelAr: '', fieldKey: '', fieldType: 'text', section: 'personal', required: false });
      await onRefresh();
    } catch {
      showToast('تعذر إضافة الحقل', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="إعدادات الخدمة والنظام"
        subtitle={`${getServiceLabel(serviceId)} · مرونة كاملة للتخصيص`}
      />

      <form onSubmit={handleSaveSettings} className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 font-bold text-base">
          <Settings className="w-5 h-5 text-[var(--accent-text)]" />
          <span>الإعدادات العامة</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="اسم الخدمة">
            <Input value={draft.serviceNameAr} onChange={(e) => setDraft({ ...draft, serviceNameAr: e.target.value })} />
          </Field>
          <Field label="نسبة الالتزام للمكافأة (%)">
            <Input
              type="number"
              min={1}
              max={100}
              value={draft.rewardMinPercent}
              onChange={(e) => setDraft({ ...draft, rewardMinPercent: Number(e.target.value) })}
            />
          </Field>
          <Field label="عدد الاجتماعات لحساب المكافأة">
            <Input
              type="number"
              min={1}
              max={12}
              value={draft.rewardWindowSessions}
              onChange={(e) => setDraft({ ...draft, rewardWindowSessions: Number(e.target.value) })}
            />
          </Field>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.assistantManagementEnabled}
              onChange={(e) => setDraft({ ...draft, assistantManagementEnabled: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
            <span>تفعيل نظام الأمناء المساعدين</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.birthdayNotificationsEnabled}
              onChange={(e) => setDraft({ ...draft, birthdayNotificationsEnabled: e.target.checked })}
              className="accent-blue-500 w-4 h-4"
            />
            <span>تفعيل إشعارات أعياد الميلاد</span>
          </label>
        </div>
        <div className="flex justify-end">
          <Button type="submit">حفظ الإعدادات</Button>
        </div>
      </form>

      {/* Shared Custom Registration Fields */}
      <div className="surface-card rounded-2xl p-6 space-y-5">
        <div>
          <h3 className="font-bold text-base">حقول التسجيل المخصصة (مشتركة بين الأولاد والبنات)</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            أي حقل تضيفه هنا يظهر تلقائياً في استمارة التسجيل وملفات المخدومين في الخدمتين.
          </p>
        </div>

        <form onSubmit={handleAddField} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <Field label="اسم الحقل بالعربية" required>
            <Input
              required
              value={newField.labelAr}
              onChange={(e) => setNewField({ ...newField, labelAr: e.target.value })}
              placeholder="مثال: اسم أب الاعتراف"
            />
          </Field>
          <Field label="نوع الحقل">
            <Select
              value={newField.fieldType}
              onChange={(e) => setNewField({ ...newField, fieldType: e.target.value as CustomRegistrationField['fieldType'] })}
            >
              <option value="text">نص قصير</option>
              <option value="textarea">نص طويل</option>
              <option value="number">رقم</option>
              <option value="date">تاريخ</option>
            </Select>
          </Field>
          <Field label="القسم">
            <Select
              value={newField.section}
              onChange={(e) => setNewField({ ...newField, section: e.target.value as CustomRegistrationField['section'] })}
            >
              <option value="personal">شخصي</option>
              <option value="educational">دراسي</option>
              <option value="interests">مواهب</option>
              <option value="family">أسري</option>
            </Select>
          </Field>
          <Button type="submit">
            <Plus className="w-4 h-4" />
            <span>إضافة حقل</span>
          </Button>
        </form>

        {customFields.length > 0 && (
          <div className="divide-y divide-[var(--border-subtle)] pt-2">
            {customFields.map((f) => (
              <div key={f.id} className="py-2.5 flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium">{f.labelAr}</span>
                  <span className="mx-2 text-[var(--text-muted)]">·</span>
                  <span className="text-xs text-[var(--text-secondary)]">{f.fieldType}</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCustomField(f.id);
                    await onRefresh();
                  }}
                  className="text-rose-400 hover:text-rose-300 cursor-pointer p-1"
                  aria-label="حذف"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ChangePasswordCard />
    </div>
  );
}

export function ChangePasswordCard() {
  const { showToast } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const currentUser = auth.currentUser;
  const usesPasswordProvider = Boolean(
    currentUser?.providerData?.some((p) => p.providerId === 'password')
  );

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!currentUser || !currentUser.email) {
      setErrorMsg('يجب تسجيل الدخول أولاً.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف أو أرقام.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('تأكيد كلمة المرور الجديدة غير مطابق.');
      return;
    }

    setSaving(true);
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('تم تغيير كلمة المرور بنجاح', 'success');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setErrorMsg('كلمة المرور الحالية غير صحيحة.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('كلمة المرور الجديدة ضعيفة، اختر 6 أحرف على الأقل.');
      } else if (code === 'auth/requires-recent-login') {
        setErrorMsg('برجاء تسجيل الخروج والدخول مجدداً ثم إعادة المحاولة.');
      } else {
        setErrorMsg('تعذر تغيير كلمة المرور حالياً. تأكد من صحة البيانات.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="surface-card rounded-2xl p-6 space-y-4">
      <div className="flex items-center gap-2 font-bold text-base">
        <KeyRound className="w-5 h-5 text-[var(--accent-text)]" />
        <span>تغيير كلمة المرور</span>
      </div>

      {!usesPasswordProvider ? (
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          حسابك مسجّل عبر <strong>Google</strong>، لذا تتم إدارة وتغيير كلمة المرور مباشرة من إعدادات حساب Google الخاص بك.
        </p>
      ) : (
        <form onSubmit={handleChangePassword} className="space-y-4">
          {errorMsg && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 p-3 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="كلمة المرور الحالية" required>
              <Input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                className="text-right"
              />
            </Field>
            <Field label="كلمة المرور الجديدة" required>
              <Input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="6 أحرف فأكثر"
                dir="ltr"
                className="text-right"
              />
            </Field>
            <Field label="تأكيد الجديدة" required>
              <Input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد الكتابة"
                dir="ltr"
                className="text-right"
              />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              <KeyRound className="w-4 h-4" />
              <span>{saving ? 'جاري التحديث...' : 'حفظ كلمة المرور الجديدة'}</span>
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ProfileView({
  user,
  serviceId,
  studentRecord,
  servantRecord,
  onPhotoUpdated,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  studentRecord?: Student;
  servantRecord?: Servant;
  onPhotoUpdated?: (photoUrl: string) => void;
  onRefresh?: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [savingPhoto, setSavingPhoto] = useState(false);

  const handlePhotoChange = async (nextUrl: string) => {
    setSavingPhoto(true);
    try {
      await updateMyProfilePhoto(user, nextUrl, studentRecord?.id, servantRecord?.id);
      onPhotoUpdated?.(nextUrl);
      showToast(nextUrl ? 'تم حفظ صورة البروفايل بنجاح' : 'تمت إزالة صورة البروفايل');
      if (onRefresh) await onRefresh();
    } catch {
      showToast('تعذر تحديث صورة البروفايل، حاول مجدداً', 'error');
    } finally {
      setSavingPhoto(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader title="ملفي الشخصي وكلمة المرور" subtitle="بيانات الحساب وصورة البروفايل وتحديث كلمة المرور بأمان" />
      <div className="surface-card rounded-2xl p-6 max-w-2xl space-y-5">
        <div className="flex items-center gap-4">
          <Avatar name={user.displayName} src={user.photoUrl} size="xl" />
          <div>
            <h3 className="text-xl font-bold">
              {studentRecord?.fullNameAr ||
                formatDisplayName(servantRecord?.fullNameAr || user.displayName, user.role, serviceId)}
            </h3>
            <p className="text-sm text-[var(--accent-text)]">{getRoleLabel(user.role, serviceId)} · {getServiceLabel(serviceId)}</p>
          </div>
        </div>
        <PhotoUploader
          name={user.displayName}
          value={user.photoUrl || ''}
          onChange={(nextUrl) => void handlePhotoChange(nextUrl)}
          label="صورة البروفايل الشخصية"
          hint={savingPhoto ? 'جاري حفظ الصورة...' : 'تظهر صورتك فوراً في القائمة الجانبية وكشوف الخدمة'}
          disabled={savingPhoto}
        />
        <div className="space-y-2 text-sm border-t border-[var(--border-subtle)] pt-4">
          <p className="flex items-center gap-2 text-[var(--text-secondary)]">
            <UserCircle className="w-4 h-4" />
            <span>البريد الإلكتروني:</span>
            <span className="text-[var(--text-primary)] font-mono" dir="ltr">{user.email}</span>
          </p>
          <p className="text-[var(--text-secondary)]">
            الحالة: <span className="text-emerald-400 font-semibold">{user.status === 'active' ? 'مفعّل' : user.status}</span>
          </p>
        </div>
        {studentRecord && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border-t border-[var(--border-subtle)] pt-4">
            <div><span className="text-xs text-[var(--text-muted)] block">الصف والمدرسة</span>{studentRecord.grade} · {studentRecord.schoolName || '—'}</div>
            <div><span className="text-xs text-[var(--text-muted)] block">تاريخ الميلاد</span>{formatArabicDate(studentRecord.birthDate)}</div>
            <div><span className="text-xs text-[var(--text-muted)] block">رقم الهاتف</span><span className="font-mono" dir="ltr">{studentRecord.phone || '—'}</span></div>
            <div><span className="text-xs text-[var(--text-muted)] block">ولي الأمر</span>{studentRecord.parentName || '—'} ({studentRecord.parentPhone || '—'})</div>
            <div className="sm:col-span-2"><span className="text-xs text-[var(--text-muted)] block">العنوان</span>{studentRecord.address || '—'}</div>
            <div className="sm:col-span-2"><span className="text-xs text-[var(--text-muted)] block">الهوايات والمواهب</span>{[studentRecord.hobbies, studentRecord.talents, studentRecord.skills].filter(Boolean).join(' · ') || '—'}</div>
          </div>
        )}
      </div>
      <div className="max-w-2xl">
        <ChangePasswordCard />
      </div>
    </div>
  );
}
