import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { ShieldAlert, UserPlus, LogOut, RefreshCw } from 'lucide-react';
import { auth, db, getAssignedAdminName, getAssignedAdminService } from './lib/firebase';
import {
  DEFAULT_SERVICE_CLASSES,
  ensureDefaultClasses,
  fetchServiceDashboardBundle,
  getDefaultClassId,
  nowIso,
} from './lib/db';
import { isOwnerEmail } from './lib/helpers';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Button, LoadingSkeleton, ToastProvider } from './components/ui/Primitives';
import { OfflineIndicator, PWAInstallBanner } from './components/ui/PWAInstallButton';
import { AuthScreen } from './components/auth/AuthScreen';
import { StudentRegistrationScreen } from './components/auth/StudentRegistrationScreen';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/modules/DashboardView';
import { StudentsView } from './components/modules/StudentsView';
import { RegistrationsView } from './components/modules/RegistrationsView';
import { AssistantsView, ServantsView } from './components/modules/ServantsAssistantsView';
import { ClassesView } from './components/modules/ClassesView';
import { AttendanceView } from './components/modules/AttendanceView';
import { OurServiceView } from './components/modules/OurServiceView';
import { BirthdaysView, ReportsView, RewardsView } from './components/modules/ReportsRewardsBirthdaysView';
import {
  AbsencesView,
  AnnouncementsView,
  FollowUpsView,
  PreparationsView,
} from './components/modules/ServiceWorkflowsView';
import {
  ActivityLogsView,
  ExportsView,
  NotificationsView,
  ProfileView,
  SettingsView,
} from './components/modules/SystemViews';
import type {
  AbsenceRequest,
  AcademicYear,
  ActivityLog,
  Announcement,
  AppNotification,
  Assistant,
  AttendanceRecord,
  AttendanceSession,
  CustomRegistrationField,
  FollowUpRecord,
  NavSectionId,
  Preparation,
  RegistrationRequest,
  RewardRecord,
  Servant,
  ServiceClass,
  ServiceId,
  ServiceSettings,
  Student,
  UserProfile,
} from './types';

type EntryMode = 'landing' | 'login' | 'register';

interface DashboardBundle {
  students: Student[];
  servants: Servant[];
  assistants: Assistant[];
  classes: ServiceClass[];
  academicYears: AcademicYear[];
  attendanceSessions: AttendanceSession[];
  attendanceRecords: AttendanceRecord[];
  preparations: Preparation[];
  absenceRequests: AbsenceRequest[];
  announcements: Announcement[];
  registrations: RegistrationRequest[];
  rewards: RewardRecord[];
  followUps: FollowUpRecord[];
  activityLogs: ActivityLog[];
  notifications: AppNotification[];
  settings: ServiceSettings;
  customFields: CustomRegistrationField[];
}

function ChurchApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [entryMode, setEntryMode] = useState<EntryMode>('login');
  const [selectedService, setSelectedService] = useState<ServiceId>('boys');
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const [attendanceInitialDate, setAttendanceInitialDate] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');

  const [bundle, setBundle] = useState<DashboardBundle | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const seededServicesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      setAuthError('');
      if (!u) {
        setUserProfile(null);
        setBundle(null);
        return;
      }

      setProfileLoading(true);
      try {
        const ref = doc(db, 'users', u.uid);
        const snap = await getDoc(ref);
        const assignedAdminSvc = getAssignedAdminService(u.email);
        if (snap.exists()) {
          let data = snap.data() as UserProfile;
          // Ensure assigned admins are always active, locked to their exact service, and use باصون / تاسوني title
          if (assignedAdminSvc) {
            const expectedName = getAssignedAdminName(u.email);
            const hasLegacyName =
              !data.displayName ||
              data.displayName.startsWith('أ.') ||
              data.displayName.startsWith('أستاذ') ||
              data.displayName === 'أمين الخدمة' ||
              data.displayName === 'أمينة الخدمة';
            const nextName = hasLegacyName ? expectedName : data.displayName;
            if (
              data.serviceId !== assignedAdminSvc ||
              data.role !== 'admin' ||
              data.status !== 'active' ||
              data.displayName !== nextName
            ) {
              const patch = {
                serviceId: assignedAdminSvc,
                role: 'admin' as const,
                status: 'active' as const,
                displayName: nextName,
                updatedAt: nowIso(),
              };
              data = { ...data, ...patch };
              try {
                await updateDoc(ref, patch);
              } catch {
                // ignore if offline; local state still has updated profile
              }
            }
          }
          setUserProfile(data);
          // Lock normal users strictly to their trusted serviceId from Firestore
          if (!isOwnerEmail(u.email, u.emailVerified)) {
            setSelectedService(data.serviceId);
          }
        } else if (isOwnerEmail(u.email, u.emailVerified)) {
          // Verified bootstrapped project owner initializes their admin profile
          const ownerProfile: UserProfile = {
            uid: u.uid,
            email: u.email || '',
            displayName: u.displayName || 'أمين الخدمة',
            photoUrl: u.photoURL || '',
            serviceId: selectedService,
            role: 'admin',
            status: 'active',
            permissions: [],
            createdAt: nowIso(),
            updatedAt: nowIso(),
          };
          await setDoc(ref, ownerProfile);
          setUserProfile(ownerProfile);
        } else if (assignedAdminSvc) {
          // Assigned service admin (Romany -> boys, Catrin -> girls) enters directly
          const adminProfile: UserProfile = {
            uid: u.uid,
            email: (u.email || '').toLowerCase(),
            displayName: u.displayName || getAssignedAdminName(u.email),
            photoUrl: u.photoURL || '',
            serviceId: assignedAdminSvc,
            role: 'admin',
            status: 'active',
            permissions: [],
            createdAt: nowIso(),
            updatedAt: nowIso(),
          };
          await setDoc(ref, adminProfile);
          setUserProfile(adminProfile);
          setSelectedService(assignedAdminSvc);
        } else {
          setUserProfile(null);
        }
      } catch (err) {
        console.error('Profile fetch error:', err);
        setUserProfile(null);
      } finally {
        setProfileLoading(false);
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every authenticated user is strictly locked inside their assigned serviceId — zero cross-service switching
  const effectiveServiceId: ServiceId = userProfile?.serviceId || selectedService;

  const loadData = useCallback(async () => {
    if (!userProfile || userProfile.status !== 'active') return;
    setDataLoading(true);
    setLoadError('');
    try {
      const next = await fetchServiceDashboardBundle(effectiveServiceId, userProfile);
      setBundle(next);
      // Automatically ensure the 6 standard middle & high classes exist for both Boys & Girls
      if (
        userProfile.role === 'admin' &&
        !seededServicesRef.current.has(effectiveServiceId)
      ) {
        seededServicesRef.current.add(effectiveServiceId);
        const missingAnyDefault = DEFAULT_SERVICE_CLASSES.some((def) => {
          const defId = getDefaultClassId(effectiveServiceId, def.key);
          return !next.classes.some(
            (c) =>
              c.id === defId ||
              c.nameAr.trim() === def.nameAr ||
              c.grade.trim() === def.grade
          );
        });
        if (missingAnyDefault) {
          try {
            const added = await ensureDefaultClasses(effectiveServiceId, userProfile, next.classes);
            if (added > 0) {
              const refreshed = await fetchServiceDashboardBundle(effectiveServiceId, userProfile);
              setBundle(refreshed);
            }
          } catch (seedErr) {
            console.warn('Default classes seed skipped:', seedErr);
          }
        }
      }
    } catch (err) {
      console.error('Dashboard load error:', err);
      setLoadError('تعذر تحميل بيانات الخدمة حالياً، تأكد من الاتصال وأعد المحاولة.');
    } finally {
      setDataLoading(false);
    }
  }, [effectiveServiceId, userProfile]);

  useEffect(() => {
    if (userProfile && userProfile.status === 'active') {
      void loadData();
    }
  }, [userProfile, effectiveServiceId, loadData]);

  const handleLogout = async () => {
    await signOut(auth);
    setUserProfile(null);
    setBundle(null);
    setEntryMode('login');
    setActiveSection('dashboard');
  };

  if (!authReady || profileLoading) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#080d1e] flex items-center justify-center p-8">
        <div className="max-w-md w-full space-y-4">
          <div className="text-center text-sm text-slate-300">جاري تجهيز بيئة الخدمة...</div>
          <LoadingSkeleton rows={4} />
        </div>
      </div>
    );
  }

  // Dedicated Student Registration Flow (works signed in or out)
  if (entryMode === 'register') {
    return (
      <StudentRegistrationScreen
        serviceId={selectedService}
        currentUid={firebaseUser?.uid}
        currentEmail={firebaseUser?.email || undefined}
        onBack={() => setEntryMode('login')}
      />
    );
  }

  // Unauthenticated view: First page is directly unified Login & Register
  if (!firebaseUser) {
    return (
      <AuthScreen
        serviceId={selectedService}
        onChangeService={setSelectedService}
        onOpenFullRegistration={(svc) => {
          setSelectedService(svc);
          setEntryMode('register');
        }}
        externalError={authError}
      />
    );
  }

  // Signed in with Google/Email but not yet approved / assigned a role in Firestore
  if (!userProfile) {
    return (
      <div data-service={selectedService} dir="rtl" className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="surface-card rounded-3xl max-w-md w-full p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold">الحساب غير مفعّل بعد</h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            تم تسجيل دخولك بـ <span className="font-mono text-[var(--text-primary)]" dir="ltr">{firebaseUser.email}</span>،
            لكن حسابك غير مضاف بعد إلى خدمة الأولاد أو البنات. يمكنك تقديم طلب تسجيل كمخدوم أو التواصل مع أمين الخدمة.
          </p>
          <div className="flex flex-col gap-2.5">
            <Button onClick={() => setEntryMode('register')}>
              <UserPlus className="w-4 h-4" />
              <span>تقديم طلب تسجيل جديد</span>
            </Button>
            <Button variant="secondary" onClick={handleLogout}>
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Suspended or pending user gate
  if (userProfile.status !== 'active') {
    return (
      <div data-service={effectiveServiceId} dir="rtl" className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="surface-card rounded-3xl max-w-md w-full p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 mx-auto text-amber-400" />
          <h1 className="text-xl font-bold">
            {userProfile.status === 'pending' ? 'حسابك بانتظار الموافقة' : 'تم إيقاف الحساب مؤقتاً'}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {userProfile.status === 'pending'
              ? 'شكراً لتسجيلك! برجاء انتظار اعتماد أمين خدمتك لتفعيل الحساب.'
              : 'برجاء التواصل مع أمين الخدمة لإعادة تفعيل الحساب.'}
          </p>
          <Button variant="secondary" onClick={handleLogout}>تسجيل الخروج</Button>
        </div>
      </div>
    );
  }

  const unreadCount = bundle?.notifications.filter((n) => !n.isRead).length || 0;
  const pendingRegistrationsCount = bundle?.registrations.filter((r) => r.status === 'pending').length || 0;
  const pendingAbsencesCount = bundle?.absenceRequests.filter((a) => a.status === 'pending').length || 0;
  const pendingPreparationsCount =
    bundle?.preparations.filter((p) => p.status === 'submitted' || p.status === 'under_review').length || 0;

  return (
    <AppShell
      user={userProfile}
      serviceId={effectiveServiceId}
      activeSection={activeSection}
      onNavigate={setActiveSection}
      onLogout={handleLogout}
      unreadCount={unreadCount}
      pendingRegistrationsCount={pendingRegistrationsCount}
      pendingAbsencesCount={pendingAbsencesCount}
      pendingPreparationsCount={pendingPreparationsCount}
    >
      {dataLoading && !bundle ? (
        <LoadingSkeleton rows={6} />
      ) : !bundle ? (
        <div className="surface-card rounded-2xl p-8 max-w-md mx-auto text-center space-y-4 mt-10">
          <ShieldAlert className="w-10 h-10 mx-auto text-amber-400" />
          <h2 className="text-lg font-bold">تعذر عرض البيانات</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {loadError || 'حدثت مشكلة أثناء تحميل بيانات الخدمة.'}
          </p>
          <Button onClick={() => void loadData()}>
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </Button>
        </div>
      ) : (
        <>
          {activeSection === 'dashboard' && (
            <DashboardView
              user={userProfile}
              serviceId={effectiveServiceId}
              students={bundle.students}
              servants={bundle.servants}
              classes={bundle.classes}
              sessions={bundle.attendanceSessions}
              records={bundle.attendanceRecords}
              registrations={bundle.registrations}
              preparations={bundle.preparations}
              absences={bundle.absenceRequests}
              announcements={bundle.announcements}
              settings={bundle.settings}
              onNavigate={setActiveSection}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'our_service' && userProfile.role !== 'student' && (
            <OurServiceView
              user={userProfile}
              serviceId={effectiveServiceId}
              academicYears={bundle.academicYears}
              students={bundle.students}
              classes={bundle.classes}
              sessions={bundle.attendanceSessions}
              records={bundle.attendanceRecords}
              preparations={bundle.preparations}
              followUps={bundle.followUps}
              onOpenAttendanceDate={(date) => {
                if (date) setAttendanceInitialDate(date);
                setActiveSection('attendance');
              }}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'students' && (
            <StudentsView
              user={userProfile}
              serviceId={effectiveServiceId}
              students={bundle.students}
              classes={bundle.classes}
              records={bundle.attendanceRecords}
              rewards={bundle.rewards}
              followUps={bundle.followUps}
              customFields={bundle.customFields}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'registrations' && (
            <RegistrationsView
              user={userProfile}
              registrations={bundle.registrations}
              classes={bundle.classes}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'servants' && (
            <ServantsView
              user={userProfile}
              serviceId={effectiveServiceId}
              servants={bundle.servants}
              classes={bundle.classes}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'assistants' && (
            <AssistantsView
              user={userProfile}
              serviceId={effectiveServiceId}
              assistants={bundle.assistants}
              enabled={bundle.settings.assistantManagementEnabled}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'classes' && (
            <ClassesView
              user={userProfile}
              serviceId={effectiveServiceId}
              classes={bundle.classes}
              academicYears={bundle.academicYears}
              students={bundle.students}
              servants={bundle.servants}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'attendance' && (
            <AttendanceView
              user={userProfile}
              serviceId={effectiveServiceId}
              academicYears={bundle.academicYears}
              students={bundle.students}
              classes={bundle.classes}
              sessions={bundle.attendanceSessions}
              records={bundle.attendanceRecords}
              initialDate={attendanceInitialDate}
              onClearInitialDate={() => setAttendanceInitialDate(null)}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'reports' && (
            <ReportsView
              serviceId={effectiveServiceId}
              students={bundle.students}
              classes={bundle.classes}
              sessions={bundle.attendanceSessions}
              records={bundle.attendanceRecords}
            />
          )}
          {activeSection === 'rewards' && (
            <RewardsView
              user={userProfile}
              serviceId={effectiveServiceId}
              students={bundle.students}
              sessions={bundle.attendanceSessions}
              records={bundle.attendanceRecords}
              rewards={bundle.rewards}
              settings={bundle.settings}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'birthdays' && (
            <BirthdaysView
              user={userProfile}
              serviceId={effectiveServiceId}
              students={bundle.students}
            />
          )}
          {activeSection === 'preparations' && (
            <PreparationsView
              user={userProfile}
              serviceId={effectiveServiceId}
              preparations={bundle.preparations}
              classes={bundle.classes}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'absences' && (
            <AbsencesView
              user={userProfile}
              serviceId={effectiveServiceId}
              absences={bundle.absenceRequests}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'announcements' && (
            <AnnouncementsView
              user={userProfile}
              serviceId={effectiveServiceId}
              announcements={bundle.announcements}
              classes={bundle.classes}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'followups' && (
            <FollowUpsView
              user={userProfile}
              serviceId={effectiveServiceId}
              students={bundle.students}
              classes={bundle.classes}
              followUps={bundle.followUps}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'notifications' && (
            <NotificationsView notifications={bundle.notifications} onRefresh={loadData} />
          )}
          {activeSection === 'activity_logs' && (
            <ActivityLogsView logs={bundle.activityLogs} />
          )}
          {activeSection === 'exports' && (
            <ExportsView
              serviceId={effectiveServiceId}
              students={bundle.students}
              servants={bundle.servants}
              sessions={bundle.attendanceSessions}
              records={bundle.attendanceRecords}
              rewards={bundle.rewards}
            />
          )}
          {activeSection === 'settings' && (
            <SettingsView
              user={userProfile}
              serviceId={effectiveServiceId}
              settings={bundle.settings}
              customFields={bundle.customFields}
              onRefresh={loadData}
            />
          )}
          {activeSection === 'profile' && (
            <ProfileView
              user={userProfile}
              serviceId={effectiveServiceId}
              studentRecord={userProfile.role === 'student' ? bundle.students[0] : undefined}
              servantRecord={
                userProfile.role === 'servant'
                  ? bundle.servants.find(
                      (s) =>
                        s.userId === userProfile.uid ||
                        (s.email && s.email.toLowerCase() === userProfile.email.toLowerCase())
                    )
                  : undefined
              }
              onPhotoUpdated={(nextPhoto) =>
                setUserProfile((prev) => (prev ? { ...prev, photoUrl: nextPhoto } : prev))
              }
              onRefresh={loadData}
            />
          )}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <OfflineIndicator />
        <ChurchApp />
        <PWAInstallBanner />
      </ToastProvider>
    </ErrorBoundary>
  );
}
