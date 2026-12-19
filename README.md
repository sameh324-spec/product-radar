# رادار الإعلانات — مصر

داشبورد عربي دارك لتحليل إعلانات فيسبوك/تيك توك في مصر، والبيانات كلها من مكتبة إعلانات ميتا.

## الملفات
- `data/index.json` — قائمة مجموعات البيانات (كل مجموعة = بحث).
- `data/<slug>.json` — المعلنون بنفس الهيكل: name, platform, status, adsCount, longestRunDays, priceEGP, landingUrl, ads[].
- `data/requests.json` — طلبات البحث الجديدة (status: pending).
- `data/results.json` — نتائج آخر job (advertisers[]).
- `data/status.json` — حالة الـ job: pending | searching | processing | ready | error.

## قاعدة الأرقام
كل الـ KPIs بتتحسب من نفس المصفوفة المعروضة. أي سعر مش مقروء = «غير متاح» ومش داخل في المتوسط.

## طلب بحث جديد
الواجهة بتعمل job_id وتحفظ الطلب على الجهاز، وبتفتح GitHub Issue بعنوان `[AD-SEARCH] <product>` — الـ Agent بيقرأ الـ issue، يأكد الكلمة المفتاحية في الشات، ينفّذ البحث، يحدّث `results.json` و`status.json` لـ ready.

مفيش توكن GitHub في الواجهة، ومفيش أي كتابة مباشرة على الريبو من المتصفح.
