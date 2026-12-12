# AI proxy Worker — خطوات النشر

الملف `ai-proxy.js` هو وسيط Cloudflare Worker (خطة مجانية) بيشيل مفتاح Gemini.
التطبيق بيبعت له `POST /ai` مع Firebase ID token، والـ Worker بيتحقق من المستخدم والباقة والحد اليومي من Firestore،
بعدين بينادي Gemini ويرجّع النص. المفتاح ما بيوصلش للمتصفح أبدًا.

## اللي لازم أحمد يعمله (دقيقتين)
1. يعمل حساب Cloudflare مجاني (لو معندوش): https://dash.cloudflare.com/sign-up
2. يجيب مفتاح Gemini من https://aistudio.google.com/apikey ويحفظه من خلال لينك آمن (مش في الشات).

## اللي بعمله أنا بعد كده
1. `wrangler deploy` للـ Worker على حسابه.
2. `wrangler secret put GEMINI_API_KEY` — المفتاح يتخزن كـ secret، مش في الكود.
3. أحدد المتغيرات: `FIREBASE_API_KEY`, `FIREBASE_PROJECT_ID`, `MODEL`, `ALLOWED_ORIGINS`.
4. أحط رابط الـ Worker في لوحة المالك → الإعدادات → رابط خدمة AI.

## النشر اليدوي (لو اتعمل من الداشبورد)
1. Workers & Pages → Create → Worker → اسمه `arts-menoufia-ai`.
2. الصق محتوى `ai-proxy.js` في المحرر → Deploy.
3. Settings → Variables:
   - `GEMINI_API_KEY` (Secret)
   - `FIREBASE_API_KEY` = مفتاح الويب للمشروع
   - `FIREBASE_PROJECT_ID` = معرف المشروع
   - `MODEL` = `gemini-2.5-flash`
   - `ALLOWED_ORIGINS` = `https://tgmoviebot-g6635.github.io`
4. جرّب: افتح `https://<worker>.workers.dev/health` → لازم يرجع `{"ok":true}`.

## ملاحظات
- الخطة المجانية للـ Workers بتسمح 100,000 طلب يوميًا — أكتر من كفاية.
- مفيش Cloud Functions ولا Blaze ولا Storage: كل حاجة على الخطة المجانية.
- لو المفتاح اتسرب، يتغير من AI Studio ويتحدث الـ secret — الكود مش بيتغير.
