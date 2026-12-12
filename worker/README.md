# مساعد AI — وسيط Cloudflare Worker

الملف `ai-proxy.js` هو الوسيط اللي بيشيل مفتاح Gemini. التطبيق بيبعت له `POST /ai` مع Firebase ID token،
والوسيط بيتحقق من الجلسة، يقرأ الباقة والحد اليومي من Firestore، يزوّد العدّاد، وبعدين ينادي Gemini ويرجّع النص.
المفتاح عمره ما بيوصل للمتصفح.

## اللي أحمد بيعمله (٣ خطوات، دقيقتين)
1. حساب Cloudflare مجاني: https://dash.cloudflare.com/sign-up (بريد + كلمة سر، بدون كارت).
2. مفتاح Gemini من https://aistudio.google.com/apikey (زر Create API key) — يتحفظ من خلال لينك آمن، مش في الشات.
3. يقول خلص. الباقي عليّا.

## اللي بعمله أنا بعد كده (أمر واحد)
```bash
cd worker
npx wrangler login            # يفتح المتصفح مرة واحدة على حسابه
npx wrangler secret put GEMINI_API_KEY   # ألصق المفتاح من اللينك الآمن، مش من الشات
npx wrangler deploy
curl https://arts-menoufia-ai.<account>.workers.dev/health
```
المتغيرات غير السرية موجودة في `wrangler.toml`:
`FIREBASE_PROJECT_ID` · `FIREBASE_API_KEY` · `MODEL` · `ALLOWED_ORIGINS`

## الطريقة اليدوية من الداشبورد (لو الـ CLI اتعقد)
1. Workers & Pages → Create → Worker → الاسم `arts-menoufia-ai`.
2. الصق محتوى `ai-proxy.js` → Deploy.
3. Settings → Variables and Secrets:
   - `GEMINI_API_KEY` (نوعه Secret)
   - `FIREBASE_PROJECT_ID` = `next-step-c37e8`
   - `FIREBASE_API_KEY` = مفتاح الويب للمشروع
   - `MODEL` = `gemini-2.5-flash`
   - `ALLOWED_ORIGINS` = `https://tgmoviebot-g6635.github.io`
4. افتح `/health` → لازم يرجع `{"ok":true,...}`.

## ربطه بالتطبيق
لوحة المالك → الإعدادات → «رابط خدمة AI» → الصق `https://arts-menoufia-ai.<account>.workers.dev` → حفظ.
التطبيق بيقرأ الرابط من `settings/app.aiWorkerUrl`، فمفيش أي كود بيتغير. لو الرابط فاضي، شاشة المساعد بتقول
«المساعد مش متفعّل» وبتفضل شغالة عادي.

## اختبارات اتعملت على الكود نفسه
- `/health` → 200.
- `POST /ai` بدون توكن → 401.
- `POST /ai` بتوكن غلط → 401 (بعد ما المفتاح يكون متظبط).
- `OPTIONS` → 204 مع CORS.
- توكن حقيقي + مفتاح تجريبي → الطلب بيوصل Gemini فعلاً ويرجع خطأ المفتاح (يعني التحقق والعدّاد والباقة شغالين).

## خطة البديل لو Cloudflare وقف في وشه
1. **Deno Deploy** (جاهز: `deno.ts`) — تسجيل بحساب GitHub اللي عنده بالفعل، بدون كارت.
   dash.deno.com → New Playground → الصق `ai-proxy.js` + `deno.ts` → أضف نفس المتغيرات كـ env → Deploy → الرابط يتحط في لوحة المالك.
2. **Vercel** (خطة Hobby) — تسجيل بـ GitHub، ونضيف ملف `api/ai.js` صغير يلفّ نفس الوسيط.
3. **بدون وسيط مؤقتًا** — التطبيق شغال بالكامل بدون المساعد: الشاشة بتوضح إنه مش متفعّل، وباقي المنصة ما بتتأثرش.

المفتاح في كل الحالات سر واحد: `GEMINI_API_KEY`. تغييره = تحديث الـ secret، والكود ما بيتغيرش.
