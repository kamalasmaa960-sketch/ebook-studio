استوديو الكتب (Ebook Studio)
============================

برنامج لتصميم الكتب الإلكترونية والـ PDF والصور، شغال بالكامل على جهازك من غير إنترنت بعد أول تحميل، ومن غير أي حسابات أو اشتراكات. كل بياناتك بتتخزن على جهازك نفسه (IndexedDB)، ومفيش أي حاجة بتتبعت لأي سيرفر.

النسخة دي ملفاتها كلها في مكان واحد من غير فولدرات، عشان الرفع من التابلت
يبقى سهل ومفيهوش مشاكل.

التشغيل (نشر مجاني على Cloudflare Pages من التابلت)
---------------------------------------------------
الطريقة دي كلها من المتصفح، من غير برامج ومن غير تنزيلات:

1. قبل أي حاجة: ملفات الجافاسكريبت وصلتك باسم آخره .txt لأن جيميل بيمنع
   ملفات .js. شيلي ".txt" من آخر اسم كل ملف آخره ".js.txt".
   مثلًا db.js.txt تبقى db.js. عددهم ١٦ ملف:
   db, dashboard, i18n, templates, backup, pdfutil, pdf-import, pdf-tools,
   editor, insert-tools, sw, fabric.min, jspdf.umd.min, pdf-lib.min,
   pdf.legacy.min, pdf.worker.legacy.min (كلهم آخرهم .js.txt).
   باقي الملفات (html وcss وصور وخط وREADME وmanifest) متتغيرش.
2. افتحي github.com واعملي حساب (مجاني)، ومن زرار + اختاري New repository.
   سميه مثلًا ebook-studio وخليه Public، ودوسي Create.
   لو عندك مستودع قديم فيه النسخة اللي ماشتغلتش: امسحي كل ملفاته الأول
   (افتحي كل ملف ودوسي علامة سلة المهملات) قبل رفع الجديد.
3. جوه المستودع دوسي "uploading an existing file" (أو Add file > Upload files)
   واختاري كل الملفات دفعة واحدة. ارفعيها زي ما هي جنب بعض، من غير ما تعملي
   أي فولدرات. لازم كل الملفات تبقى في الصفحة الرئيسية للمستودع جنب
   index.html مباشرة.
4. افتحي dash.cloudflare.com واعملي حساب (مجاني)، واختاري Workers & Pages
   > Create > Pages > Connect to Git. اختاري مستودع ebook-studio.
5. في إعدادات البناء: Framework preset = None، وBuild command = None (فاضي)،
   وBuild output directory = / (سيبيه فاضي). دوسي Save and Deploy.
6. بعد دقيقة هيطلعلك لينك زي ebook-studio.pages.dev. افتحيه من التابلت.
   أول مرة لازم يكون فيه إنترنت عشان يحمّل الملفات، بعد كده البرنامج بيفتح
   حتى من غير نت خالص.
7. لو كان عندك موقع Cloudflare Pages قديم متوصل بالمستودع: هو بينشر النسخة
   الجديدة لوحده أول ما ترفعي الملفات الجديدة على GitHub، وممكن تحتاجي تعملي
   Retry deployment من لوحة Cloudflare لو الموقع اتحفظ قديم عندك.
8. اختياري: من متصفح التابلت اعملي "Add to Home Screen" عشان يبقى أيقونة
   زي أي تطبيق.

أي تعديل بعد كده: ارفعي الملف المعدّل مكان القديم على GitHub، وCloudflare
بينشر النسخة الجديدة لوحده خلال دقيقة.

طريقة الاستخدام باختصار
-----------------------
- من الصفحة الرئيسية: مشروع جديد (أو من قالب جاهز)، فولدرات لتنظيم المشاريع،
  مفضلة بالنجمة، بحث، وبطاقة توضح مساحة التخزين المستخدمة.
- جوه المشروع: صفحات الكتاب تحت. ممكن تضيفي صفحة بيضاء، أو صفحات من ملف PDF
  (دوسي +PDF واختاري الصفحات)، وتسحبي الصفحات لإعادة الترتيب، وتحذفي أي صفحة.
