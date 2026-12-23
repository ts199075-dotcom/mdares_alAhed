# دليل إعداد وتشغيل منظومة إدارة خدمة الكنيسة

## 1. المصادقة (Firebase Authentication)
- **Google Sign-In**: مفعّل ويعمل مباشرة داخل التطبيق.
- **Email & Password (اختياري)**: لتفعيل تسجيل الدخول بالبريد وكلمة المرور وإعادة تعيين كلمة المرور:
  1. افتح لوحة [Firebase Console](https://console.firebase.google.com).
  2. اختر **Authentication → Sign-in method**.
  3. فعّل مزود **Email/Password**.

## 2. عزل الخدمتين (Boys & Girls Multi-Tenant Isolation)
- كل مستند في Firestore يحتوي على حقل `serviceId` (`boys` أو `girls`).
- قواعد الأمان في `firestore.rules` تمنع أي مستخدم من الوصول إلى بيانات الخدمة الأخرى أو تعديل دوره (`role`) أو صلاحياته (`permissions`).
- المالك الأولي (`ts199075@gmail.com`) فقط يمتلك صلاحية تهيئة الخدمتين وتبديل البيئة للمعاينة والإدارة.

## 3. المهام المجدولة لأعياد الميلاد (Cloud Functions)
- الكود جاهز في `functions/src/index.ts` ليعمل يومياً الساعة **12:00 منتصف الليل بتوقيت القاهرة (`Africa/Cairo`)**.
- **متطلب مهم**: يتطلب نشر Cloud Functions المجدولة تفعيل خطة **Firebase Blaze (Pay-as-you-go)**.
- أمر النشر:
  ```bash
  firebase deploy --only functions,firestore:indexes,storage
  ```

## 4. مراجعة قواعد الأمان
- تم إنشاء `firestore.rules` و `storage.rules` و `firestore.indexes.json`.
- يُنصح دائماً بمراجعة القواعد وتجربتها عبر Firebase Emulator قبل الإطلاق العام.
