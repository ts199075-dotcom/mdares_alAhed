import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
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
  Preparation,
  PreparationAttachment,
  PreparationComment,
  RegistrationRequest,
  RewardRecord,
  Servant,
  ServiceClass,
  ServiceId,
  ServiceSettings,
  Student,
  UserProfile,
} from '../types';

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function nowIso(): string {
  return new Date().toISOString();
}

export async function logActivity(params: {
  serviceId: ServiceId;
  actor: UserProfile;
  action: string;
  targetType: string;
  targetId?: string;
  details?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'activityLogs'), {
      serviceId: params.serviceId,
      actorUid: params.actor.uid,
      actorName: params.actor.displayName,
      actorRole: params.actor.role,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId || '',
      details: (params.details || '').slice(0, 580),
      createdAt: nowIso(),
    });
  } catch (error) {
    console.warn('Activity log write skipped:', error);
  }
}

export async function createNotification(params: {
  serviceId: ServiceId;
  recipientUid: string;
  category: string;
  title: string;
  message: string;
  relatedType?: string;
  relatedId?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      serviceId: params.serviceId,
      recipientUid: params.recipientUid,
      category: params.category,
      title: params.title.slice(0, 150),
      message: params.message.slice(0, 580),
      isRead: false,
      relatedType: params.relatedType || '',
      relatedId: params.relatedId || '',
      createdAt: nowIso(),
    });
  } catch (error) {
    console.warn('Notification write skipped:', error);
  }
}

export async function fetchServiceCollection<T extends { id: string }>(
  collectionName: string,
  serviceId: ServiceId,
  maxItems = 250
): Promise<T[]> {
  try {
    const q = query(
      collection(db, collectionName),
      where('serviceId', '==', serviceId),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
  }
}

export async function fetchServiceSettings(serviceId: ServiceId): Promise<ServiceSettings> {
  const defaultSettings: ServiceSettings = {
    serviceId,
    serviceNameAr: serviceId === 'boys' ? 'خدمة الأولاد (إعدادي وثانوي)' : 'خدمة البنات (إعدادي وثانوي)',
    assistantManagementEnabled: true,
    rewardMinPercent: 75,
    rewardWindowSessions: 4,
    trackLiturgy: true,
    trackCommunion: true,
    trackTunic: serviceId === 'boys',
    birthdayNotificationsEnabled: true,
  };
  try {
    const snap = await getDoc(doc(db, 'serviceSettings', serviceId));
    if (snap.exists()) {
      return { ...defaultSettings, ...(snap.data() as Partial<ServiceSettings>) };
    }
    return defaultSettings;
  } catch {
    return defaultSettings;
  }
}

export async function saveServiceSettings(settings: ServiceSettings, actor: UserProfile): Promise<void> {
  try {
    await setDoc(doc(db, 'serviceSettings', settings.serviceId), {
      ...settings,
      trackTunic: settings.serviceId === 'boys' ? settings.trackTunic : false,
      updatedBy: actor.uid,
      updatedAt: nowIso(),
    });
    await logActivity({
      serviceId: settings.serviceId,
      actor,
      action: 'تحديث إعدادات الخدمة',
      targetType: 'serviceSettings',
      targetId: settings.serviceId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `serviceSettings/${settings.serviceId}`);
  }
}

export async function fetchCustomFields(): Promise<CustomRegistrationField[]> {
  try {
    const q = query(collection(db, 'customRegistrationFields'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomRegistrationField, 'id'>) }));
  } catch (error) {
    console.warn('Custom fields read fallback:', error);
    return [];
  }
}

export async function saveCustomField(
  data: Omit<CustomRegistrationField, 'id' | 'createdAt'>,
  actor: UserProfile
): Promise<void> {
  try {
    const ref = await addDoc(collection(db, 'customRegistrationFields'), {
      ...data,
      createdBy: actor.uid,
      createdAt: nowIso(),
    });
    await logActivity({
      serviceId: actor.serviceId,
      actor,
      action: 'إضافة حقل تسجيل مخصص مشترك',
      targetType: 'customRegistrationFields',
      targetId: ref.id,
      details: data.labelAr,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'customRegistrationFields');
  }
}

export async function deleteCustomField(fieldId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customRegistrationFields', fieldId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customRegistrationFields/${fieldId}`);
  }
}

