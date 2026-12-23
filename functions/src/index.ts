import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';

admin.initializeApp();
const db = admin.firestore();

/**
 * Scheduled daily task at 12:00 AM Africa/Cairo timezone.
 * Sends idempotent birthday notifications only to the matching service's Admins.
 * Requires Firebase Blaze plan for Cloud Scheduler deployment.
 */
export const dailyBirthdayNotifications = onSchedule(
  {
    schedule: '0 0 * * *',
    timeZone: 'Africa/Cairo',
    region: 'europe-west3',
  },
  async () => {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const currentYear = Number(parts.find((p) => p.type === 'year')?.value);
    const currentMonth = Number(parts.find((p) => p.type === 'month')?.value);
    const currentDay = Number(parts.find((p) => p.type === 'day')?.value);

    for (const serviceId of ['boys', 'girls'] as const) {
      const adminsSnap = await db
        .collection('users')
        .where('serviceId', '==', serviceId)
        .where('role', '==', 'admin')
        .where('status', '==', 'active')
        .get();

      const adminUids = adminsSnap.docs.map((d) => d.id);
      if (adminUids.length === 0) continue;

      const studentsSnap = await db
        .collection('students')
        .where('serviceId', '==', serviceId)
        .where('status', '==', 'active')
        .get();

      for (const stuDoc of studentsSnap.docs) {
        const stu = stuDoc.data();
        if (!stu.birthDate) continue;
        const dob = new Date(stu.birthDate);
        if (Number.isNaN(dob.getTime())) continue;
        if (dob.getMonth() + 1 !== currentMonth || dob.getDate() !== currentDay) continue;

        const idempotentId = `${serviceId}_${stuDoc.id}_${currentYear}`;
        const logRef = db.collection('birthdayNotifications').doc(idempotentId);
        const existingLog = await logRef.get();
        if (existingLog.exists) continue;

        const age = currentYear - dob.getFullYear();
        const batch = db.batch();
        batch.set(logRef, {
          serviceId,
          studentId: stuDoc.id,
          studentName: stu.fullNameAr,
          year: currentYear,
          age,
          birthDate: stu.birthDate,
          notifiedAt: new Date().toISOString(),
        });

        for (const uid of adminUids) {
          const notifRef = db.collection('notifications').doc();
          batch.set(notifRef, {
            serviceId,
            recipientUid: uid,
            category: 'birthday',
            title: `عيد ميلاد سعيد — ${stu.fullNameAr}`,
            message: `يحتفل اليوم ${stu.fullNameAr} بعيد ميلاده الـ ${age}.`,
            isRead: false,
            relatedType: 'students',
            relatedId: stuDoc.id,
            createdAt: new Date().toISOString(),
          });
        }
        await batch.commit();
      }
    }
  }
);
