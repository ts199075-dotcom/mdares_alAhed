import React, { useState } from 'react';
import { Edit3, Plus, Shield, UserCheck } from 'lucide-react';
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
import { calculateAge } from '../../lib/helpers';
import { saveAssistant, saveServant } from '../../lib/db';
import type {
  Assistant,
  PermissionKey,
  Servant,
  ServiceClass,
  ServiceId,
  UserProfile,
} from '../../types';
import { ALL_PERMISSIONS, formatDisplayName, getServantTerm } from '../../types';

export function ServantsView({
  user,
  serviceId,
  servants,
  classes,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  servants: Servant[];
  classes: ServiceClass[];
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Servant | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullNameAr: '',
    email: '',
    photoUrl: '',
    phone: '',
    birthDate: '',
    address: '',
    education: '',
    educationalLevel: '',
    responsibilities: '',
    joiningDate: '',
    notes: '',
    assignedClassIds: [] as string[],
    status: 'active' as Servant['status'],
  });

  const openAdd = () => {
    setEditing(null);
    setForm({
      fullNameAr: '',
      email: '',
      photoUrl: '',
      phone: '',
      birthDate: '',
      address: '',
      education: '',
      educationalLevel: '',
      responsibilities: '',
      joiningDate: '',
      notes: '',
      assignedClassIds: [],
      status: 'active',
    });
    setModalOpen(true);
  };

  const openEdit = (s: Servant) => {
    setEditing(s);
    setForm({
      fullNameAr: s.fullNameAr,
      email: s.email || '',
      photoUrl: s.photoUrl || '',
      phone: s.phone,
      birthDate: s.birthDate || '',
      address: s.address || '',
      education: s.education || '',
      educationalLevel: s.educationalLevel || '',
      responsibilities: s.responsibilities || '',
      joiningDate: s.joiningDate || '',
      notes: s.notes || '',
      assignedClassIds: s.assignedClassIds || [],
      status: s.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveServant({ ...form, serviceId }, user, editing?.id);
      showToast(editing ? 'تم تعديل البيانات' : 'تمت إضافة السجل بنجاح');
      setModalOpen(false);
      await onRefresh();
    } catch {
      showToast('تعذر الحفظ', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleClass = (classId: string) => {
    setForm((prev) => ({
      ...prev,
      assignedClassIds: prev.assignedClassIds.includes(classId)
        ? prev.assignedClassIds.filter((id) => id !== classId)
        : [...prev.assignedClassIds, classId],
    }));
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`إدارة ${getServantTerm(serviceId, true)}`}
        subtitle={`إجمالي: ${servants.length}`}
        action={
          <Button onClick={openAdd}>
            <Plus className="w-4 h-4" />
            <span>إضافة {getServantTerm(serviceId)}</span>
          </Button>
        }
      />

      {servants.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="w-6 h-6" />}
          title={`لا يوجد ${getServantTerm(serviceId, true)} مسجلون بعد`}
          description="أضف فريق الخدمة وحدد الفصول والمسؤوليات لكل منهم."
          action={<Button onClick={openAdd}>إضافة أول سجل</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {servants.map((s) => (
            <div key={s.id} className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={s.fullNameAr} src={s.photoUrl} size="lg" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-sm truncate">
                      {formatDisplayName(s.fullNameAr, 'servant', serviceId)}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] truncate">{s.responsibilities || 'مسؤولية عامة'}</p>
                  </div>
                </div>
                <StatusText status={s.status} />
              </div>
              <div className="text-xs text-[var(--text-secondary)] space-y-1">
                <p>الهاتف: <span className="font-mono" dir="ltr">{s.phone}</span></p>
                {s.birthDate && <p>العمر: {calculateAge(s.birthDate)} سنة</p>}
                <p>الفصول المعينة: {s.assignedClassIds?.length || 0}</p>
              </div>
              <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
                <Button size="sm" variant="ghost" onClick={() => openEdit(s)}>
                  <Edit3 className="w-4 h-4" />
                  <span>تعديل البيانات</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `تعديل ${editing.fullNameAr}` : `إضافة ${getServantTerm(serviceId)}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <PhotoUploader
            name={form.fullNameAr || getServantTerm(serviceId)}
            value={form.photoUrl}
            onChange={(nextUrl) => setForm({ ...form, photoUrl: nextUrl })}
            label={`صورة ${getServantTerm(serviceId)}`}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="الاسم الكامل" required>
              <Input required value={form.fullNameAr} onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })} />
            </Field>
            <Field label="رقم الهاتف" required>
              <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="البريد الإلكتروني">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="تاريخ الميلاد">
              <Input type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
            </Field>
            <Field label="الكلية / العمل">
              <Input value={form.education} onChange={(e) => setForm({ ...form, education: e.target.value })} />
            </Field>
            <Field label="تاريخ الانضمام للخدمة">
              <Input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} />
            </Field>
            <Field label="المسؤوليات">
              <Input value={form.responsibilities} onChange={(e) => setForm({ ...form, responsibilities: e.target.value })} />
            </Field>
            <Field label="الحالة">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Servant['status'] })}>
                <option value="active">نشط</option>
                <option value="suspended">موقوف</option>
                <option value="archived">مؤرشف</option>
              </Select>
            </Field>
          </div>
          {classes.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">الفصول المسندة</span>
              <div className="flex flex-wrap gap-2">
                {classes.map((c) => (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => toggleClass(c.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                      form.assignedClassIds.includes(c.id)
                        ? 'bg-[var(--accent)] border-transparent text-white'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {c.nameAr}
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
            <Button type="submit" disabled={saving}>{saving ? 'جاري الحفظ...' : 'حفظ'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AssistantsView({
  user,
  serviceId,
  assistants,
  enabled,
  onRefresh,
}: {
  user: UserProfile;
  serviceId: ServiceId;
  assistants: Assistant[];
  enabled: boolean;
  onRefresh: () => Promise<void>;
}) {
  const { showToast } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Assistant | null>(null);
  const [form, setForm] = useState({
    fullNameAr: '',
    email: '',
    photoUrl: '',
    phone: '',
    permissions: [] as PermissionKey[],
    status: 'active' as Assistant['status'],
    notes: '',
  });

  const openAdd = () => {
    setEditing(null);
    setForm({ fullNameAr: '', email: '', photoUrl: '', phone: '', permissions: [], status: 'active', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (a: Assistant) => {
    setEditing(a);
    setForm({
      fullNameAr: a.fullNameAr,
      email: a.email,
      photoUrl: a.photoUrl || '',
      phone: a.phone || '',
      permissions: a.permissions || [],
      status: a.status,
      notes: a.notes || '',
    });
    setModalOpen(true);
  };

  const togglePerm = (key: PermissionKey) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveAssistant({ ...form, serviceId }, user, editing?.id);
      showToast(editing ? 'تم تحديث الصلاحيات' : 'تمت إضافة الأمين المساعد');
      setModalOpen(false);
      await onRefresh();
    } catch {
      showToast('تعذر الحفظ', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="إدارة الأمناء المساعدين والصلاحيات"
        subtitle={enabled ? 'لا تُمنح أي صلاحية تلقائياً إلا بتحديد أمين الخدمة' : 'نظام الأمناء المساعدين متوقف من الإعدادات'}
        action={
          enabled ? (
            <Button onClick={openAdd}>
              <Plus className="w-4 h-4" />
              <span>إضافة مساعد</span>
            </Button>
          ) : undefined
        }
      />

      {assistants.length === 0 ? (
        <EmptyState
          icon={<Shield className="w-6 h-6" />}
          title="لا يوجد أمناء مساعدون حالياً"
          description="يمكنك تعيين أمين مساعد وتحديد الصلاحيات الدقيقة المسموح بها لكل مهمة."
          action={enabled ? <Button onClick={openAdd}>إضافة أمين مساعد</Button> : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {assistants.map((a) => (
            <div key={a.id} className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={a.fullNameAr} src={a.photoUrl} size="md" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-base truncate">
                      {formatDisplayName(a.fullNameAr, 'assistant', serviceId)}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] truncate" dir="ltr">{a.email}</p>
                  </div>
                </div>
                <StatusText status={a.status} />
              </div>
              <p className="text-xs text-[var(--accent-text)]">
                عدد الصلاحيات الممنوحة: <span className="font-mono">{a.permissions?.length || 0}</span> من {ALL_PERMISSIONS.length}
              </p>
              <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
                <Button size="sm" variant="secondary" onClick={() => openEdit(a)}>
                  <Shield className="w-4 h-4" />
                  <span>تعديل الصلاحيات</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="محرر صلاحيات الأمين المساعد">
        <form onSubmit={handleSave} className="space-y-5">
          <PhotoUploader
            name={form.fullNameAr || 'أمين مساعد'}
            value={form.photoUrl}
            onChange={(nextUrl) => setForm({ ...form, photoUrl: nextUrl })}
            label="صورة الأمين المساعد"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="الاسم الكامل" required>
              <Input required value={form.fullNameAr} onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })} />
            </Field>
            <Field label="البريد الإلكتروني" required>
              <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="الهاتف">
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </Field>
            <Field label="الحالة">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Assistant['status'] })}>
                <option value="active">نشط</option>
                <option value="suspended">موقوف</option>
              </Select>
            </Field>
          </div>
          <div className="space-y-2">
            <h4 className="text-sm font-bold">الصلاحيات التفصيلية ({form.permissions.length} محددة)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ALL_PERMISSIONS.map((p) => {
                const checked = form.permissions.includes(p.key);
                return (
                  <label
                    key={p.key}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[var(--accent-soft)] border-[var(--border-strong)] text-[var(--text-primary)]'
                        : 'bg-[var(--canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePerm(p.key)}
                      className="accent-blue-500 w-4 h-4"
                    />
                    <span>{p.labelAr}</span>
                  </label>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>إلغاء</Button>
            <Button type="submit">حفظ الصلاحيات</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
