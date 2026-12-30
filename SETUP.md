# تشغيل قاعدة البيانات ولوحة التحكم
1. أنشئ مشروعاً مجانياً على supabase.com.
2. من SQL Editor شغّل `db/schema.sql` ثم `db/seed.sql` (منتجاتك الحالية).
3. من Authentication ثم Users أضف مستخدماً ببريدك وكلمة مرور قوية، ثم شغّل:
   `insert into admins select id from auth.users where email = 'بريدك';`
   ثم شغّل `db/roles.sql` (بعد السطر السابق مباشرة).
4. ضع Project URL والمفتاح العام anon في `assets/js/config.js`.
5. انشر الموقع كما في القسم التالي.

## النشر على GitHub
1. أنشئ مستودعاً وارفع المشروع باستخدام GitHub Desktop (ليُرفع مجلد `.github` المخفي).
2. من Settings ثم Pages اختر Source: **GitHub Actions**.
3. كل Commit على `main` يُفحص ويُنشر تلقائياً. تابع تبويب Actions.
4. في Supabase: Authentication ثم URL Configuration، ضع رابط الموقع في Site URL، وأضف رابط `account.html` إلى Redirect URLs.

## قبل الإطلاق
- جرّب: حساب عميل، طلب، تأكيده من اللوحة، حساب موظف بصلاحية واحدة.
- أبقِ تأكيد البريد مفعّلاً. خدمة البريد المجانية المدمجة محدودة جداً، فاربط SMTP خاصاً.
- لا تضع مفتاح service_role في أي ملف.

ملاحظة: `data.js` نسخة احتياطية تظهر إذا تعذّر الاتصال بقاعدة البيانات، ولا تتحدّث من اللوحة.
