import React, { useState } from 'react';
import { Calendar, Edit3, Plus, School } from 'lucide-react';
import {
  Button,
  EmptyState,
  Field,
  Input,
  Modal,
  SectionHeader,
  Select,
  Textarea,
  useToast,
} from '../ui/Primitives';
import {
  DEFAULT_SERVICE_CLASSES,
  ensureDefaultClasses,
  getDefaultClassId,
  saveAcademicYear,
  saveClass,
} from '../../lib/db';
import { hasPermission } from '../../lib/helpers';
import type {
  AcademicYear,
  Servant,
  ServiceClass,
  ServiceId,
  Student,
  UserProfile,
} from '../../types';

export function ClassesView({
  user,
  serviceId,
  classes,
  academicYears,
  students,
  servants,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  classes: ServiceClass[];
  academicYears: AcademicYear[];
  students: Student[];
  servants: Servant[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [editing, setEditing] = useState<ServiceClass | null>(null);
  const [form, setForm] = useState({
    nameAr: '',
    stage: 'middle' as ServiceClass['stage'],
    grade: 'الأول الإعدادي',
    academicYear: academicYears.find((y) => y.isCurrent)?.name || '2026-2027',
    meetingDay: 'الجمعة',
    room: '',
    notes: '',
    servantIds: [] as string[],
    assistantServantIds: [] as string[],
    isActive: true,
  });
  const [yearName, setYearName] = useState('2026-2027');
  const [seedingClasses, setSeedingClasses] = useState(false);

  const canManageClasses = hasPermission(user, 'manage_classes');
  const hasMissingDefaultClasses = DEFAULT_SERVICE_CLASSES.some((def) => {
    const id = getDefaultClassId(serviceId, def.key);
    return !classes.some(
      (c) => c.id === id || c.nameAr.trim() === def.nameAr || c.grade.trim() === def.grade
    );
  });

  const handleSeedDefaultClasses = async () => {
    setSeedingClasses(true);
    try {
      const added = await ensureDefaultClasses(serviceId, user, classes);
      if (added > 0) {
        showToast(`تمت إضافة ${added} من الفصول الأساسية بنجاح`);
        await onRefresh();
      } else {
        showToast('جميع الفصول الستة الأساسية موجودة بالفعل', 'info');
      }
    } catch {
      showToast('تعذر إضافة الفصول الأساسية', 'error');
    } finally {
      setSeedingClasses(false);
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({
      nameAr: '',
      stage: 'middle',
      grade: 'الأول الإعدادي',
      academicYear: academicYears.find((y) => y.isCurrent)?.name || '2026-2027',
      meetingDay: 'الجمعة',
      room: '',
      notes: '',
      servantIds: [],
      assistantServantIds: [],
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (c: ServiceClass) => {
    setEditing(c);
    setForm({
      nameAr: c.nameAr,
      stage: c.stage,
      grade: c.grade,
      academicYear: c.academicYear || '2026-2027',
      meetingDay: c.meetingDay || 'الجمعة',
      room: c.room || '',
      notes: c.notes || '',
      servantIds: c.servantIds || [],
      assistantServantIds: c.assistantServantIds || [],
      isActive: c.isActive,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveClass({ ...form, serviceId }, user, editing?.id);
      showToast(editing ? 'تم تحديث الفصل' : 'تم إنشاء الفصل');
      setModalOpen(false);
      await onRefresh();
    } catch {
      showToast('تعذر حفظ الفصل', 'error');
    }
  };

  const handleAddYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveAcademicYear({ serviceId, name: yearName, isCurrent: true }, user);
      showToast('تمت إضافة العام الدراسي');
      setYearModalOpen(false);
      await onRefresh();
    } catch {
      showToast('تعذر إضافة العام الدراسي', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="إدارة الفصول والأعوام الدراسية"
        subtitle={`${classes.length} فصل · ${academicYears.length} عام دراسي`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canManageClasses && hasMissingDefaultClasses && (
              <Button variant="secondary" disabled={seedingClasses} onClick={handleSeedDefaultClasses}>
                <School className="w-4 h-4" />
                <span>{seedingClasses ? 'جاري الإضافة...' : 'إضافة الفصول الستة الأساسية'}</span>
              </Button>
            )}
            <Button variant="secondary" onClick={() => setYearModalOpen(true)}>
              <Calendar className="w-4 h-4" />
              <span>عام دراسي</span>
            </Button>
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" />
              <span>فصل جديد</span>
            </Button>
          </div>
        }
      />

      {classes.length === 0 ? (
        <EmptyState
          icon={<School className="w-6 h-6" />}
          title="لا توجد فصول دراسية بعد"
          description="أضف فصول المرحلة الإعدادية (أولى، تانية، تالتة) والثانوية (أولى، تانية، تالتة) بضغطة واحدة."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {canManageClasses && (
                <Button disabled={seedingClasses} onClick={handleSeedDefaultClasses}>
                  {seedingClasses ? 'جاري الإضافة...' : 'إضافة الفصول الستة الأساسية'}
                </Button>
              )}
              <Button variant="secondary" onClick={openAdd}>إنشاء فصل مخصص</Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {classes.map((c) => {
            const stCount = students.filter((s) => s.classId === c.id && s.status === 'active').length;
            const srvCount = c.servantIds?.length || 0;
            return (
              <div key={c.id} className="surface-card rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base">{c.nameAr}</h3>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {c.stage === 'middle' ? 'إعدادي' : c.stage === 'high' ? 'ثانوي' : 'مجموعة مخصصة'} · {c.grade}
                    </p>
                  </div>
                  <button
                    onClick={() => openEdit(c)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[var(--text-muted)] block">عدد المخدومين</span>
                    <span className="font-mono font-bold text-base tabular-nums">{stCount}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block">الخدام المسندون</span>
                    <span className="font-mono font-bold text-base tabular-nums">{srvCount}</span>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {c.meetingDay || 'الجمعة'} · {c.room || 'قاعة عامة'} · {c.academicYear || '—'}
                </p>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'تعديل الفصل' : 'إنشاء فصل جديد'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="اسم الفصل" required>
              <Input required value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} placeholder="مثال: أولى إعدادي - أ" />
            </Field>
            <Field label="المرحلة" required>
              <Select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as ServiceClass['stage'] })}>
                <option value="middle">إعدادي</option>
                <option value="high">ثانوي</option>
                <option value="custom">مجموعة مخصصة</option>
              </Select>
            </Field>
            <Field label="الصف" required>
              <Input required value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} />
            </Field>
            <Field label="العام الدراسي">
              <Input value={form.academicYear} onChange={(e) => setForm({ ...form, academicYear: e.target.value })} />
            </Field>
            <Field label="يوم الاجتماع">
              <Input value={form.meetingDay} onChange={(e) => setForm({ ...form, meetingDay: e.target.value })} />
            </Field>
            <Field label="القاعة">
              <Input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} />
            </Field>
          </div>
          {servants.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">الخدام المسؤولون</span>
              <div className="flex flex-wrap gap-2">
                {servants.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        servantIds: p.servantIds.includes(s.id)
                          ? p.servantIds.filter((id) => id !== s.id)
                          : [...p.servantIds, s.id],
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs border cursor-pointer ${
                      form.servantIds.includes(s.id)
                        ? 'bg-[var(--accent)] border-transparent text-white'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {s.fullNameAr}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Field label="ملاحظات">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
            <Button type="submit">حفظ الفصل</Button>
          </div>
        </form>
      </Modal>

      <Modal open={yearModalOpen} onClose={() => setYearModalOpen(false)} title="إضافة عام دراسي" maxWidth="max-w-md">
        <form onSubmit={handleAddYear} className="space-y-4">
          <Field label="اسم العام الدراسي" required>
            <Input required value={yearName} onChange={(e) => setYearName(e.target.value)} placeholder="2026-2027" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setYearModalOpen(false)}>إلغاء</Button>
            <Button type="submit">إضافة</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
