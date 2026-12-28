# دليل تفعيل التحديث التلقائي المجاني (كل 6 ساعات)

بعد إكمال هذه الخطوات الأربع (مرة واحدة فقط)، سيقوم **GitHub Actions** بتحديث بيانات **محيط الألعاب** كل 6 ساعات تلقائياً **مجاناً (\$0/شهر)** مع حماية مفتاح `RAWG_API_KEY` بالكامل.

---

## الخطوة 1: إنشاء مستودع على GitHub
1. ادخل https://github.com/new
2. سمّه مثلاً: `moheet-al-alab`
3. اختر **Public** (مهم عشان رابط ملف البيانات العام `liveCache.json` يقرأه تطبيق الجوال بدون مفتاح — لا تقلق، ملف `.env` ومفتاحك محميان ومستبعدان تلقائياً عبر `.gitignore`).
4. اضغط **Create repository**.

## الخطوة 2: رفع ملفات المشروع
من الطرفية (PowerShell) داخل مجلد المشروع:
```powershell
cd "C:\Users\سامي\.gemini\antigravity\scratch\moheet-al-alab"
git init
git add .
git status   # تأكد إن ملف .env لا يظهر أبداً في القائمة!
git commit -m "feat: initial Moheet Al-Alab console-first app & auto-sync"
git branch -M main
git remote add origin https://github.com/اسم_حسابك/moheet-al-alab.git
git push -u origin main
```

## الخطوة 3: إضافة مفتاح `RAWG_API_KEY` السري
1. افتح مستودعك على GitHub -> **Settings** -> **Secrets and variables** -> **Actions**.
2. اضغط **New repository secret**.
3. **Name:** `RAWG_API_KEY`
4. **Secret:** الصق مفتاح RAWG الخاص بك -> **Add secret**.
5. *(مهم)* ارجع إلى **Settings** -> **Actions** -> **General** -> تحت **Workflow permissions** اختر **Read and write permissions** ثم **Save**.

## الخطوة 4: تشغيل أول مزامنة والحصول على رابط البيانات الحي
1. افتح تبويب **Actions** في المستودع.
2. اختر **Auto-Sync Moheet Al-Alab Live Data** -> **Run workflow** للتجربة فوراً.
3. بعدها سيعمل تلقائياً **كل 6 ساعات**!

### رابط البيانات الحي اللي بيقرأه تطبيق الجوال (`Expo`):
```text
https://raw.githubusercontent.com/اسم_حسابك/moheet-al-alab/main/public/data/liveCache.json
```
*(أو عبر **GitHub Pages** من Settings -> Pages لسرعة CDN أعلى.)*