export async function saveStudent(
  data: Omit<Student, 'id' | 'createdAt'>,
  actor: UserProfile,
  existingId?: string
): Promise<string> {
  try {
    if (existingId) {
      await updateDoc(doc(db, 'students', existingId), {
        ...data,
        updatedAt: nowIso(),
      });
      await logActivity({
        serviceId: data.serviceId,
        actor,
        action: 'تعديل بيانات مخدوم',
        targetType: 'students',
        targetId: existingId,
        details: data.fullNameAr,
      });
      return existingId;
    }
    const ref = await addDoc(collection(db, 'students'), {
      ...data,
      createdBy: actor.uid,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    await logActivity({
      serviceId: data.serviceId,
      actor,
      action: 'إضافة مخدوم جديد',
      targetType: 'students',
      targetId: ref.id,
      details: data.fullNameAr,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'students');
  }
}

export async function updateStudentStatus(
  student: Student,
  status: Student['status'],
  actor: UserProfile
): Promise<void> {
  try {
    await updateDoc(doc(db, 'students', student.id), { status, updatedAt: nowIso() });
    await logActivity({
      serviceId: student.serviceId,
      actor,
      action: status === 'archived' ? 'أرشفة مخدوم' : status === 'suspended' ? 'إيقاف مخدوم' : 'تفعيل مخدوم',
      targetType: 'students',
      targetId: student.id,
      details: student.fullNameAr,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
  }
}

export async function deleteStudent(
  student: Student,
  actor: UserProfile
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'students', student.id));
    await logActivity({
      serviceId: student.serviceId,
      actor,
      action: 'حذف مخدوم نهائياً',
      targetType: 'students',
      targetId: student.id,
      details: student.fullNameAr,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${student.id}`);
  }
}

export async function submitRegistrationRequest(
  data: Omit<RegistrationRequest, 'id' | 'status' | 'createdAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'registrationRequests'), {
      ...data,
      status: 'pending',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'registrationRequests');
  }
}

export async function reviewRegistrationRequest(
  req: RegistrationRequest,
  decision: 'approved' | 'rejected',
  reviewNote: string,
  actor: UserProfile,
  classId?: string
): Promise<void> {
  const isServant = req.applicantType === 'servant';
  try {
    await updateDoc(doc(db, 'registrationRequests', req.id), {
      status: decision,
      reviewNote,
      reviewedBy: actor.uid,
      updatedAt: nowIso(),
    });

    if (decision === 'approved') {
      if (isServant) {
        await addDoc(collection(db, 'servants'), {
          serviceId: req.serviceId,
          userId: req.submitterUid || '',
          fullNameAr: req.fullNameAr,
          email: req.email || '',
          photoUrl: req.photoUrl || '',
          birthDate: req.birthDate || '',
          phone: req.phone,
          address: req.address || '',
          education: req.education || '',
          educationalLevel: req.educationalLevel || '',
          assignedClassIds: classId ? [classId] : [],
          responsibilities: req.responsibilities || '',
          joiningDate: nowIso().slice(0, 10),
          status: 'active',
          notes: req.notes || '',
          createdBy: actor.uid,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        });
      } else {
        await addDoc(collection(db, 'students'), {
          serviceId: req.serviceId,
          userId: req.submitterUid || '',
          fullNameAr: req.fullNameAr,
          fullNameEn: req.fullNameEn || '',
          photoUrl: req.photoUrl || '',
          birthDate: req.birthDate,
          gender: req.gender,
          address: req.address || '',
          phone: req.phone,
          parentName: req.parentName || '',
          parentPhone: req.parentPhone,
          parentRelationship: req.parentRelationship || '',
          emergencyContact: req.emergencyContact || '',
          schoolName: req.schoolName || '',
          stage: req.stage,
          grade: req.grade,
          academicYear: req.academicYear || '',
          classId: classId || req.classId || '',
          hobbies: req.hobbies || '',
          talents: req.talents || '',
          skills: req.skills || '',
          interests: req.interests || '',
          notes: req.notes || '',
          customFields: req.customFields || {},
          status: 'active',
          createdBy: actor.uid,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        });
      }

      // Activate linked user profile so student/servant can immediately enter their dashboard
      if (req.submitterUid) {
        try {
          await setDoc(
            doc(db, 'users', req.submitterUid),
            {
              uid: req.submitterUid,
              email: req.email || '',
              displayName: req.fullNameAr,
              photoUrl: req.photoUrl || '',
              serviceId: req.serviceId,
              role: isServant ? 'servant' : 'student',
              status: 'active',
              assignedClassIds: classId ? [classId] : [],
              updatedAt: nowIso(),
            },
            { merge: true }
          );
        } catch (err) {
          console.warn('Could not auto-activate linked user doc:', err);
        }
      }
    }

    if (req.submitterUid) {
      await createNotification({
        serviceId: req.serviceId,
        recipientUid: req.submitterUid,
        category: decision === 'approved' ? 'registration_approved' : 'registration_rejected',
        title: decision === 'approved' ? 'تم قبول طلب الانضمام' : 'تحديث بخصوص طلب الانضمام',
        message:
          decision === 'approved'
            ? `أهلاً بك يا ${req.fullNameAr}! تمت الموافقة على انضمامك ${isServant ? 'كخادم/ة' : 'كمخدوم/ة'} في الخدمة.`
            : `نعتذر يا ${req.fullNameAr}، لم يتم قبول الطلب حالياً. ${reviewNote || ''}`,
        relatedType: 'registrationRequests',
        relatedId: req.id,
      });
    }

    await logActivity({
      serviceId: req.serviceId,
      actor,
      action:
        decision === 'approved'
          ? isServant
            ? 'قبول طلب انضمام خادم'
            : 'قبول طلب تسجيل مخدوم'
          : 'رفض طلب تسجيل',
      targetType: 'registrationRequests',
      targetId: req.id,
      details: req.fullNameAr,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `registrationRequests/${req.id}`);
  }
}

export async function saveServant(
  data: Omit<Servant, 'id' | 'createdAt'>,
  actor: UserProfile,
  existingId?: string
): Promise<void> {
  try {
    if (existingId) {
      await updateDoc(doc(db, 'servants', existingId), { ...data, updatedAt: nowIso() });
      await logActivity({
        serviceId: data.serviceId,
        actor,
        action: 'تعديل بيانات خادم',
        targetType: 'servants',
        targetId: existingId,
        details: data.fullNameAr,
      });
    } else {
      const ref = await addDoc(collection(db, 'servants'), {
        ...data,
        createdBy: actor.uid,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
      await logActivity({
        serviceId: data.serviceId,
        actor,
        action: 'إضافة خادم جديد',
        targetType: 'servants',
        targetId: ref.id,
        details: data.fullNameAr,
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'servants');
  }
}

export async function saveAssistant(
  data: Omit<Assistant, 'id' | 'createdAt'>,
  actor: UserProfile,
  existingId?: string
): Promise<void> {
  try {
    if (existingId) {
      await updateDoc(doc(db, 'assistants', existingId), { ...data, updatedAt: nowIso() });
      await logActivity({
        serviceId: data.serviceId,
        actor,
        action: 'تحديث صلاحيات أمين مساعد',
        targetType: 'assistants',
        targetId: existingId,
        details: `${data.fullNameAr} (${data.permissions.length} صلاحية)`,
      });
    } else {
      const ref = await addDoc(collection(db, 'assistants'), {
        ...data,
        createdBy: actor.uid,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
      await logActivity({
        serviceId: data.serviceId,
        actor,
        action: 'إضافة أمين مساعد',
        targetType: 'assistants',
        targetId: ref.id,
        details: data.fullNameAr,
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'assistants');
  }
}

export async function saveClass(
  data: Omit<ServiceClass, 'id' | 'createdAt'>,
  actor: UserProfile,
  existingId?: string
): Promise<void> {
  try {
    if (existingId) {
      await updateDoc(doc(db, 'classes', existingId), { ...data, updatedAt: nowIso() });
      await logActivity({
        serviceId: data.serviceId,
        actor,
        action: 'تعديل فصل دراسي',
        targetType: 'classes',
        targetId: existingId,
        details: data.nameAr,
      });
    } else {
      const ref = await addDoc(collection(db, 'classes'), {
        ...data,
        createdBy: actor.uid,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      });
      await logActivity({
        serviceId: data.serviceId,
        actor,
        action: 'إنشاء فصل جديد',
        targetType: 'classes',
        targetId: ref.id,
        details: data.nameAr,
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, 'classes');
  }
}

export async function saveAcademicYear(
  data: Omit<AcademicYear, 'id' | 'createdAt'>,
  actor: UserProfile
): Promise<void> {
  try {
    const ref = await addDoc(collection(db, 'academicYears'), {
      ...data,
      createdAt: nowIso(),
    });
    await logActivity({
      serviceId: data.serviceId,
      actor,
      action: 'إضافة عام دراسي',
      targetType: 'academicYears',
      targetId: ref.id,
      details: data.name,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'academicYears');
  }
}

export async function deleteAcademicYear(
  yearDoc: AcademicYear,
  actor: UserProfile
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'academicYears', yearDoc.id));
    await logActivity({
      serviceId: yearDoc.serviceId,
      actor,
      action: 'حذف عام دراسي',
      targetType: 'academicYears',
      targetId: yearDoc.id,
      details: yearDoc.name,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `academicYears/${yearDoc.id}`);
  }
}

export const DEFAULT_SERVICE_CLASSES: Array<{
  key: string;
  nameAr: string;
  stage: 'middle' | 'high';
  grade: string;
}> = [
  { key: 'middle_1', nameAr: 'أولى إعدادي', stage: 'middle', grade: 'الأول الإعدادي' },
  { key: 'middle_2', nameAr: 'تانية إعدادي', stage: 'middle', grade: 'الثاني الإعدادي' },
  { key: 'middle_3', nameAr: 'تالتة إعدادي', stage: 'middle', grade: 'الثالث الإعدادي' },
  { key: 'high_1', nameAr: 'أولى ثانوي', stage: 'high', grade: 'الأول الثانوي' },
  { key: 'high_2', nameAr: 'تانية ثانوي', stage: 'high', grade: 'الثاني الثانوي' },
  { key: 'high_3', nameAr: 'تالتة ثانوي', stage: 'high', grade: 'الثالث الثانوي' },
];

export function getDefaultClassId(serviceId: ServiceId, key: string): string {
  return `${serviceId}_class_${key}`;
}

export async function ensureDefaultClasses(
  serviceId: ServiceId,
  actor: UserProfile,
  existingClasses: ServiceClass[] = []
): Promise<number> {
  const existingIds = new Set(existingClasses.map((c) => c.id));
  const existingNames = new Set(
    existingClasses.map((c) => c.nameAr.trim().replace(/\s+/g, ' '))
  );
  const existingGrades = new Set(
    existingClasses.map((c) => c.grade.trim().replace(/\s+/g, ' '))
  );

  let createdCount = 0;
  try {
    for (const def of DEFAULT_SERVICE_CLASSES) {
      const classId = getDefaultClassId(serviceId, def.key);
      if (
        existingIds.has(classId) ||
        existingNames.has(def.nameAr) ||
        existingGrades.has(def.grade)
      ) {
        continue;
      }
      const ref = doc(db, 'classes', classId);
      await setDoc(
        ref,
        {
          serviceId,
          nameAr: def.nameAr,
          stage: def.stage,
          grade: def.grade,
          academicYear: '2026-2027',
          servantIds: [],
          assistantServantIds: [],
          meetingDay: 'الجمعة',
          room: '',
          notes: '',
          isActive: true,
          createdBy: actor.uid,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        },
        { merge: true }
      );
      createdCount += 1;
    }

    if (createdCount > 0) {
      await logActivity({
        serviceId,
        actor,
        action: 'إضافة الفصول الأساسية الستة',
        targetType: 'classes',
        details: `تمت إضافة ${createdCount} فصل دراسي (إعدادي وثانوي)`,
      });
    }
    return createdCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'classes');
  }
}

export async function updateMyProfilePhoto(
  user: UserProfile,
  photoUrl: string,
  linkedStudentId?: string,
  linkedServantId?: string
): Promise<void> {
  const ts = nowIso();
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      photoUrl,
      updatedAt: ts,
    });
    if (linkedStudentId) {
      try {
        await updateDoc(doc(db, 'students', linkedStudentId), {
          photoUrl,
          updatedAt: ts,
        });
      } catch (err) {
        console.warn('Linked student photo sync skipped:', err);
      }
    }
    if (linkedServantId) {
      try {
        await updateDoc(doc(db, 'servants', linkedServantId), {
          photoUrl,
          updatedAt: ts,
        });
      } catch (err) {
        console.warn('Linked servant photo sync skipped:', err);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function createOrGetAttendanceSession(
  serviceId: ServiceId,
  date: string,
  title: string,
  academicYear: string,
  actor: UserProfile,
  extras?: {
    lessonTitle?: string;
    lessonSummary?: string;
    photos?: string[];
    attachments?: PreparationAttachment[];
    notes?: string;
  }
): Promise<AttendanceSession> {
  const sessionId = sanitizeId(`${serviceId}_${date}`);
  const ref = doc(db, 'attendanceSessions', sessionId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = { id: snap.id, ...(snap.data() as Omit<AttendanceSession, 'id'>) };
      if (extras || (title && title !== existing.title)) {
        const mergedUpdates: Partial<AttendanceSession> = {
          title: title || existing.title,
          ...(extras?.lessonTitle !== undefined ? { lessonTitle: extras.lessonTitle } : {}),
          ...(extras?.lessonSummary !== undefined ? { lessonSummary: extras.lessonSummary } : {}),
          ...(extras?.photos !== undefined ? { photos: extras.photos.slice(0, 8) } : {}),
          ...(extras?.attachments !== undefined ? { attachments: extras.attachments.slice(0, 10) } : {}),
          ...(extras?.notes !== undefined ? { notes: extras.notes } : {}),
          updatedAt: nowIso(),
        };
        await updateDoc(ref, mergedUpdates);
        return { ...existing, ...mergedUpdates };
      }
      return existing;
    }
    const payload: Omit<AttendanceSession, 'id'> = {
      serviceId,
      date,
      title: title || `اجتماع الجمعة ${date}`,
      lessonTitle: extras?.lessonTitle || '',
      lessonSummary: extras?.lessonSummary || '',
      photos: extras?.photos ? extras.photos.slice(0, 8) : [],
      attachments: extras?.attachments ? extras.attachments.slice(0, 10) : [],
      academicYear,
      notes: extras?.notes || '',
      createdBy: actor.uid,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    await setDoc(ref, payload);
    await logActivity({
      serviceId,
      actor,
      action: 'إنشاء جلسة حضور جمعة',
      targetType: 'attendanceSessions',
      targetId: sessionId,
      details: `${date} - ${payload.title}`,
    });
    return { id: sessionId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `attendanceSessions/${sessionId}`);
  }
}

export async function updateAttendanceSessionDetails(
  serviceId: ServiceId,
  session: AttendanceSession,
  updates: {
    title?: string;
    lessonTitle?: string;
    lessonSummary?: string;
    photos?: string[];
    attachments?: PreparationAttachment[];
    notes?: string;
  },
  actor: UserProfile
): Promise<void> {
  const ref = doc(db, 'attendanceSessions', session.id);
  try {
    await setDoc(
      ref,
      {
        serviceId,
        date: session.date,
        title: updates.title ?? session.title,
        lessonTitle: updates.lessonTitle ?? session.lessonTitle ?? '',
        lessonSummary: updates.lessonSummary ?? session.lessonSummary ?? '',
        photos: (updates.photos ?? session.photos ?? []).slice(0, 8),
        attachments: (updates.attachments ?? session.attachments ?? []).slice(0, 10),
        notes: updates.notes ?? session.notes ?? '',
        updatedAt: nowIso(),
      },
      { merge: true }
    );
    await logActivity({
      serviceId,
      actor,
      action: 'تحديث تفاصيل وصور وملفات يوم الخدمة',
      targetType: 'attendanceSessions',
      targetId: session.id,
      details: `${session.date} — ${updates.lessonTitle || session.title}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `attendanceSessions/${session.id}`);
  }
}

export async function saveAttendanceBatch(
  serviceId: ServiceId,
  session: AttendanceSession,
  rows: Array<{
    studentId: string;
    classId?: string;
    servicePresent: boolean;
    liturgyPresent: boolean;
    communionPresent: boolean;
    tunicPresent: boolean;
    notes?: string;
  }>,
  actor: UserProfile
): Promise<void> {
  try {
    const CHUNK_SIZE = 400;
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const slice = rows.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const row of slice) {
        const recordId = sanitizeId(`${session.id}_${row.studentId}`);
        const ref = doc(db, 'attendanceRecords', recordId);
        batch.set(ref, {
          serviceId,
          sessionId: session.id,
          date: session.date,
          studentId: row.studentId,
          classId: row.classId || '',
          servicePresent: Boolean(row.servicePresent),
          liturgyPresent: Boolean(row.liturgyPresent),
          communionPresent: Boolean(row.communionPresent),
          tunicPresent: serviceId === 'boys' ? Boolean(row.tunicPresent) : false,
          notes: (row.notes || '').slice(0, 280),
          recordedBy: actor.uid,
          updatedAt: nowIso(),
        });
      }
      await batch.commit();
    }
    await logActivity({
      serviceId,
      actor,
      action: 'حفظ سجل حضور وغياب',
      targetType: 'attendanceSessions',
      targetId: session.id,
      details: `عدد السجلات: ${rows.length} — ${session.date}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendanceRecords');
  }
}

export async function savePreparation(
  data: Omit<Preparation, 'id' | 'createdAt' | 'version' | 'status'>,
  actor: UserProfile
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'preparations'), {
      ...data,
      status: 'submitted',
      version: 1,
      feedback: '',
      reviewedBy: '',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    await logActivity({
      serviceId: data.serviceId,
      actor,
      action: 'تقديم تحضير أسبوعي',
      targetType: 'preparations',
      targetId: ref.id,
      details: data.title,
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'preparations');
  }
}

export async function reviewPreparation(
  prep: Preparation,
  status: Preparation['status'],
  feedback: string,
  actor: UserProfile
): Promise<void> {
  try {
    await updateDoc(doc(db, 'preparations', prep.id), {
      status,
      feedback,
      reviewedBy: actor.uid,
      updatedAt: nowIso(),
    });
    await addDoc(collection(db, 'preparations', prep.id, 'comments'), {
      authorUid: actor.uid,
      authorName: actor.displayName,
      authorRole: actor.role,
      message: feedback || `تم تحديث حالة التحضير إلى: ${status}`,
      createdAt: nowIso(),
    });
    await createNotification({
      serviceId: prep.serviceId,
      recipientUid: prep.servantUid,
      category: status === 'approved' ? 'preparation_approved' : 'preparation_feedback',
      title: status === 'approved' ? 'تم اعتماد التحضير الأسبوعي' : 'ملاحظات على التحضير الأسبوعي',
      message: `${prep.title} — ${feedback || 'برجاء مراجعة التحديث.'}`,
      relatedType: 'preparations',
      relatedId: prep.id,
    });
    await logActivity({
      serviceId: prep.serviceId,
      actor,
      action: 'مراجعة تحضير أسبوعي',
      targetType: 'preparations',
      targetId: prep.id,
      details: `${prep.title} (${status})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `preparations/${prep.id}`);
  }
}

export async function updatePreparationContent(
  prep: Preparation,
  updates: { title: string; content: string; notes: string; serviceDate: string; status?: Preparation['status'] },
  actor: UserProfile
): Promise<void> {
  try {
    await updateDoc(doc(db, 'preparations', prep.id), {
      title: updates.title.trim(),
      content: updates.content.trim(),
      notes: updates.notes.trim(),
      serviceDate: updates.serviceDate,
      ...(updates.status ? { status: updates.status } : {}),
      version: (prep.version || 1) + 1,
      reviewedBy: actor.uid,
      updatedAt: nowIso(),
    });
    await addDoc(collection(db, 'preparations', prep.id, 'comments'), {
      authorUid: actor.uid,
      authorName: actor.displayName,
      authorRole: actor.role,
      message: 'تم تعديل محتوى التحضير من قِبل أمين الخدمة.',
      createdAt: nowIso(),
    });
    await createNotification({
      serviceId: prep.serviceId,
      recipientUid: prep.servantUid,
      category: 'preparation_edited',
      title: 'تم تعديل التحضير الأسبوعي',
      message: `قام ${actor.displayName} بتعديل تحضير "${updates.title.trim()}".`,
      relatedType: 'preparations',
      relatedId: prep.id,
    });
    await logActivity({
      serviceId: prep.serviceId,
      actor,
      action: 'تعديل تحضير خادم',
      targetType: 'preparations',
      targetId: prep.id,
      details: updates.title.trim(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `preparations/${prep.id}`);
  }
}

export async function fetchPreparationComments(prepId: string): Promise<PreparationComment[]> {
  try {
    const q = query(
      collection(db, 'preparations', prepId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PreparationComment, 'id'>) }));
  } catch {
    return [];
  }
}

export async function deletePreparation(
  prep: Preparation,
  actor: UserProfile
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'preparations', prep.id));
    await logActivity({
      serviceId: prep.serviceId,
      actor,
      action: 'حذف تحضير أسبوعي',
      targetType: 'preparations',
      targetId: prep.id,
      details: prep.title,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `preparations/${prep.id}`);
  }
}

