import React, { useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, CheckCircle2, Send, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../../lib/firebase';
import { fetchCustomFields, submitRegistrationRequest } from '../../lib/db';
import { calculateAge, getHobbiesByService } from '../../lib/helpers';
import { ChurchLogo } from '../ui/ChurchLogo';
import { PhotoUploader } from '../ui/PhotoUploader';
import { Button, Field, Input, Select, Textarea, useToast } from '../ui/Primitives';
import type { CustomRegistrationField, ServiceId } from '../../types';
import { getServiceLabel } from '../../types';

interface StudentRegistrationScreenProps {
  serviceId: ServiceId;
  currentUid?: string;
  currentEmail?: string;
  onBack: () => void;
}

const GRADES_MIDDLE = ['الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي'];
const GRADES_HIGH = ['الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];

export function StudentRegistrationScreen({
  serviceId,
  currentUid,
  currentEmail,
  onBack,
}: StudentRegistrationScreenProps) {
  const { showToast } = useToast();
  const [customFields, setCustomFields] = useState<CustomRegistrationField[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uid, setUid] = useState(currentUid || '');
  const [targetService, setTargetService] = useState<ServiceId>(serviceId);
  const [selectedHobbies, setSelectedHobbies] = useState<string[]>([]);
  const [extraHobbies, setExtraHobbies] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  const [form, setForm] = useState({
    fullNameAr: '',
    fullNameEn: '',
    birthDate: '',
    address: '',
    phone: '',
    parentName: '',
    parentPhone: '',
    parentRelationship: 'الأب',
    emergencyContact: '',
    schoolName: '',
    stage: 'middle' as 'middle' | 'high',
    grade: GRADES_MIDDLE[0],
    academicYear: '2026-2027',
    hobbies: '',
    talents: '',
    skills: '',
    interests: '',
    notes: '',
  });
  const [customValues, setCustomValues] = useState<Record<string, string>>({});

  useEffect(() => {
    setUid(currentUid || auth.currentUser?.uid || '');
  }, [currentUid]);

  useEffect(() => {
    void fetchCustomFields().then((fields) => setCustomFields(fields.filter((f) => f.isActive)));
  }, []);

  const age = calculateAge(form.birthDate);
  const hobbyOptions = getHobbiesByService(targetService);

  const handleSelectGender = (gender: 'male' | 'female') => {
    const nextService: ServiceId = gender === 'male' ? 'boys' : 'girls';
    if (nextService !== targetService) {
      setSelectedHobbies([]);
    }
    setTargetService(nextService);
  };

  const toggleHobby = (hobby: string) => {
    setSelectedHobbies((prev) =>
      prev.includes(hobby) ? prev.filter((h) => h !== hobby) : [...prev, hobby]
    );
  };

  const handleVerifyGoogle = async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setUid(cred.user.uid);
      showToast('تم التحقق من الحساب بنجاح، يمكنك الآن إرسال الطلب', 'success');
    } catch {
      showToast('تعذر التحقق من الحساب عبر Google', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeUid = uid || auth.currentUser?.uid;
    if (!activeUid) {
      showToast('برجاء التحقق من حسابك أولاً لإرسال طلب التسجيل', 'info');
      return;
    }
    setSubmitting(true);
    try {
      const combinedHobbies = [...selectedHobbies, extraHobbies.trim()].filter(Boolean).join('، ');
      await submitRegistrationRequest({
        serviceId: targetService,
        submitterUid: activeUid,
        fullNameAr: form.fullNameAr.trim(),
        fullNameEn: form.fullNameEn.trim(),
        photoUrl: photoUrl || '',
        birthDate: form.birthDate,
        gender: targetService === 'boys' ? 'male' : 'female',
        address: form.address.trim(),
        phone: form.phone.trim(),
        parentName: form.parentName.trim(),
        parentPhone: form.parentPhone.trim(),
        parentRelationship: form.parentRelationship,
        emergencyContact: form.emergencyContact.trim(),
        schoolName: form.schoolName.trim(),
        stage: form.stage,
        grade: form.grade,
        academicYear: form.academicYear,
        hobbies: combinedHobbies,
        talents: form.talents.trim(),
        skills: form.skills.trim(),
        interests: form.interests.trim(),
        notes: form.notes.trim(),
        customFields: customValues,
      });
      setSubmitted(true);
    } catch {
      showToast('حدث خطأ أثناء إرسال الطلب. تأكد من إدخال جميع البيانات المطلوبة.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div
        data-service={targetService}
        dir="rtl"
        className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] flex items-center justify-center p-6"
      >
        <div className="surface-card rounded-3xl max-w-lg w-full p-10 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold leading-relaxed whitespace-pre-line">
            شكراً ليك يا جميل إنك سجلت عندنا في البرنامج ❤️
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed">
            بياناتك وصلت بنجاح، برجاء انتظار موافقة أمين خدمتك.
          </p>
          <div className="text-xs text-[var(--text-muted)]">
            {getServiceLabel(targetService)} · حالة الطلب: قيد المراجعة
          </div>
          <Button variant="primary" size="lg" onClick={onBack} className="w-full">
            العودة إلى الرئيسية
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div data-service={targetService} dir="rtl" className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة</span>
        </button>

        <div className="surface-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4 pb-5 border-b border-[var(--border-subtle)]">
            <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <ChurchLogo className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">
                {targetService === 'boys' ? 'استمارة تسجيل مخدوم جديد' : 'استمارة تسجيل مخدومة جديدة'}
              </h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                كنيسة الملاك ميخائيل والأمير تادرس الشطبي · {targetService === 'boys' ? 'ولاد الأمير' : 'بنات الأمير'} (إعدادي وثانوي)
              </p>
            </div>
          </div>

          {!uid && (
            <div className="surface-elevated rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-sm">
                <ShieldCheck className="w-5 h-5 text-[var(--accent-text)] shrink-0" />
                <span className="text-[var(--text-secondary)]">
                  لضمان أمان بياناتك ومتابعة حالة قبولك، برجاء التحقق بحساب Google أولاً.
                </span>
              </div>
              <Button type="button" variant="primary" size="sm" onClick={handleVerifyGoogle}>
                التحقق بـ Google
              </Button>
            </div>
          )}

          {uid && currentEmail && (
            <div className="text-xs text-emerald-400">
              تم التحقق من الحساب: {currentEmail}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Personal */}
            <section className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
                01. البيانات الشخصية
              </h2>
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  النوع <span className="text-rose-400">*</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectGender('male')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      targetService === 'boys'
                        ? 'bg-blue-600/20 border-blue-400/60 text-blue-200'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    ولد (مخدوم) — خدمة الأولاد
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectGender('female')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      targetService === 'girls'
                        ? 'bg-fuchsia-600/20 border-fuchsia-400/60 text-fuchsia-200'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    بنت (مخدومة) — خدمة البنات
                  </button>
                </div>
                <p className="text-[11px] text-[var(--accent-text)]">
                  سيتم توجيه طلبك تلقائياً إلى {getServiceLabel(targetService)}
                </p>
              </div>
              <PhotoUploader
                name={form.fullNameAr || 'مخدوم'}
                value={photoUrl}
                onChange={setPhotoUrl}
                label="صورة البروفايل (اختياري)"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="الاسم الكامل بالعربية" required>
                  <Input
                    required
                    value={form.fullNameAr}
                    onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })}
                    placeholder="الاسم الرباعي"
                  />
                </Field>
                <Field label="الاسم بالإنجليزية (اختياري)">
                  <Input
                    value={form.fullNameEn}
                    onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })}
                    placeholder="Full name"
                  />
                </Field>
                <Field label="تاريخ الميلاد" required>
                  <Input
                    type="date"
                    required
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  />
                </Field>
                <Field label="العمر (محسوب تلقائياً)">
                  <Input
                    readOnly
                    value={age !== null ? `${age} سنة` : 'اختر تاريخ الميلاد أولاً'}
                    className="font-mono tabular-nums text-[var(--accent-text)] bg-[var(--surface-elevated)] cursor-default"
                  />
                </Field>
                <Field label="رقم الهاتف" required>
                  <Input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="01xxxxxxxxx"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="العنوان التفصيلي">
                    <Input
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="المنطقة، الشارع، رقم العقار والشقة"
                    />
                  </Field>
                </div>
              </div>
            </section>

            {/* Family */}
            <section className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
                02. بيانات الأسرة وولي الأمر
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="اسم ولي الأمر" required>
                  <Input
                    required
                    value={form.parentName}
                    onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                  />
                </Field>
                <Field label="رقم هاتف ولي الأمر" required>
                  <Input
                    required
                    value={form.parentPhone}
                    onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                    placeholder="01xxxxxxxxx"
                  />
                </Field>
                <Field label="صلة القرابة">
                  <Select
                    value={form.parentRelationship}
                    onChange={(e) => setForm({ ...form, parentRelationship: e.target.value })}
                  >
                    <option value="الأب">الأب</option>
                    <option value="الأم">الأم</option>
                    <option value="الأخ الأكبر">الأخ الأكبر</option>
                    <option value="الأخت الكبرى">الأخت الكبرى</option>
                    <option value="ولي أمر آخر">ولي أمر آخر</option>
                  </Select>
                </Field>
                <Field label="جهة اتصال للطوارئ">
                  <Input
                    value={form.emergencyContact}
                    onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                    placeholder="الاسم والرقم"
                  />
                </Field>
              </div>
            </section>

            {/* Educational */}
            <section className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
                03. البيانات الدراسية
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="المرحلة الدراسية" required>
                  <Select
                    value={form.stage}
                    onChange={(e) => {
                      const stage = e.target.value as 'middle' | 'high';
                      setForm({
                        ...form,
                        stage,
                        grade: stage === 'middle' ? GRADES_MIDDLE[0] : GRADES_HIGH[0],
                      });
                    }}
                  >
                    <option value="middle">المرحلة الإعدادية</option>
                    <option value="high">المرحلة الثانوية</option>
                  </Select>
                </Field>
                <Field label="الصف الدراسي" required>
                  <Select
                    value={form.grade}
                    onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  >
                    {(form.stage === 'middle' ? GRADES_MIDDLE : GRADES_HIGH).map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="اسم المدرسة">
                  <Input
                    value={form.schoolName}
                    onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  />
                </Field>
                <Field label="العام الدراسي">
                  <Input
                    value={form.academicYear}
                    onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                  />
                </Field>
              </div>
            </section>

            {/* Interests */}
            <section className="space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
                04. المواهب والاهتمامات
              </h2>
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  الهوايات ({selectedHobbies.length} مختارة — اختر ما يناسبك)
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
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="المواهب">
                  <Input
                    value={form.talents}
                    onChange={(e) => setForm({ ...form, talents: e.target.value })}
                    placeholder="ترتيل، عزف، تمثيل..."
                  />
                </Field>
                <Field label="المهارات">
                  <Input
                    value={form.skills}
                    onChange={(e) => setForm({ ...form, skills: e.target.value })}
                  />
                </Field>
                <Field label="الاهتمامات">
                  <Input
                    value={form.interests}
                    onChange={(e) => setForm({ ...form, interests: e.target.value })}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="ملاحظات إضافية">
                    <Textarea
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    />
                  </Field>
                </div>
              </div>
            </section>

            {/* Shared Dynamic Custom Registration Fields */}
            {customFields.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-base font-bold text-[var(--text-primary)] pb-2 border-b border-[var(--border-subtle)]">
                  05. بيانات إضافية
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {customFields.map((field) => (
                    <Field key={field.id} label={field.labelAr} required={field.required}>
                      {field.fieldType === 'textarea' ? (
                        <Textarea
                          required={field.required}
                          value={customValues[field.fieldKey] || ''}
                          onChange={(e) =>
                            setCustomValues({ ...customValues, [field.fieldKey]: e.target.value })
                          }
                        />
                      ) : field.fieldType === 'select' ? (
                        <Select
                          required={field.required}
                          value={customValues[field.fieldKey] || ''}
                          onChange={(e) =>
                            setCustomValues({ ...customValues, [field.fieldKey]: e.target.value })
                          }
                        >
                          <option value="">اختر...</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </Select>
                      ) : (
                        <Input
                          type={field.fieldType === 'number' ? 'number' : field.fieldType === 'date' ? 'date' : 'text'}
                          required={field.required}
                          value={customValues[field.fieldKey] || ''}
                          onChange={(e) =>
                            setCustomValues({ ...customValues, [field.fieldKey]: e.target.value })
                          }
                        />
                      )}
                    </Field>
                  ))}
                </div>
              </section>
            )}

            <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
              <Button type="button" variant="secondary" onClick={onBack}>
                إلغاء
              </Button>
              <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري الإرسال...' : 'إرسال طلب التسجيل'}</span>
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
