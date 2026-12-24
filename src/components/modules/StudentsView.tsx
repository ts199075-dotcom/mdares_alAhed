import React, { useMemo, useState } from 'react';
import {
  Archive,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Avatar,
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  Select,
  StatusText,
  Textarea,
  useToast,
} from '../ui/Primitives';
import { PhotoUploader } from '../ui/PhotoUploader';
import { calculateAge, formatArabicDate, getHobbiesByService, hasPermission } from '../../lib/helpers';
import { deleteStudent, saveStudent, updateStudentStatus } from '../../lib/db';
import type {
  AttendanceRecord,
  CustomRegistrationField,
  FollowUpRecord,
  RewardRecord,
  ServiceClass,
  ServiceId,
  Student,
  UserProfile,
} from '../../types';
import { getStudentTerm } from '../../types';

interface StudentsViewProps {
  user: UserProfile;
  serviceId: ServiceId;
  students: Student[];
  classes: ServiceClass[];
  records: AttendanceRecord[];
  rewards: RewardRecord[];
  followUps: FollowUpRecord[];
  customFields: CustomRegistrationField[];
  onRefresh: () => Promise<void>;
}

const GRADES_MIDDLE = ['الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي'];
const GRADES_HIGH = ['الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي'];

export function StudentsView({
  user,
  serviceId,
  students,
  classes,
  records,
  rewards,
  followUps,
  customFields,
  onRefresh,
}: StudentsViewProps) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [classFilter, setClassFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [viewing, setViewing] = useState<Student | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedHobbies, setSelectedHobbies] = useState<string[]>([]);
  const [extraHobbies, setExtraHobbies] = useState('');

  const hobbyOptions = useMemo(() => getHobbiesByService(serviceId), [serviceId]);

  const emptyForm = {
    fullNameAr: '',
    fullNameEn: '',
    photoUrl: '',
    birthDate: '',
    phone: '',
    address: '',
    parentName: '',
    parentPhone: '',
    parentRelationship: 'الأب',
    emergencyContact: '',
    schoolName: '',
    stage: 'middle' as 'middle' | 'high',
    grade: GRADES_MIDDLE[0],
    academicYear: '2026-2027',
    classId: '',
    hobbies: '',
    talents: '',
    skills: '',
    interests: '',
    notes: '',
    status: 'active' as Student['status'],
    customFields: {} as Record<string, string>,
  };
  const [form, setForm] = useState(emptyForm);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.nameAr])), [classes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (stageFilter !== 'all' && s.stage !== stageFilter) return false;
      if (classFilter !== 'all' && (s.classId || '') !== classFilter) return false;
      if (
        q &&
        !s.fullNameAr.toLowerCase().includes(q) &&
        !(s.phone || '').includes(q) &&
        !(s.parentPhone || '').includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [students, search, stageFilter, classFilter, statusFilter]);

  const toggleHobby = (hobby: string) => {
    setSelectedHobbies((prev) =>
      prev.includes(hobby) ? prev.filter((h) => h !== hobby) : [...prev, hobby]
    );
  };

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setSelectedHobbies([]);
    setExtraHobbies('');
    setModalOpen(true);
  };

  const openEdit = (student: Student) => {
    setEditing(student);
    const parsed = (student.hobbies || '')
      .split(/[،,]/)
      .map((item) => item.trim())
      .filter(Boolean);
    const presetSet = new Set(hobbyOptions);
    const matched = parsed.filter((item) => presetSet.has(item));
    const extras = parsed.filter((item) => !presetSet.has(item));
    setSelectedHobbies(matched);
    setExtraHobbies(extras.join('، '));
    setForm({
      fullNameAr: student.fullNameAr,
      fullNameEn: student.fullNameEn || '',
      photoUrl: student.photoUrl || '',
      birthDate: student.birthDate || '',
      phone: student.phone || '',
      address: student.address || '',
      parentName: student.parentName || '',
      parentPhone: student.parentPhone || '',
      parentRelationship: student.parentRelationship || 'الأب',
      emergencyContact: student.emergencyContact || '',
      schoolName: student.schoolName || '',
      stage: student.stage || 'middle',
      grade: student.grade || GRADES_MIDDLE[0],
      academicYear: student.academicYear || '2026-2027',
      classId: student.classId || '',
      hobbies: student.hobbies || '',
      talents: student.talents || '',
      skills: student.skills || '',
      interests: student.interests || '',
      notes: student.notes || '',
      status: student.status,
      customFields: student.customFields || {},
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const combinedHobbies = [
        ...selectedHobbies,
        ...extraHobbies
          .split(/[،,]/)
          .map((item) => item.trim())
          .filter(Boolean),
      ]
        .filter((val, idx, arr) => arr.indexOf(val) === idx)
        .join('، ');
      await saveStudent(
        {
          ...form,
          hobbies: combinedHobbies,
          serviceId,
          gender: serviceId === 'boys' ? 'male' : 'female',
        },
        user,
        editing?.id
      );
      showToast(editing ? 'تم تحديث البيانات بنجاح' : 'تمت الإضافة بنجاح');
      setModalOpen(false);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ البيانات، تأكد من الصلاحيات والحقول المطلوبة', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (student: Student, next: Student['status']) => {
    try {
      await updateStudentStatus(student, next, user);
      showToast('تم تحديث حالة الحساب');
      await onRefresh();
    } catch {
      showToast('تعذر تحديث الحالة', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await deleteStudent(confirmDelete, user);
      showToast(`تم حذف سجل ${confirmDelete.fullNameAr} نهائياً`);
      if (viewing?.id === confirmDelete.id) setViewing(null);
      setConfirmDelete(null);
      await onRefresh();
    } catch {
      showToast('تعذر حذف السجل، تأكد من الصلاحيات وحاول مرة أخرى', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const isStaff = user.role === 'admin' || user.role === 'assistant' || user.role === 'servant';
  const canAdd = hasPermission(user, 'add_students');
  const canEdit = isStaff;
  const canArchive = isStaff;
  const canDelete = isStaff;

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`إدارة ${getStudentTerm(serviceId, true)}`}
        subtitle={`إجمالي السجلات: ${filtered.length} من أصل ${students.length}`}
        action={
          canAdd ? (
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" />
              <span>{serviceId === 'boys' ? 'إضافة مخدوم' : 'إضافة مخدومة'}</span>
            </Button>
          ) : undefined
        }
      />

      {/* Search & Filters */}
      <div className="surface-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو الهاتف..."
            className="pr-10"
          />
        </div>
        <Select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
          <option value="all">كل المراحل</option>
          <option value="middle">إعدادي</option>
          <option value="high">ثانوي</option>
        </Select>
        <Select value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="all">كل الفصول</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.nameAr}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="active">النشطون فقط</option>
          <option value="suspended">الموقوفون</option>
          <option value="archived">المؤرشفون</option>
          <option value="all">الكل</option>
        </Select>
      </div>

      {/* Directory Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="لا توجد سجلات مطابقة"
          description="يمكنك تعديل خيارات البحث أو إضافة سجل جديد للخدمة."
          action={
            canAdd ? (
              <Button onClick={openAdd}>
                <Plus className="w-4 h-4" />
                <span>إضافة أول سجل</span>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--surface-elevated)] text-[var(--text-secondary)] text-xs">
                <tr>
                  <th className="py-3.5 px-4 text-right font-semibold">الاسم</th>
                  <th className="py-3.5 px-4 text-right font-semibold">الصف والفصل</th>
                  <th className="py-3.5 px-4 text-right font-semibold">العمر</th>
                  <th className="py-3.5 px-4 text-right font-semibold">الهاتف</th>
                  <th className="py-3.5 px-4 text-right font-semibold">الحالة</th>
                  <th className="py-3.5 px-4 text-left font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((s) => {
                  const age = calculateAge(s.birthDate);
                  return (
                    <tr key={s.id} className="hover:bg-[var(--surface-elevated)]/50 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[180px]">
                          <Avatar name={s.fullNameAr} src={s.photoUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{s.fullNameAr}</p>
                            <p className="text-xs text-[var(--text-muted)] truncate">{s.schoolName || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <p className="text-[var(--text-primary)]">{s.grade}</p>
                        <p className="text-[var(--text-muted)]">{classMap.get(s.classId || '') || 'غير مخصص'}</p>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap">
                        {age !== null ? `${age} سنة` : '—'}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap" dir="ltr">
                        {s.phone || s.parentPhone || '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <StatusText status={s.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => setViewing(s)}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                            title="عرض الملف"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canEdit && (
                            <button
                              onClick={() => openEdit(s)}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent-text)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                              title="تعديل"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {canArchive && (
                            <button
                              onClick={() =>
                                handleStatusChange(s, s.status === 'archived' ? 'active' : 'archived')
                              }
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-amber-400 hover:bg-[var(--surface-elevated)] transition-all duration-200 cursor-pointer"
                              title={s.status === 'archived' ? 'إعادة تفعيل' : 'أرشفة'}
                            >
                              {s.status === 'archived' ? (
                                <UserCheck className="w-4 h-4" />
                              ) : (
                                <Archive className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() => setConfirmDelete(s)}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-rose-400 hover:bg-rose-500/12 transition-all duration-200 cursor-pointer"
                              title="حذف نهائي"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `تعديل بيانات ${editing.fullNameAr}` : `إضافة ${getStudentTerm(serviceId)}`}
      >
        <form onSubmit={handleSave} className="space-y-5">
          <PhotoUploader
            name={form.fullNameAr || getStudentTerm(serviceId)}
            value={form.photoUrl}
            onChange={(nextUrl) => setForm({ ...form, photoUrl: nextUrl })}
            label={`صورة ${getStudentTerm(serviceId)}`}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="الاسم الكامل بالعربية" required>
              <Input
                required
                value={form.fullNameAr}
                onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })}
              />
            </Field>
            <Field label="الاسم بالإنجليزية">
              <Input
                value={form.fullNameEn}
                onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })}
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
                value={
                  calculateAge(form.birthDate) !== null
                    ? `${calculateAge(form.birthDate)} سنة`
                    : 'اختر تاريخ الميلاد أولاً'
                }
                className="font-mono tabular-nums text-[var(--accent-text)] bg-[var(--surface-elevated)] cursor-default"
              />
            </Field>
            <Field label="رقم الهاتف">
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="اسم ولي الأمر">
              <Input
                value={form.parentName}
                onChange={(e) => setForm({ ...form, parentName: e.target.value })}
              />
            </Field>
            <Field label="هاتف ولي الأمر">
              <Input
                value={form.parentPhone}
                onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
              />
            </Field>
            <Field label="المرحلة" required>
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
                <option value="middle">إعدادي</option>
                <option value="high">ثانوي</option>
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
            <Field label="الفصل">
              <Select
                value={form.classId}
                onChange={(e) => setForm({ ...form, classId: e.target.value })}
              >
                <option value="">غير مخصص بعد</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nameAr}</option>
                ))}
              </Select>
            </Field>
            <Field label="المدرسة">
              <Input
                value={form.schoolName}
                onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="العنوان">
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </Field>
            </div>
            <div className="sm:col-span-2 space-y-2">
              <span className="text-xs font-medium text-[var(--text-secondary)] block">
                الهوايات ({selectedHobbies.length} مختارة — يمكنك اختيار أكثر من هواية)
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
            <Field label="المواهب">
              <Input
                value={form.talents}
                onChange={(e) => setForm({ ...form, talents: e.target.value })}
              />
            </Field>
            {customFields.filter((f) => f.isActive).map((cf) => (
              <Field key={cf.id} label={cf.labelAr} required={cf.required}>
                <Input
                  required={cf.required}
                  value={form.customFields[cf.fieldKey] || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      customFields: { ...form.customFields, [cf.fieldKey]: e.target.value },
                    })
                  }
                />
              </Field>
            ))}
            <div className="sm:col-span-2">
              <Field label="ملاحظات">
                <Textarea
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'جاري الحفظ...' : 'حفظ البيانات'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Complete Profile Modal */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? `ملف ${viewing.fullNameAr}` : ''}
      >
        {viewing && (() => {
          const sRecords = records.filter((r) => r.studentId === viewing.id);
          const sRewards = rewards.filter((r) => r.studentId === viewing.id);
          const sFollowUps = followUps.filter((f) => f.studentId === viewing.id);
          const presentCount = sRecords.filter((r) => r.servicePresent).length;
          const pct = sRecords.length > 0 ? Math.round((presentCount / sRecords.length) * 100) : 0;

          return (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <Avatar name={viewing.fullNameAr} src={viewing.photoUrl} size="xl" />
                <div>
                  <h4 className="text-lg font-bold">{viewing.fullNameAr}</h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {viewing.grade} · {classMap.get(viewing.classId || '') || 'غير مخصص'} · العمر:{' '}
                    {calculateAge(viewing.birthDate) ?? '—'} سنة
                  </p>
                  <div className="mt-1">
                    <StatusText status={viewing.status} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="surface-elevated rounded-xl p-3">
                  <p className="text-xs text-[var(--text-muted)]">نسبة الحضور</p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{pct}%</p>
                </div>
                <div className="surface-elevated rounded-xl p-3">
                  <p className="text-xs text-[var(--text-muted)]">حضور</p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{presentCount}</p>
                </div>
                <div className="surface-elevated rounded-xl p-3">
                  <p className="text-xs text-[var(--text-muted)]">المكافآت</p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{sRewards.length}</p>
                </div>
                <div className="surface-elevated rounded-xl p-3">
                  <p className="text-xs text-[var(--text-muted)]">زيارات افتقاد</p>
                  <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{sFollowUps.length}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">تاريخ الميلاد</span>
                  <span>{formatArabicDate(viewing.birthDate)}</span>
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">الهاتف</span>
                  <span className="font-mono" dir="ltr">{viewing.phone || '—'}</span>
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">ولي الأمر</span>
                  <span>{viewing.parentName || '—'} ({viewing.parentPhone || '—'})</span>
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">العنوان</span>
                  <span>{viewing.address || '—'}</span>
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">المدرسة</span>
                  <span>{viewing.schoolName || '—'}</span>
                </div>
                <div>
                  <span className="text-xs text-[var(--text-muted)] block">الهوايات والمواهب</span>
                  <span>{[viewing.hobbies, viewing.talents].filter(Boolean).join(' · ') || '—'}</span>
                </div>
              </div>

              {viewing.notes && (
                <div className="surface-elevated rounded-xl p-3 text-sm">
                  <span className="text-xs text-[var(--text-muted)] block mb-1">ملاحظات</span>
                  <p>{viewing.notes}</p>
                </div>
              )}

              {sFollowUps.length > 0 && (
                <div className="space-y-2">
                  <h5 className="text-sm font-bold">سجل الافتقاد والمتابعة</h5>
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {sFollowUps.slice(0, 5).map((f) => (
                      <div key={f.id} className="py-2 text-xs">
                        <span className="text-[var(--accent-text)] font-medium">{f.followUpDate}</span>
                        <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                        <span>{f.summary}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(canEdit || canDelete) && (
                <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const target = viewing;
                        setViewing(null);
                        openEdit(target);
                      }}
                    >
                      <Edit3 className="w-4 h-4" />
                      <span>تعديل البيانات</span>
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setConfirmDelete(viewing)}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>حذف {getStudentTerm(serviceId)}</span>
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => !deleting && setConfirmDelete(null)}
        title={`تأكيد حذف ${getStudentTerm(serviceId)}`}
      >
        {confirmDelete && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-sm leading-relaxed">
              هل أنت متأكد من حذف{' '}
              <strong className="text-rose-200">{confirmDelete.fullNameAr}</strong>{' '}
              نهائياً من {serviceId === 'boys' ? 'خدمة الأولاد' : 'خدمة البنات'}؟
              <p className="text-xs text-[var(--text-secondary)] mt-1.5">
                لا يمكن التراجع عن هذا الإجراء بعد التأكيد. إذا كنت تريد إخفاء السجل مؤقتاً فقط، يمكنك اختيار الأرشفة بدلاً من الحذف.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={deleting}
                onClick={() => setConfirmDelete(null)}
              >
                إلغاء
              </Button>
              {canArchive && confirmDelete.status !== 'archived' && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={deleting}
                  onClick={async () => {
                    const target = confirmDelete;
                    setConfirmDelete(null);
                    await handleStatusChange(target, 'archived');
                  }}
                >
                  <Archive className="w-4 h-4" />
                  <span>أرشفة بدلاً من الحذف</span>
                </Button>
              )}
              <Button
                type="button"
                variant="danger"
                disabled={deleting}
                onClick={handleDeleteConfirm}
              >
                <Trash2 className="w-4 h-4" />
                <span>{deleting ? 'جاري الحذف...' : 'تأكيد الحذف النهائي'}</span>
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