export async function submitAbsenceRequest(
  data: Omit<AbsenceRequest, 'id' | 'status' | 'createdAt'>,
  actor: UserProfile
): Promise<void> {
  try {
    const ref = await addDoc(collection(db, 'absenceRequests'), {
      ...data,
      status: 'pending',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    await logActivity({
      serviceId: data.serviceId,
      actor,
      action: 'تقديم طلب اعتذار عن الخدمة',
      targetType: 'absenceRequests',
      targetId: ref.id,
      details: `${data.requestedDate} — ${data.reason}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'absenceRequests');
  }
}

export async function decideAbsenceRequest(
  req: AbsenceRequest,
  status: AbsenceRequest['status'],
  adminComment: string,
  actor: UserProfile
): Promise<void> {
  try {
    await updateDoc(doc(db, 'absenceRequests', req.id), {
      status,
      adminComment,
      reviewedBy: actor.uid,
      updatedAt: nowIso(),
    });
    await createNotification({
      serviceId: req.serviceId,
      recipientUid: req.servantUid,
      category: 'absence_decision',
      title: 'تحديث بخصوص طلب الاعتذار',
      message: `طلب اعتذار يوم ${req.requestedDate}: ${status === 'approved' ? 'مقبول' : status === 'rejected' ? 'مرفوض' : 'مطلوب توضيح'} ${adminComment ? `— ${adminComment}` : ''}`,
      relatedType: 'absenceRequests',
      relatedId: req.id,
    });
    await logActivity({
      serviceId: req.serviceId,
      actor,
      action: 'قرار طلب اعتذار',
      targetType: 'absenceRequests',
      targetId: req.id,
      details: `${req.servantName} (${status})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `absenceRequests/${req.id}`);
  }
}

export async function saveAnnouncement(
  data: Omit<Announcement, 'id' | 'readBy' | 'createdAt'>,
  actor: UserProfile
): Promise<void> {
  try {
    const ref = await addDoc(collection(db, 'announcements'), {
      ...data,
      readBy: [actor.uid],
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    await logActivity({
      serviceId: data.serviceId,
      actor,
      action: 'نشر إعلان جديد',
      targetType: 'announcements',
      targetId: ref.id,
      details: data.title,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'announcements');
  }
}

export async function awardReward(
  data: Omit<RewardRecord, 'id' | 'awardedAt'>,
  actor: UserProfile
): Promise<void> {
  try {
    const ref = await addDoc(collection(db, 'rewards'), {
      ...data,
      awardedAt: nowIso(),
    });
    await logActivity({
      serviceId: data.serviceId,
      actor,
      action: 'منح مكافأة التزام',
      targetType: 'rewards',
      targetId: ref.id,
      details: `${data.studentName} — ${data.rewardTitle}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'rewards');
  }
}

export async function saveFollowUp(
  data: Omit<FollowUpRecord, 'id' | 'createdAt'>,
  actor: UserProfile
): Promise<void> {
  try {
    const ref = await addDoc(collection(db, 'followUps'), {
      ...data,
      createdAt: nowIso(),
    });
    await logActivity({
      serviceId: data.serviceId,
      actor,
      action: 'تسجيل متابعة رعوية',
      targetType: 'followUps',
      targetId: ref.id,
      details: `${data.studentName} — ${data.type}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'followUps');
  }
}

export async function recordBirthdayNotification(
  serviceId: ServiceId,
  student: Student,
  age: number,
  actor: UserProfile
): Promise<void> {
  const year = new Date().getFullYear();
  const id = sanitizeId(`${serviceId}_${student.id}_${year}`);
  try {
    const ref = doc(db, 'birthdayNotifications', id);
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    await setDoc(ref, {
      serviceId,
      studentId: student.id,
      studentName: student.fullNameAr,
      year,
      age,
      birthDate: student.birthDate,
      notifiedAt: nowIso(),
    });
    await createNotification({
      serviceId,
      recipientUid: actor.uid,
      category: 'birthday',
      title: `عيد ميلاد سعيد — ${student.fullNameAr}`,
      message: `يحتفل اليوم ${student.fullNameAr} بعيد ميلاده الـ ${age}.`,
      relatedType: 'students',
      relatedId: student.id,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `birthdayNotifications/${id}`);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function markAllNotificationsRead(notifications: AppNotification[]): Promise<void> {
  try {
    const unread = notifications.filter((n) => !n.isRead);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, 'notifications', n.id), { isRead: true });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function fetchServiceDashboardBundle(serviceId: ServiceId, user: UserProfile) {
  const isStaff = user.role === 'admin' || user.role === 'assistant' || user.role === 'servant';
  const safeList = <T extends { id: string }>(col: string, maxItems: number) =>
    fetchServiceCollection<T>(col, serviceId, maxItems).catch((err) => {
      console.warn(`Skipped collection ${col} for ${serviceId}:`, err);
      return [] as T[];
    });

  const [
    students,
    servants,
    assistants,
    classes,
    academicYears,
    attendanceSessions,
    attendanceRecords,
    preparations,
    absenceRequests,
    announcements,
    registrations,
    rewards,
    followUps,
    activityLogs,
    notifications,
    settings,
    customFields,
  ] = await Promise.all([
    isStaff
      ? safeList<Student>('students', 300)
      : getDocs(query(collection(db, 'students'), where('serviceId', '==', serviceId), where('userId', '==', user.uid), limit(5)))
          .then((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) })))
          .catch(() => [] as Student[]),
    isStaff ? safeList<Servant>('servants', 150) : Promise.resolve([] as Servant[]),
    user.role === 'admin' ? safeList<Assistant>('assistants', 50) : Promise.resolve([] as Assistant[]),
    safeList<ServiceClass>('classes', 80),
    safeList<AcademicYear>('academicYears', 30),
    safeList<AttendanceSession>('attendanceSessions', 300),
    safeList<AttendanceRecord>('attendanceRecords', 2000),
    isStaff ? safeList<Preparation>('preparations', 300) : Promise.resolve([] as Preparation[]),
    isStaff ? safeList<AbsenceRequest>('absenceRequests', 150) : Promise.resolve([] as AbsenceRequest[]),
    safeList<Announcement>('announcements', 120),
    isStaff ? safeList<RegistrationRequest>('registrationRequests', 200) : Promise.resolve([] as RegistrationRequest[]),
    isStaff ? safeList<RewardRecord>('rewards', 250) : Promise.resolve([] as RewardRecord[]),
    isStaff ? safeList<FollowUpRecord>('followUps', 500) : Promise.resolve([] as FollowUpRecord[]),
    user.role === 'admin' || user.role === 'assistant'
      ? safeList<ActivityLog>('activityLogs', 200)
      : Promise.resolve([] as ActivityLog[]),
    getDocs(query(collection(db, 'notifications'), where('serviceId', '==', serviceId), where('recipientUid', '==', user.uid), limit(100)))
      .then((s) => s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })))
      .catch(() => [] as AppNotification[]),
    fetchServiceSettings(serviceId),
    fetchCustomFields(),
  ]);

  return {
    students,
    servants,
    assistants,
    classes,
    academicYears,
    attendanceSessions: attendanceSessions.sort((a, b) => b.date.localeCompare(a.date)),
    attendanceRecords,
    preparations: preparations.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    absenceRequests: absenceRequests.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    announcements: announcements.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    registrations: registrations.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    rewards: rewards.sort((a, b) => b.awardedAt.localeCompare(a.awardedAt)),
    followUps: followUps.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    activityLogs: activityLogs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    notifications: notifications.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    settings,
    customFields,
  };
}