- أدوات المحرر على الجنب: تحديد، نص، أشكال (٢١ شكل)، إدراج (معادلة رياضية
  بصيغة LaTeX، جدول، رسم بياني)، صور (قص، فلاتر، أشكال قص جاهزة)، رسم حر،
  وممحاة بتشيل العناصر اللي بتلمسيها.
- كل عنصر ليه خصائص: لون، حجم، شفافية، طبقات (قدّام/ورا)، نسخ ولصق.
- التراجع والإرجاع من الأسهم اللي فوق، والحفظ تلقائي طول الوقت.
- التصدير من زرار التنزيل: PNG أو JPG للصفحة الحالية، أو PDF للصفحة الحالية
  أو الكتاب كله أو مدى صفحات (مثل 1-3).
- استيراد كتاب كامل من PDF من الصفحة الرئيسية، وأدوات PDF إضافية:
  دمج أكتر من ملف، واستخراج صفحات.
- النسخ الاحتياطي: من الصفحة الرئيسية صدّري نسخة JSON من كل حاجة واحفظيها
  في مكان آمن، واستورديها في أي وقت (مثلًا لو غيّرتي الجهاز).

حاجات تستاهل تعرفيها
--------------------
- بياناتك على الجهاز اللي بتشتغلي عليه. لو مسحتي بيانات المتصفح، المشاريع
  بتتمسح معاها، فخدي نسخة احتياطية كل شوية.
- المساحة المتاحة على حسب جهازك ومتصفحك (عادة كذا جيجا)، والبرنامج بيوريكي
  المساحة المستخدمة في الصفحة الرئيسية.
- الممحاة بتمسح عناصر كاملة (نص/شكل/صورة) مش جزء من صورة.
- المعادلات بتتكتب بصيغة LaTeX (مثل x = \frac{a}{b}) وبتتدرج كصورة واضحة.
- كل المكتبات محلية جوه الملفات اللي رفعتيها، فمفيش أي اعتماد على الإنترنت
  ولا مفاتيح API ولا تسجيل دخول.

تم بناء واختبار البرنامج بالكامل على مقاس موبايل وتابلت: إنشاء وتعديل
وحذف المشاريع والصفحات، الرسم والنصوص والأشكال والصور والمعادلات والجداول
والرسوم البيانية، استيراد وتصدير PDF وPNG وJPG، النسخ الاحتياطي والاستعادة،
والعمل بدون إنترنت.
تحديث Ebook Studio: الاشتراكات + الأغلفة + اسم المصممة
======================================================

اللي اتضاف:
- تسجيل دخول بالإيميل والباسورد.
- أول استخدام مجاني ١٢ ساعة بعداد ظاهر، وبعدها شاشة دفع فيها الباقات وطرق الدفع. المستخدم يختار باقة ويكتب اسمه ورقم تواصله، والطلب يوصلك في الكنترول.
- لوحة كنترول (control.html): الطلبات (موافقة ورفض وتحديد الأيام)، المستخدمين (زيادة أيام، إيقاف، حذف)، الباقات والأسعار، طرق الدفع، أرقام التواصل (بتظهر في الصفحة الرئيسية)، الأغلفة (لينكات صور)، وتغيير الباسورد.
- زر "غلاف" في المحرر: يختار المستخدم غلاف وبيتضاف كصفحة جديدة في أول الكتاب، وينفع أكتر من غلاف في نفس الكتاب. الغلاف صورة عادية يتحرك ويتكبر ويتعدل عليه.
- أسفل الصفحة الرئيسية: تصميم أسماء كمال الحامدي ورقم 01040621695.

مهم: ارفعي تحديث القص والمعادلات اللي اتبعت قبل كده الأول لو لسه ما رفعتيهوش.

الخطوات بالترتيب (متقدميش خطوة قبل اللي قبلها):

