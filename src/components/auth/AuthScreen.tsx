import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { auth, db, getAssignedAdminName, getAssignedAdminService, googleProvider } from '../../lib/firebase';
import { nowIso, submitRegistrationRequest } from '../../lib/db';
import { calculateAge, getHobbiesByService } from '../../lib/helpers';
import { ChurchHero3D } from '../ui/ChurchHero3D';
import { PhotoUploader } from '../ui/PhotoUploader';
import { PWAInstallButton } from '../ui/PWAInstallButton';
import { Button, Field, Input, Select, useToast } from '../ui/Primitives';
import type { ServiceId } from '../../types';

interface AuthScreenProps {
  serviceId: ServiceId;
  onChangeService: (svc: ServiceId) => void;
  onOpenFullRegistration: (svc: ServiceId) => void;
  externalError?: string;
}

const GRADES_MIDDLE = ['الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي'];
const GRADES_HIGH = ['الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];

export function AuthScreen({
  serviceId,
  onChangeService,
  onOpenFullRegistration,
  externalError,
}: AuthScreenProps) {
  const { showToast } = useToast();
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [registerRole, setRegisterRole] = useState<'student' | 'servant'>('student');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [address, setAddress] = useState('');
  // Student fields
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [stage, setStage] = useState<'middle' | 'high'>('middle');
  const [grade, setGrade] = useState(GRADES_MIDDLE[0]);
  // Servant fields
  const [education, setEducation] = useState('');
  const [educationalLevel, setEducationalLevel] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  // Gender & Hobbies
  const [selectedHobbies, setSelectedHobbies] = useState<string[]>([]);
  const [extraHobbies, setExtraHobbies] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const age = calculateAge(birthDate);
  const hobbyOptions = getHobbiesByService(serviceId);

  const toggleHobby = (hobby: string) => {
    setSelectedHobbies((prev) =>
      prev.includes(hobby) ? prev.filter((h) => h !== hobby) : [...prev, hobby]
    );
  };

  const handleSelectGender = (gender: 'male' | 'female') => {
    const mappedService: ServiceId = gender === 'male' ? 'boys' : 'girls';
    if (mappedService !== serviceId) {
      setSelectedHobbies([]);
    }
    onChangeService(mappedService);
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setErrorMsg('تعذر تسجيل الدخول بحساب Google. تأكد من السماح بالنوافذ المنبثقة.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      const assigned = getAssignedAdminService(cleanEmail);
      if (assigned) {
        onChangeService(assigned);
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
        setErrorMsg('تسجيل الدخول بالبريد غير متاح حالياً، برجاء التواصل مع أمين الخدمة.');
      } else if (code === 'auth/invalid-email') {
        setErrorMsg('تأكد من كتابة البريد الإلكتروني بشكل صحيح بدون مسافات.');
      } else if (code === 'auth/user-disabled') {
        setErrorMsg('هذا الحساب موقوف حالياً، برجاء التواصل مع أمين الخدمة.');
      } else if (code === 'auth/wrong-password') {
        setErrorMsg('كلمة المرور غير صحيحة.');
      } else if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        setErrorMsg('البريد الإلكتروني أو كلمة المرور غير صحيحة، تأكد منهما وأعد المحاولة.');
      } else if (code === 'auth/too-many-requests') {
        setErrorMsg('حاولت أكثر من مرة متتالية، انتظر قليلاً ثم أعد المحاولة.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('لا يوجد اتصال بالإنترنت حالياً، تأكد من الاتصال وأعد المحاولة.');
      } else {
        setErrorMsg('تعذر تسجيل الدخول، تأكد من صحة البيانات وأعد المحاولة.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (password.length < 6) {
      setErrorMsg('كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('تأكيد كلمة المرور غير مطابق.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const assignedAdminSvc = getAssignedAdminService(cleanEmail);
    if (assignedAdminSvc) {
      setErrorMsg('حساب أمين الخدمة جاهز بالفعل، انتقل لتبويب تسجيل الدخول مباشرة.');
      setTab('login');
      return;
    }
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const nameToUse =
        displayName.trim() ||
        (assignedAdminSvc ? getAssignedAdminName(cleanEmail) : cleanEmail.split('@')[0]);
      await updateProfile(cred.user, { displayName: nameToUse });

      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Verification email may be skipped if throttled
      }

      if (!assignedAdminSvc) {
        // Create strictly pending user profile (never auto-active or admin)
        await setDoc(doc(db, 'users', cred.user.uid), {
          uid: cred.user.uid,
          email: cleanEmail,
          displayName: nameToUse,
          phone: phone.trim(),
          photoUrl: photoUrl || '',
          serviceId,
          role: registerRole,
          status: 'pending',
          permissions: [],
          createdAt: nowIso(),
          updatedAt: nowIso(),
        });

        const combinedHobbies = [
          ...selectedHobbies,
          ...(extraHobbies.trim() ? [extraHobbies.trim()] : []),
        ].join('، ');

        await submitRegistrationRequest({
          serviceId,
          applicantType: registerRole,
          submitterUid: cred.user.uid,
          fullNameAr: nameToUse,
          email: cleanEmail,
          photoUrl: photoUrl || '',
          birthDate: birthDate || '2010-01-01',
          gender: serviceId === 'boys' ? 'male' : 'female',
          address: address.trim(),
          phone: phone.trim() || '—',
          parentName: registerRole === 'student' ? parentName.trim() : '',
          parentPhone: registerRole === 'student' ? parentPhone.trim() || '—' : phone.trim() || '—',
          schoolName: registerRole === 'student' ? schoolName.trim() : '',
          stage,
          grade: registerRole === 'student' ? grade : 'خادم',
          academicYear: '2026-2027',
          education: registerRole === 'servant' ? education.trim() : '',
          educationalLevel: registerRole === 'servant' ? educationalLevel.trim() : '',
          responsibilities: registerRole === 'servant' ? responsibilities.trim() : '',
          hobbies: registerRole === 'student' ? combinedHobbies : '',
        });

        showToast(
          registerRole === 'student'
            ? 'شكراً لتسجيلك! تم إرسال بياناتك وبانتظار موافقة أمين الخدمة.'
            : 'تم إرسال طلب انضمامك كخادم وبانتظار اعتماد أمين الخدمة.',
          'success'
        );
      } else {
        onChangeService(assignedAdminSvc);
        showToast('تم إنشاء حساب أمين الخدمة. برجاء تأكيد البريد الإلكتروني للوصول الكامل.', 'info');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg('إنشاء الحساب بالبريد غير متاح حالياً، برجاء التواصل مع أمين الخدمة.');
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg('هذا البريد الإلكتروني مسجّل بالفعل. انتقل لتبويب تسجيل الدخول.');
      } else if (code === 'auth/weak-password') {
        setErrorMsg('كلمة المرور ضعيفة، يجب أن تكون 6 أحرف على الأقل.');
      } else {
        setErrorMsg('تعذر إنشاء الحساب. تأكد من صحة البيانات وأعد المحاولة.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      showToast('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني', 'success');
      setTab('login');
    } catch {
      setErrorMsg('تعذر إرسال رابط الاستعادة. تأكد من صحة البريد الإلكتروني.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-service={serviceId}
      dir="rtl"
      className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] grid grid-cols-1 lg:grid-cols-12"
    >
      {/* Visual Brand Panel (Right in RTL) */}
      <aside className="relative hidden lg:flex lg:col-span-5 flex-col justify-between p-10 overflow-hidden bg-[#070b1a]">
        <img
          src="/src/assets/images/church_entry_backdrop_1798063762365.jpg"
          alt="كنيسة الملاك ميخائيل والأمير تادرس الشطبي"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 30% 25%, rgba(37,99,235,0.28), transparent 55%), radial-gradient(circle at 80% 75%, rgba(192,38,211,0.24), transparent 55%), linear-gradient(180deg, rgba(7,11,26,0.72), rgba(7,11,26,0.92))',
          }}
        />

        <div className="relative z-10">
          <ChurchHero3D />
        </div>

        <div className="relative z-10 space-y-4 max-w-md mx-auto w-full text-center">
          <h2 className="text-xl font-bold text-white leading-snug">
            معاً في الخدمة.. نكبر في الإيمان
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            دخول مخصص لخدام ومخدومي ولاد وبنات الأمير، مع فصل كامل بين خدمة الأولاد وخدمة البنات.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-2xl bg-[#0e1938]/85 border border-blue-400/25 p-3.5 backdrop-blur-sm space-y-1">
              <div className="flex items-center justify-center gap-1.5 text-blue-300 text-xs font-bold">
                <Users className="w-4 h-4" />
                <span>ولاد الأمير</span>
              </div>
              <p className="text-[11px] text-slate-300">إعدادي وثانوي</p>
            </div>
            <div className="rounded-2xl bg-[#1f1033]/85 border border-fuchsia-400/25 p-3.5 backdrop-blur-sm space-y-1">
              <div className="flex items-center justify-center gap-1.5 text-fuchsia-300 text-xs font-bold">
                <Users className="w-4 h-4" />
                <span>بنات الأمير</span>
              </div>
              <p className="text-[11px] text-slate-300">إعدادي وثانوي</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-1 text-xs text-slate-300 text-center">
          <p className="text-sm font-medium text-amber-100">«ليكن كل شيء بلياقة وبترتيب»</p>
          <p>1 كورنثوس 14:40</p>
        </div>
      </aside>

      {/* Interactive Login / Register Panel (Left in RTL) */}
      <main className="lg:col-span-7 flex items-center justify-center p-5 sm:p-8 overflow-y-auto">
        <div className="w-full max-w-xl space-y-5">
          {/* Mobile 3D Church Brand Header */}
          <div className="lg:hidden">
            <ChurchHero3D compact />
          </div>

          <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
            {/* Primary Tabs: Login | Register */}
            {tab !== 'reset' && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--canvas)] border border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setErrorMsg('');
                  }}
                  className={`py-2.5 text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                    tab === 'login'
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  <span>تسجيل الدخول</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setErrorMsg('');
                  }}
                  className={`py-2.5 text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                    tab === 'register'
                      ? 'bg-[var(--accent)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  <span>تسجيل جديد</span>
                </button>
              </div>
            )}

            {/* Service / Gender Selector (before login only) */}
            {tab === 'login' ? (
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[var(--text-muted)] block">
                  الخدمة المستقلة
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectGender('male')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      serviceId === 'boys'
                        ? 'bg-blue-600/20 border-blue-400/60 text-blue-200'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    خدمة الأولاد
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectGender('female')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      serviceId === 'girls'
                        ? 'bg-fuchsia-600/20 border-fuchsia-400/60 text-fuchsia-200'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    خدمة البنات
                  </button>
                </div>
              </div>
            ) : tab === 'register' ? (
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  النوع <span className="text-rose-400">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectGender('male')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer whitespace-nowrap hover:-translate-y-0.5 active:scale-[0.98] ${
                      serviceId === 'boys'
                        ? 'bg-blue-600/20 border-blue-400/60 text-blue-200 shadow-[0_6px_18px_-8px_rgba(59,130,246,0.6)]'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white hover:border-blue-400/40 hover:bg-blue-500/10'
                    }`}
                  >
                    {registerRole === 'servant' ? 'ذكر (باصون)' : 'ولد (مخدوم)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectGender('female')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer whitespace-nowrap hover:-translate-y-0.5 active:scale-[0.98] ${
                      serviceId === 'girls'
                        ? 'bg-fuchsia-600/20 border-fuchsia-400/60 text-fuchsia-200 shadow-[0_6px_18px_-8px_rgba(217,70,239,0.6)]'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white hover:border-fuchsia-400/40 hover:bg-fuchsia-500/10'
                    }`}
                  >
                    {registerRole === 'servant' ? 'أنثى (تاسوني)' : 'بنت (مخدومة)'}
                  </button>
                </div>
                <p className="text-[11px] text-[var(--accent-text)]">
                  سيتم توجيه وتسجيل حسابك تلقائياً في: <strong>{serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'}</strong>
                </p>
              </div>
            ) : null}

            {(errorMsg || externalError) && (
              <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 p-3.5 flex items-start gap-2.5 text-xs text-rose-300 leading-relaxed">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg || externalError}</span>
              </div>
            )}

            {tab === 'login' && (
              <form onSubmit={handleEmailLogin} className="space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">
                  دخول موحد لـ <strong>باصون</strong>، <strong>تاسوني</strong>، و<strong>المخدومين</strong> — كل حساب يدخل تلقائياً إلى خدمته وصلاحياته المعزولة فقط.
                </p>
                <Field label="البريد الإلكتروني" required>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={serviceId === 'boys' ? 'romany@gmail.com' : 'catrin@gmail.com'}
                    dir="ltr"
                    className="text-right"
                  />
                </Field>
                <Field label="كلمة المرور" required>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      dir="ltr"
                      className="text-right pl-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      aria-label="إظهار أو إخفاء كلمة المرور"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </Field>
                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setTab('reset')}
                    className="text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    نسيت كلمة المرور؟
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmail(serviceId === 'boys' ? 'romany@gmail.com' : 'catrin@gmail.com')}
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {serviceId === 'boys' ? 'تعبئة بريد باصون' : 'تعبئة بريد تاسوني'}
                  </button>
                </div>

                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? 'جاري الدخول...' : 'دخول'}</span>
                </Button>

                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] pt-1">
                  <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                  <span>أو</span>
                  <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                  <span>الدخول بحساب Google</span>
                </Button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleEmailRegister} className="space-y-4">
                {/* Account Type Toggle: Student | Servant */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegisterRole('student')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
                      registerRole === 'student'
                        ? 'bg-[var(--accent-soft)] border-[var(--border-strong)] text-[var(--text-primary)] shadow-[0_6px_18px_-8px_var(--accent-glow)]'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>{serviceId === 'boys' ? 'مخدوم جديد' : 'مخدومة جديدة'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegisterRole('servant')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
                      registerRole === 'servant'
                        ? 'bg-[var(--accent-soft)] border-[var(--border-strong)] text-[var(--text-primary)] shadow-[0_6px_18px_-8px_var(--accent-glow)]'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>{serviceId === 'boys' ? 'باصون جديد' : 'تاسوني جديدة'}</span>
                  </button>
                </div>

                <PhotoUploader
                  name={displayName || (registerRole === 'servant' ? 'خادم' : 'مخدوم')}
                  value={photoUrl}
                  onChange={setPhotoUrl}
                  label="صورة البروفايل (اختياري)"
                  size="lg"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="الاسم الكامل بالعربية" required>
                    <Input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="الاسم الرباعي" />
                  </Field>
                  <Field label="البريد الإلكتروني" required>
                    <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" dir="ltr" className="text-right" />
                  </Field>
                  <Field label="كلمة المرور" required>
                    <Input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="6 أحرف فأكثر" dir="ltr" className="text-right" />
                  </Field>
                  <Field label="تأكيد كلمة المرور" required>
                    <Input type="password" required minLength={6} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="أعد الكتابة" dir="ltr" className="text-right" />
                  </Field>
                  <Field label="رقم الهاتف" required>
                    <Input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01xxxxxxxxx" />
                  </Field>
                  <Field label="تاريخ الميلاد" required>
                    <Input type="date" required value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
                  </Field>
                  <Field label="العمر (محسوب تلقائياً)">
                    <Input
                      readOnly
                      value={age !== null ? `${age} سنة` : 'اختر تاريخ الميلاد أولاً'}
                      className="font-mono tabular-nums text-[var(--accent-text)] bg-[var(--surface-elevated)] cursor-default"
                    />
                  </Field>
                </div>

                {/* Curated Multi-Select Hobbies (Students Only) */}
                {registerRole === 'student' && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <span className="text-xs font-medium text-[var(--text-secondary)] block">
                      الهوايات والمواهب ({selectedHobbies.length} مختارة — يمكنك اختيار أكثر من هواية)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {hobbyOptions.map((h) => {
                        const active = selectedHobbies.includes(h);
                        return (
                          <button
                            type="button"
                            key={h}
                            onClick={() => toggleHobby(h)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[var(--accent)] border-transparent text-white'
                                : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {h}
                          </button>
                        );
                      })}
                    </div>
                    <Input
                      value={extraHobbies}
                      onChange={(e) => setExtraHobbies(e.target.value)}
                      placeholder="هوايات أخرى غير موجودة بالقائمة (اختياري)..."
                      className="mt-2"
                    />
                  </div>
                )}

                {registerRole === 'student' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
                    <Field label="المرحلة الدراسية" required>
                      <Select
                        value={stage}
                        onChange={(e) => {
                          const s = e.target.value as 'middle' | 'high';
                          setStage(s);
                          setGrade(s === 'middle' ? GRADES_MIDDLE[0] : GRADES_HIGH[0]);
                        }}
                      >
                        <option value="middle">إعدادي</option>
                        <option value="high">ثانوي</option>
                      </Select>
                    </Field>
                    <Field label="الصف الدراسي" required>
                      <Select value={grade} onChange={(e) => setGrade(e.target.value)}>
                        {(stage === 'middle' ? GRADES_MIDDLE : GRADES_HIGH).map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="اسم ولي الأمر" required>
                      <Input required value={parentName} onChange={(e) => setParentName(e.target.value)} />
                    </Field>
                    <Field label="هاتف ولي الأمر" required>
                      <Input required value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} placeholder="01xxxxxxxxx" />
                    </Field>
                    <Field label="اسم المدرسة">
                      <Input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} />
                    </Field>
                    <Field label="العنوان">
                      <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                    </Field>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
                    <Field label="الكلية / جهة العمل" required>
                      <Input required value={education} onChange={(e) => setEducation(e.target.value)} placeholder="مثال: هندسة / خريج" />
                    </Field>
                    <Field label="المستوى الدراسي / الوظيفي">
                      <Input value={educationalLevel} onChange={(e) => setEducationalLevel(e.target.value)} />
                    </Field>
                    <Field label="مجال الخدمة المقترح">
                      <Input value={responsibilities} onChange={(e) => setResponsibilities(e.target.value)} placeholder="فصل إعدادي / ألحان / ميديا" />
                    </Field>
                    <Field label="العنوان">
                      <Input value={address} onChange={(e) => setAddress(e.target.value)} />
                    </Field>
                  </div>
                )}

                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {loading
                      ? 'جاري إرسال الطلب...'
                      : registerRole === 'student'
                        ? 'إرسال طلب تسجيل مخدوم'
                        : 'إرسال طلب انضمام خادم'}
                  </span>
                </Button>

                {registerRole === 'student' && (
                  <button
                    type="button"
                    onClick={() => onOpenFullRegistration(serviceId)}
                    className="w-full py-1.5 text-xs font-medium text-[var(--accent-text)] hover:underline flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>فتح الاستمارة الكاملة (المواهب والهوايات والحقول الإضافية)</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>
            )}

            {tab === 'reset' && (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <h2 className="text-lg font-bold">استعادة كلمة المرور</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور.
                </p>
                <Field label="البريد الإلكتروني" required>
                  <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" dir="ltr" className="text-right" />
                </Field>
                <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
                  <KeyRound className="w-4 h-4" />
                  <span>إرسال رابط الاستعادة</span>
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setTab('login')}>
                  العودة لتسجيل الدخول
                </Button>
              </form>
            )}
          </div>

          <PWAInstallButton variant="full" />

          <div className="text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>خدمة الأولاد وخدمة البنات معزولتان تماماً — لا يوجد تبديل من الداخل</span>
          </div>
        </div>
      </main>
    </div>
  );
}
