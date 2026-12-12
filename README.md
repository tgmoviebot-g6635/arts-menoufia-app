# Arts Menoufia — آداب المنوفية

منصة طلاب كلية الآداب، جامعة المنوفية. Firebase (خطة مجانية) + GitHub Pages.

**المشروع الحالي:** `arts-menoufia` (Spark، Firestore في eur3، Email/Password مفعّل).
بيانات المشروع في بلوك `FB` في أعلى `next/assets/js/core.js` — تغيير المشروع = تغيير البلوك ده وبس.

**بناء ملف واحد:** `node build-single.mjs` ينتج `dist/ArtsMenoufia.html` و`-Manager` و`-Owner` (كل حاجة inline).

## المسارات

| الملف | الوصف |
| --- | --- |
| `next/index.html` + `assets/js/app.js` | تطبيق الطلاب (SPA، routes بالـ hash) |
| `next/manager.html` + `assets/js/manager.js` | لوحة مسؤول القسم |
| `next/owner.html` + `assets/js/owner.js` | لوحة مالك المنصة |
| `assets/js/core.js` | تهيئة Firebase، مساعدات الواجهة، قواعد الروابط |
| `assets/js/data.js` | مواصفات المجموعات + قراءات مخزّنة ومقسّمة |
| `assets/js/forms.js` | بناء النماذج وكروت العناصر (مشترك بين اللوحات) |
| `firestore.rules` | قواعد الأمان |
| `firestore.indexes.json` | الفهارس المطلوبة |
| `worker/ai-proxy.js` | Cloudflare Worker لوسيط الذكاء الاصطناعي |

## خطوات الإعداد (مرة واحدة)

1. **Authentication**: Firebase Console → Authentication → Sign-in method → Email/Password → Enable.
2. **Firestore**: أنشئ قاعدة بيانات في وضع الإنتاج (Production mode) في نفس المشروع `next-step-c37e8`.
3. **القواعد**: Firestore → Rules → الصق محتوى `firestore.rules` → Publish.
4. **الفهارس**: Firestore → Indexes → أنشئ الفهارس الموجودة في `firestore.indexes.json` (أو استخدم رابط الخطأ اللي بيظهر في التطبيق).
5. **أول مالك**: أنشئ حساب من التطبيق، وبعدها من Firestore افتح `users/{uid}` وغيّر `role` إلى `owner`.
6. **الباقات**: من لوحة المالك → الباقات (تتحفظ في `ai_plans/free|monthly|yearly`).
7. **الذكاء الاصطناعي**: انشر `worker/ai-proxy.js` على Cloudflare Workers، وحط رابط الـ Worker في لوحة المالك → الإعدادات → رابط خدمة AI.

## بيانات Firestore

`users` · `departments` · `study_levels` · `subjects` · `lectures` · `lecture_schedules` · `exam_schedules` · `news` · `activities` · `files` · `doctors` · `books` · `ai_plans` · `subscriptions` · `payments` · `ai_usage` · `referral_codes` · `referral_attributions` · `referral_conversions` · `rewards` · `reward_transactions` · `notifications` · `posts` · `official_sources` · `audit_logs` · `settings`

- الملفات: روابط خارجية فقط (`url`)، مفيش Firebase Storage.
- المكافآت: كل ٥ اشتراكات مدفوعة وناجحة بكود المسؤول = شهر مجاني، والمجموع تراكمي (`rewards.monthsEarned`).
- المدفوعات: الطالب يبعت طلب (`payments.status = pending`)، والمالك يؤكده فيتحول إلى `paid` + `subscriptions` + `referral_conversions` في معاملة واحدة.