أولا: قاعدة البيانات على Cloudflare
1. افتحي dash.cloudflare.com ثم Storage & Databases ثم D1 SQL Database ثم Create database.
2. الاسم بالظبط: ebook-control-db ودوسي Create.
3. افتحي القاعدة واختاري تبويب Console.
4. الصقي الجزء 1 تحت، ودوسي Execute. استني لحد ما يخلص.
5. امسحي الصندوق، والصقي الجزء 2، ودوسي Execute.
6. امسحي الصندوق، والصقي الجزء 3، ودوسي Execute.
7. من صفحة القاعدة انسخي Database ID (كود طويل بشرطات). ده مش سر، وأنا حطيته بالفعل في ملف wrangler.jsonc اللي معاك في الرسالة دي.

الجزء 1:
CREATE TABLE IF NOT EXISTS admins (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE, pass TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, created_at INTEGER NOT NULL, sub_end INTEGER NOT NULL DEFAULT 0, suspended INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, kind TEXT NOT NULL, ref_id INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS throttle (k TEXT PRIMARY KEY, count INTEGER NOT NULL, started INTEGER NOT NULL);

الجزء 2:
CREATE TABLE IF NOT EXISTS plans (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, days INTEGER NOT NULL, price TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS payment_methods (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, number TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS contact_numbers (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL DEFAULT '', number TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);

الجزء 3:
CREATE TABLE IF NOT EXISTS covers (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL DEFAULT '', url TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, plan_id INTEGER NOT NULL, plan_name TEXT NOT NULL, days INTEGER NOT NULL, price TEXT NOT NULL DEFAULT '', method TEXT NOT NULL DEFAULT '', payer TEXT NOT NULL DEFAULT '', contact TEXT NOT NULL DEFAULT '', reference TEXT NOT NULL DEFAULT '', status TEXT NOT NULL, created_at INTEGER NOT NULL, decided_at INTEGER);

ثانيا: الملفات على GitHub
1. ماترفعيش أي ملف قبل ما تخلصي كل خطوات قاعدة البيانات (أولا)، عشان الموقع ميتقفلش. غيري أسماء الملفات اللي آخرها .txt وشيلي .txt منها: worker و gate و control و editor و sw و insert-tools و i18n و wrangler.jsonc (كلهم آخرهم .txt). الباقي (index.html و editor.html و control.html و control.css و app.css) يتحط زي ما هو.
2. ارفعي كل الملفات (ومعاهم wrangler.jsonc) فوق القديم في المستودع الرئيسي، جنب بعض من غير فولدرات.
3. استني دقيقتين لحد ما Cloudflare ينشر.

ثالثا: أول مرة في الكنترول (مهم، اعمليها فورا)
1. افتحي ebook-studio.kamalasmaa960.workers.dev/control.html
2. أول مرة هيطلب منك تختاري اسم مستخدم وباسورد قوي (١٠ حروف على الأقل). اكتبيهم هنا بس، وماتبعتيهمش لأي حد.
3. أي حد يفتح الصفحة قبلك قبل ما تحطي الباسورد يقدر يعمل الباسورد، فاعمليها أول ما تخلص النشر.
4. من الكنترول: أضيفي الباقات (الاسم والأيام والسعر)، وطرق الدفع (فودافون كاش وغيره)، وأرقام التواصل، والأغلفة.
5. بعد التحديث افتحي الموقع وحدّثي الصفحة مرتين عشان تظهر النسخة الجديدة.

حاجات تعرفيها:
- الأغلفة: حطي لينك مباشر لصورة (https://...). السيرفر بيحمّلها للمستخدم، فمتشتغلش لو الرابط مش صورة.
- المستخدم محتاج إنترنت أول مرة عشان يسجل. بعد كده البرنامج بيشتغل من غير نت لحد ما مدته تخلص.
- التحقق من الاشتراك على السيرفر، لكن البرنامج نفسه ملفات عامة، فمستخدم محترف يقدر يتخطى الشاشة من جهازه. ده ممكن في أي موقع بالشكل ده.
- مفيش تأكيد للإيميل، فممكن حد يعمل أكتر من إيميل ويخد ١٢ ساعة تانية. الدفع بيتأكد بإيدك.
- صور الإيصالات مش بتتخزن، العميل بيبعتها لك على واتساب.
