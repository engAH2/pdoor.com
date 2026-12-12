بريشيوس دور — موقع الشركة (عربي + إنجليزي)
Precious Door — company website (Arabic + English)

== الرفع / Upload ==
ارفع محتويات المجلد public_html كما هي إلى جذر الاستضافة (public_html أو www أو htdocs).
Upload the CONTENTS of public_html to your hosting root. Arabic is at "/", English at "/en/".
الملف .htaccess مخفي، تأكد من رفعه (يعمل على استضافات Apache).

== تغيير الدومين والبيانات / Change domain & contact details ==
القيم الحالية مؤقتة وتحتاج استبدالها:
  الدومين   https://pdoor.sa        (مقترح، يجب تسجيله)
  البريد     info@pdoor.sa
  واتساب    966558466596
افتح source/build.py وعدّل الأسطر في أعلى الملف (CONFIG)، ثم شغّل:
  pip install beautifulsoup4
  python3 build.py
يُعاد توليد المجلد public_html بالكامل (الصفحتان وsitemap وrobots وبيانات جوجل).
Edit the CONFIG block at the top of source/build.py, then run: python3 build.py

== جوجل / Google ==
1) سجّل الدومين في Google Search Console وأضف الموقع.
2) أرسل الخريطة: https://YOUR-DOMAIN/sitemap.xml
3) اطلب فهرسة الرابطين: / و /en/
