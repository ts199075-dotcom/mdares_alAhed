# Security Specification — Church Service Management System

## 1. Data Invariants
1. Every service-scoped document MUST carry a validated `serviceId` (`'boys'` or `'girls'`).
2. A user's `role` and `serviceId` are read exclusively from their trusted `/users/{uid}` document (never from client payloads or URLs).
3. Boys service staff (`admin`, `assistant`, `servant`) can never read or write Girls service records, and vice versa.
4. Students can only read their own `/students` record, their own `/attendanceRecords`, their own `/notifications`, and published `/announcements` matching their `serviceId`. They can NEVER access `/followUps`, other students, or `/activityLogs`.
5. Assistant secretaries only perform actions explicitly granted in their `permissions` list.
6. Users can never self-assign `admin`, `assistant`, or `servant` roles, nor change their own `role`, `serviceId`, `permissions`, or `status`.
7. Activity logs (`/activityLogs`) are strictly append-only (no client update or delete).
8. Document IDs are strictly validated via `^[a-zA-Z0-9_\-]+$` (<= 128 chars) and all string fields enforce `.size()` bounds.
9. The verified bootstrapped owner (`ts199075@gmail.com` with `email_verified == true`) is the sole account permitted to initialize service environments.

## 2. Adversarial Payloads ("Dirty Dozen")
1. Self-elevation on user create: `{ uid: "u1", role: "admin", serviceId: "boys", status: "active" }` -> DENIED
2. Cross-service read by Boys Admin querying `students` where `serviceId == "girls"` -> DENIED
3. Cross-service write by Girls Servant creating `attendanceRecords` with `serviceId: "boys"` -> DENIED
4. Role tampering via user update: `{ role: "admin" }` -> DENIED
5. Service switching via user update: `{ serviceId: "girls" }` -> DENIED
6. Unverified admin email spoof: `email == "ts199075@gmail.com", email_verified == false` -> DENIED
7. Student reading another student's profile: `GET /students/otherStudentId` -> DENIED
8. Student reading pastoral follow-up notes: `GET /followUps/f1` -> DENIED
9. Shadow field injection on registration create: `{ ..., isApproved: true }` -> DENIED
10. Activity log deletion/tampering: `DELETE /activityLogs/log1` -> DENIED
11. Unbounded ID poisoning: `CREATE /students/<1500 char id>` -> DENIED
12. Unauthorized assistant editing settings without `manage_settings` permission -> DENIED
