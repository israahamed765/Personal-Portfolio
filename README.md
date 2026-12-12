# معرض الأعمال الشخصي — إسراء حمد

**Personal Portfolio CMS** | React · TypeScript · Vite · Express · Vercel Serverless · Cloud Firestore

موقع شخصي ثنائي اللغة (عربي / إنجليزي) مع لوحة تحكم لإدارة المحتوى، ونموذج تواصل، وعرض مشاريع بأسلوب **دراسة حالة** يناسب التوظيف.

- **المعاينة الحية:** [personal-portfolio-israa2.vercel.app](https://personal-portfolio-israa2.vercel.app)
- **المستودع:** [github.com/israahamed765/Personal-Portfolio](https://github.com/israahamed765/Personal-Portfolio)

---

## 1. الفكرة / المشكلة

معظم مواقع البورتفوليو ثابتة: أي تعديل على النبذة أو المشاريع أو الصورة يتطلب تعديل كود وإعادة نشر. هذا غير عملي عند التقديم على وظائف أو تحديث الأعمال باستمرار.

المشكلة الثانية أن بطاقة المشروع المختصرة (عنوان + وصف سطرين) لا تكفي لمسؤول توظيف يريد أن يرى: **لماذا وُجد المشروع، ما دوركِ التقني، وما النتيجة**.

هذا المشروع وُجد ليحل الأمرين:

- منصة واحدة تعرض الهوية المهنية لإسراء حمد للزائر (عربي/إنجليزي).
- نظام إدارة محتوى من المتصفح لتحديث البيانات دون لمس الكود في كل مرة.
- عرض كل مشروع كدراسة حالة كاملة الصفحة (مشكلة → حل ودور → أثر → روابط)، وليس كنافذة منبثقة أو كرت تسويقي فارغ.

---

## 2. الحل والدور التقني

**الدور:** بناء المشروع كاملًا (Full-Stack): الواجهات، واجهات الـ API، ربط قاعدة البيانات، وضبط النشر على Vercel بعد توقف استضافة Railway بسبب حد الاستخدام.

### ماذا يفعل النظام؟

| للزائر | للمسؤولة (لوحة التحكم) |
|---|---|
| صفحة رئيسية، نبذة، مهارات، مشاريع، تواصل | تعديل البيانات الشخصية والصورة والسيرة |
| تبديل اللغة عربي / إنجليزي مع محاذاة LTR/RTL صحيحة | إدارة المهارات والمشاريع (إضافة / تعديل / حذف) |
| إرسال رسالة من نموذج التواصل | صندوق وارد للرسائل مع حذف |
| فتح تفاصيل كل مشروع كصفحة كاملة (`#project/:id`) | حقول دراسة الحالة + رابط فيديو اختياري + تصدير/استيراد JSON |

### المعمارية

```
المتصفح (React + TypeScript + Vite)
        │  GET/POST /api/portfolio
        │  GET/POST/DELETE /api/messages
        ▼
طبقة API
  • محليًا: Express في server.ts (مع Vite middleware)
  • على Vercel: دوال Serverless في مجلد api/
        ▼
Cloud Firestore (قاعدة بيانات مسمّاة وليست default)
  • portfolio/active   → محتوى الموقع
  • messages/{id}      → رسائل الزوار
نسخة احتياطية محلية: src/data/portfolio-active.json
```

**لماذا REST إلى Firestore وليس Firebase Client SDK على Vercel؟**  
SDK العميل يعتمد اتصالًا طويلًا غير مناسب للدوال قصيرة العمر، وكان يسبب بطء أو انتهاء مهلة. تم بناء طبقة `lib/firestore.js` تستخدم Firestore REST API (`GET` للمستندات و`runQuery` للقوائم) حتى تبقى القراءة/الكتابة سريعة داخل حد زمن Vercel.

**لماذا قاعدة مسمّاة؟**  
البيانات محفوظة في Firestore Database ID خاص بمشروع AI Studio، وليس قاعدة `(default)`. ربط المشروع فقط بـ `FIREBASE_PROJECT_ID` دون `FIREBASE_FIRESTORE_DATABASE_ID` كان سيظهر الموقع فارغًا. الكود يثبّت المعرّف الصحيح افتراضيًا حتى لا تضيع بيانات الإنتاج.

### التقنيات ووظيفتها داخل المشروع

| التقنية | الوظيفة |
|---|---|
| **React 19 + TypeScript** | واجهة منظمة بأنواع واضحة (`PersonalInfo`, `Project`, `Skill`, `Message`) |
| **Vite + Tailwind CSS 4** | بناء أمامي سريع وتصميم متجاوب بعرض موحّد (`max-w-5xl`) |
| **IBM Plex Sans Arabic + El Messiri** | خطوط عربية أوضح للعناوين والنصوص |
| **Motion** | انتقالات لوحة التحكم |
| **Express** | سيرفر تطوير محلي ومسار إنتاج بديل (Railway/Node) |
| **Vercel Serverless (`api/`)** | نفس عقود الـ API بعد الانتقال من Railway |
| **Cloud Firestore** | مصدر حقيقة للمحتوى والرسائل |
| **esbuild** | تجميع `server.ts` للتشغيل كـ Node في الإنتاج غير Vercel |

### قرارات تقنية مهمة

- **صفحة تفاصيل كاملة بدل النافذة المنبثقة:** `#project/{id}` يخفي أقسام الرئيسية ويعرض دراسة الحالة بعرض الهيدر نفسه.
- **الفيديو اختياري:** يُحفظ كرابط (YouTube / Vimeo / Drive / MP4). إذا لم يُضف رابط، لا يظهر مكان فارغ ولا يتأثر الشكل.
- **لا رفع فيديو كملف داخل المستند:** Base64 للفيديو يكسر حد 1MB لوثيقة Firestore.
- **ضغط الصور في المتصفح قبل الحفظ:** الصورة تُصغَّر إلى حد أقصى 1000px وتُصدَّر JPEG بجودة 0.75 حتى لا يتجاوز حجم المستند حدود Firestore ولا حد جسم الطلب على Vercel (~4.5MB).
- **Fallback ذكي للنص:** إن لم تُعبَّأ أقسام دراسة الحالة بعد، يظهر الوصف الأصلي في قسم المشكلة حتى لا يُفقد أي نص قديم.
- **ثنائية اللغة:** كل الحقول النصية الأساسية لها `_ar` و `_en`. اتجاه الصفحة يتبع اللغة (`text-start` + `dir`) حتى لا ينحاز الإنجليزي لليمين.
- **حماية حصة Firestore:** أُلغي الاستعلام كل 6 ثوانٍ. فشل القراءة لا يعيد كتابة القالب التجريبي فوق بيانات الإنتاج. عند نفاد الحصة تُعرض النسخة الاحتياطية المحلية.
- **مسارين للنشر بنفس الكود:** `server.ts` للمحلي/Node، و`api/*.js` لـ Vercel، وكلاهما يمر على `lib/firestore.js`.

### هيكل المشروع

```
api/                         دوال Vercel: portfolio + messages
lib/                         إعداد Firebase + تحويل REST ↔ JSON
src/components/Hero.tsx      القسم الرئيسي
src/components/About.tsx     النبذة
src/components/Skills.tsx    المهارات
src/components/Projects.tsx  شبكة المشاريع (صورة + عنوان + عرض التفاصيل)
src/components/ProjectDetails.tsx  صفحة دراسة الحالة الكاملة
src/components/Contact.tsx   نموذج التواصل
src/components/AdminPanel.tsx لوحة التحكم
src/components/Navbar.tsx    الشريط العلوي
src/data/portfolio-active.json  نسخة احتياطية للمحتوى الحقيقي
src/data/portfolio-default.json قالب تجريبي فقط (لا يُكتب فوق الإنتاج)
src/types.ts                 نماذج البيانات
server.ts                    Express للتطوير المحلي
vercel.json                  بناء Vite + تمرير /api إلى الدوال
firestore.rules              قواعد القراءة/الكتابة للمجموعتين المستخدمتين
```

---

## 3. الأثر والنتيجة

- موقع **منشور ويعمل فعليًا على Vercel** بعد تعذّر الاستمرار على Railway (حد الاستخدام).
- البيانات **لم تُفقد عند النقل**: Firestore مستقل عن الاستضافة؛ الملف الشخصي، المهارات، المشاريع، والرسائل بقيت بعد تغيير الاستضافة.
- المحتوى يُحدَّث من لوحة التحكم ويظهر للزائر عبر `/api/portfolio` بدون إعادة بناء الواجهة في كل تعديل صغير.
- عرض المشاريع جاهز للتوظيف: صورة + اسم + «عرض التفاصيل»، والتفاصيل مقسومة إلى مشكلة، حل ودور تقني، أثر، وروابط (Demo / GitHub / فيديو اختياري).
- تشغيل محلي واضح (`npm run dev`) ونشر إنتاج على Serverless مع الإبقاء على مسار Express لمن يحتاج سيرفر Node تقليدي.

### حدود معروفة (صراحة تقنية)

- دخول الأدمن حاليًا كلمة مرور على الواجهة (حماية من العبث العابر، وليست مصادقة مؤسسة مع جلسات خادم).
- خطة Firestore المجانية لها حد يومي للقراءة/الكتابة. الموقع لا يستعلم في حلقة زمنية، ويعتمد نسخة احتياطية عند نفاد الحصة.
- التحسين القادم: Firebase Auth + قواعد أضيق + Storage للملفات الكبيرة.

---

## 4. التشغيل محليًا

**المتطلبات:** Node.js 18 أو أحدث.

```bash
npm install
npm run dev
```

يفتح السيرفر المحلي على المنفذ 3000. Express يشغّل Vite كـ middleware ويعرّض `/api/portfolio` و`/api/messages`.

### أوامر أخرى

```bash
npm run lint          # فحص TypeScript بدون إخراج ملفات
npm run build         # بناء الواجهة + تجميع السيرفر
npm start             # تشغيل النسخة المجمّعة (Node / Railway)
```

### متغيرات البيئة (اختيارية على Vercel)

الملف المرجعي: `.env.example`

| المتغير | متى يُستخدم |
|---|---|
| `FIREBASE_PROJECT_ID` | مع `FIREBASE_FIRESTORE_DATABASE_ID` معًا فقط لتغيير المشروع |
| `FIREBASE_FIRESTORE_DATABASE_ID` | **إلزامي إذا غيّرتِ المشروع** حتى لا تُقرأ قاعدة `(default)` الفارغة |
| `FIREBASE_API_KEY` | مفتاح عميل Firestore REST |
| `GEMINI_API_KEY` | إن لزم تكامل Gemini (غير مطلوب لعرض البورتفوليو) |

إذا تُركت فارغة، يستخدم الكود إعداد المشروع الإنتاجي الحالي حتى لا يظهر الموقع بمحتوى افتراضي فارغ.

### النشر على Vercel

1. المستودع مربوط بمشروع Vercel (Framework: Vite، Output: `dist`).
2. **Vercel Authentication** على Production يجب أن تبقى مطفأة؛ الحماية تقطع طلبات `/api` وتعيد محتوى خاطئ.
3. بعد كل دفع على `main` يتم الـ Deploy تلقائيًا.
4. تحقق سريع: افتحي `/api/portfolio` وتأكدي أن الاستجابة JSON فيها الإيميل الحقيقي وليس `example.com`.

---

## واجهات الـ API

| الطريقة | المسار | الوظيفة |
|---|---|---|
| `GET` | `/api/portfolio` | جلب المحتوى النشط من Firestore، مع نسخة احتياطية محلية إذا فشلت القاعدة |
| `POST` | `/api/portfolio` | حفظ تحديثات اللوحة (يرفض القالب التجريبي) |
| `GET` | `/api/messages` | قائمة رسائل الزوار |
| `POST` | `/api/messages` | إرسال رسالة من نموذج التواصل |
| `DELETE` | `/api/messages/:id` | حذف رسالة من صندوق الوارد |

---

## English snapshot (for recruiters)

A bilingual personal portfolio with a real CMS: React/TypeScript frontend, Express locally, Vercel serverless APIs in production, and Cloud Firestore as the source of truth. Each project opens as a full-page hiring-style case study (problem, solution & role, impact, optional video, live/GitHub links). Images are compressed in the browser before save; videos are URL-based to stay within Firestore/Vercel limits. The app is quota-safe (no polling loop, no sample overwrite) and falls back to a local content backup when Firestore is unavailable. I owned the full stack, including the Railway → Vercel migration without data loss.

---

© إسراء حمد
