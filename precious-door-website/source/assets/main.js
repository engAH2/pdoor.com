(function () {
  'use strict';
  var PD = window.PD || {};
  var L = PD.lang === 'en' ? 'en' : 'ar';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var AR = L === 'ar';
  var T = function (ar, en) { return AR ? ar : en; };

  /* ---------------- navigation ---------------- */
  var nav = $('#nav'), burger = $('#burger');
  function closeMenu() { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); }
  burger.addEventListener('click', function () {
    var o = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', o ? 'true' : 'false');
  });
  function go(id) {
    var t = id === 'top' ? document.body : document.getElementById(id);
    if (!t) return;
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { if (id !== 'top') history.replaceState(null, '', '#' + id); } catch (e) {}
  }
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href').slice(1);
      if (!id) return;
      e.preventDefault(); closeMenu(); go(id);
    });
  });

  /* scroll spy + back to top */
  var links = $$('.nav a[href^="#"]').filter(function (a) { return !a.classList.contains('nav-cta'); });
  var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
  var totop = $('#totop');
  function onScroll() {
    var y = window.scrollY + 120, cur = null;
    secs.forEach(function (s) { if (s.offsetTop <= y) cur = s.id; });
    links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + cur); });
    totop.classList.toggle('show', window.scrollY > 700);
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  totop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  /* ---------------- language switch ---------------- */
  var langLink = $('.lang');
  try {
    // explicit file paths work everywhere (local files, previews, any host); on the live domain use clean URLs
    if (/^https?:$/.test(location.protocol) && PD.host && location.hostname.replace(/^www\./, '') === PD.host) {
      langLink.setAttribute('href', AR ? '/en/' : '/');
    }
  } catch (e) {}
  langLink.addEventListener('click', function () {
    var base = langLink.getAttribute('href').split('#')[0];
    langLink.setAttribute('href', location.hash ? base + location.hash : base);
  });

  /* ---------------- contact form ---------------- */
  var fName = $('#fName'), fPhone = $('#fPhone'), fService = $('#fService'), fMsg = $('#fMsg'), err = $('#err');
  function svcLabel() { return fService.options[fService.selectedIndex].textContent; }
  function formText() {
    var n = fName.value.trim(), p = fPhone.value.trim(), m = fMsg.value.trim();
    var lines = [
      T('السلام عليكم، أنا ' + (n || '…') + '.', 'Hello, my name is ' + (n || '…') + '.'),
      T('الخدمة المطلوبة: ', 'Service: ') + svcLabel(),
      m || '…'
    ];
    if (p) lines.push(T('رقم التواصل: ', 'Contact number: ') + p);
    return lines.join('\n');
  }
  function syncLinks() {
    var t = formText();
    $('#wa').href = 'https://wa.me/' + PD.wa + '?text=' + encodeURIComponent(t);
    $('#mail').href = 'mailto:' + PD.email + '?subject=' + encodeURIComponent(T('طلب خدمة: ', 'Service request: ') + svcLabel()) + '&body=' + encodeURIComponent(t);
  }
  function valid() {
    var ok = fName.value.trim() && fMsg.value.trim();
    err.textContent = ok ? '' : T('اكتب اسمك وتفاصيل طلبك أولًا.', 'Please enter your name and your request first.');
    if (!ok) (fName.value.trim() ? fMsg : fName).focus();
    return !!ok;
  }
  [fName, fPhone, fService, fMsg].forEach(function (el) { el.addEventListener('input', function () { syncLinks(); err.textContent = ''; }); });
  ['#wa', '#mail'].forEach(function (s) { $(s).addEventListener('click', function (e) { syncLinks(); if (!valid()) e.preventDefault(); }); });
  $('#form').addEventListener('submit', function (e) { e.preventDefault(); });
  syncLinks();

  /* ---------------- assistant ---------------- */
  var chat = $('#chat'), msgs = $('#msgs'), input = $('#chatIn'), sendBtn = $('#chatSend'), fab = $('#fab');
  var started = false, busy = false, flow = null;

  function openChat() {
    chat.classList.add('open'); fab.style.visibility = 'hidden';
    if (!started) { started = true; bot(GREET[L], mainChips()); }
    setTimeout(function () { input.focus(); }, 50);
  }
  function closeChat() { chat.classList.remove('open'); fab.style.visibility = ''; }
  fab.addEventListener('click', openChat);
  $('#mbarChat').addEventListener('click', openChat);
  $('#chatClose').addEventListener('click', closeChat);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && chat.classList.contains('open')) closeChat(); });

  function scroll() { msgs.scrollTop = msgs.scrollHeight; }
  function mkRow(cls) { var r = document.createElement('div'); r.className = 'row ' + cls; msgs.appendChild(r); return r; }
  function mkMsg(row, text) { var d = document.createElement('div'); d.className = 'm'; d.textContent = text; row.appendChild(d); return d; }

  /* chips: {label, intent | text | href | scroll | act} */
  function renderChips(row, chips) {
    if (!chips || !chips.length) return;
    var box = document.createElement('div'); box.className = 'qr';
    chips.forEach(function (c) {
      var el;
      if (c.href) {
        el = document.createElement('a'); el.href = c.href; el.className = 'chip act';
        if (/^https?:/.test(c.href)) { el.target = '_blank'; el.rel = 'noopener'; }
      } else {
        el = document.createElement('button'); el.type = 'button'; el.className = 'chip' + (c.act ? ' act' : '');
        el.addEventListener('click', function () {
          if (c.scroll) { if (window.matchMedia('(max-width:640px)').matches) closeChat(); go(c.scroll); return; }
          if (c.cancel) { flow = null; bot(T('تم الإلغاء. كيف أخدمك؟', 'Cancelled. How can I help?'), mainChips()); return; }
          ask(c.text || c.label, c.intent, c.value);
        });
      }
      el.textContent = c.label; box.appendChild(el);
    });
    row.appendChild(box);
  }
  function bot(text, chips, delay) {
    var row = mkRow('bot'), m = mkMsg(row, '…'); m.classList.add('wait'); scroll();
    return new Promise(function (res) {
      setTimeout(function () {
        m.textContent = text; m.classList.remove('wait'); renderChips(row, chips); scroll(); res();
      }, delay == null ? 450 : delay);
    });
  }
  function me(text) { var r = mkRow('me'); mkMsg(r, text); scroll(); }

  /* ---- text helpers ---- */
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^؀-ۿa-z0-9\s]/g, ' ');
  }
  function isArabicText(s) { var a = (s.match(/[؀-ۿ]/g) || []).length, b = (s.match(/[a-z]/gi) || []).length; return a >= b; }

  var waBase = 'https://wa.me/' + PD.wa;
  function contactChips() {
    return [
      { label: T('اتصال', 'Call'), href: 'tel:' + PD.phone },
      { label: T('واتساب', 'WhatsApp'), href: waBase },
      { label: T('بريد إلكتروني', 'Email'), href: 'mailto:' + PD.email },
      { label: T('خريطة', 'Map'), href: PD.maps }
    ];
  }
  function mainChips() {
    return [
      { label: T('خدماتنا', 'Our services'), intent: 'services' },
      { label: T('عملاؤنا', 'Our clients'), intent: 'clients' },
      { label: T('التواصل والعنوان', 'Contact & address'), intent: 'contact' },
      { label: T('طلب عرض سعر', 'Request a quote'), intent: 'quote', act: true }
    ];
  }
  var GREET = {
    ar: 'أهلًا بك في بريشيوس دور. أجيب عن خدماتنا وعملائنا وبيانات التواصل، وأجهّز لك طلب عرض السعر خطوة بخطوة. كيف أخدمك؟',
    en: 'Welcome to Precious Door. I can answer questions about our services, clients and contact details, and prepare your quote request step by step. How can I help?'
  };

  /* ---- knowledge: intents ---- */
  var INTENTS = [
    { id: 'greet', w: 1, ar: ['مرحبا', 'السلام', 'اهلا', 'هلا', 'صباح', 'مساء'], en: [' hello', ' hi ', ' hey', 'good morning', 'good evening', 'salam'],
      a: { ar: 'أهلًا وسهلًا! بماذا أستطيع مساعدتك؟', en: 'Hello! What can I help you with?' }, chips: function () { return mainChips(); } },
    { id: 'thanks', w: 1, ar: ['شكرا', 'يعطيك', 'مشكور', 'ممتاز'], en: ['thank', 'thanks', 'great'],
      a: { ar: 'العفو، يسعدنا خدمتك. هل تحتاج شيئًا آخر؟', en: 'You are welcome. Is there anything else you need?' }, chips: function () { return mainChips(); } },
    { id: 'quote', w: 3, ar: ['عرض سعر', 'سعر', 'اسعار', 'تسعير', 'تكلف', ' كم ', 'اطلب', 'طلب', 'احتاج', 'ابغي', ' ابي ', 'اريد', 'حجز', 'استفسار'],
      en: ['quote', 'price', 'pricing', 'cost', ' how much', 'request', 'order', 'need', 'book', 'hire', 'inquiry', 'enquiry'], flow: 'quote' },
    { id: 'services', w: 1, ar: ['خدم', 'نشاط', 'انشطه', 'تقدمون', 'تعملون', 'ماذا تقدم', 'ايش'], en: ['service', 'activit', 'offer', 'what do you', 'provide', 'do you do'],
      a: { ar: 'لدينا 10 أنشطة مرخصة في أربعة مجالات: النقل والشحن، والخدمات اللوجستية والتشغيل، وقطع الغيار، والمقاولات. أي مجال يهمك؟', en: 'We hold 10 licensed activities in four fields: transport and freight, logistics and operations, spare parts, and contracting. Which one interests you?' },
      chips: function () { return [{ label: T('النقل والشحن', 'Transport & freight'), intent: 'transport' }, { label: T('اللوجستيات', 'Logistics'), intent: 'logistics' }, { label: T('قطع الغيار', 'Spare parts'), intent: 'parts' }, { label: T('المقاولات', 'Contracting'), intent: 'contracting' }, { label: T('عرض القسم', 'View section'), scroll: 'services', act: true }]; } },
    { id: 'transport', w: 3, ar: ['نقل', 'شحن', 'شاحن', 'توصيل', 'معدات', 'بضائع', 'حمول'], en: ['transport', 'freight', 'haul', 'truck', 'deliver', 'shipping', 'equipment', 'goods'],
      a: { ar: 'ننقل البضائع والمعدات بالنقل الثقيل (النشاط 492300 و492302)، ونقدم النقل الخفيف للبضائع (492311)، ونورّد المواد الخام ومواد البناء.', en: 'We move goods and equipment by heavy haulage (activities 492300 and 492302), offer light freight transport (492311), and supply raw and building materials.' },
      chips: function () { return [{ label: T('اطلب خدمة نقل', 'Request transport'), intent: 'quote', value: 'transport', act: true }, { label: T('كل الخدمات', 'All services'), intent: 'services' }]; } },
    { id: 'logistics', w: 3, ar: ['لوجست', 'تحميل', 'تفريغ', 'موقف', 'مواقف', 'تشغيل', 'امداد'], en: ['logistic', 'loading', 'unloading', 'parking', 'operation', 'supply chain'],
      a: { ar: 'في الخدمات اللوجستية نقدم: الخدمات اللوجستية (522931)، وتشغيل مراكز تحميل وتفريغ البضائع (522114)، وتشغيل مواقف الشاحنات (522111).', en: 'In logistics we offer logistics services (522931), operation of cargo loading and unloading centers (522114), and operation of truck parking (522111).' },
      chips: function () { return [{ label: T('اطلب خدمة لوجستية', 'Request logistics'), intent: 'quote', value: 'logistics', act: true }, { label: T('كل الخدمات', 'All services'), intent: 'services' }]; } },
    { id: 'parts', w: 3, ar: ['غيار', 'قطع', 'اكسسوار', 'زينه', 'مستعمل', 'جديد'], en: ['spare', 'part', 'accessor', 'used', 'trim'],
      a: { ar: 'نبيع بالجملة والتجزئة قطع الغيار الجديدة (453011) والمستعملة (453012) للسيارات وتوابعها، وقطع غيار الشاحنات والنقل الثقيل (453032).', en: 'We sell, wholesale and retail, new (453011) and used (453012) vehicle spare parts and accessories, and truck and heavy-transport spare parts (453032).' },
      chips: function () { return [{ label: T('اسأل عن قطعة', 'Ask about a part'), intent: 'quote', value: 'spare', act: true }, { label: T('كل الخدمات', 'All services'), intent: 'services' }]; } },
    { id: 'contracting', w: 3, ar: ['مقاول', 'انشاء', 'بناء', 'مباني', 'سكني', 'عمار'], en: ['contract', 'construct', 'building', 'residential', 'build'],
      a: { ar: 'في المقاولات نعمل في الإنشاءات العامة للمباني السكنية (النشاط 410010).', en: 'In contracting we work in the general construction of residential buildings (activity 410010).' },
      chips: function () { return [{ label: T('اطلب خدمة مقاولات', 'Request contracting'), intent: 'quote', value: 'contracting', act: true }, { label: T('كل الخدمات', 'All services'), intent: 'services' }]; } },
    { id: 'clients', w: 2, ar: ['عملاء', 'عميل', 'شركاء', 'شريك', 'تتعاملون', 'مين', 'من هم'], en: ['client', 'customer', 'partner', 'who do you work', 'work with'],
      a: { ar: 'نخدم مصانع الخرسانة الجاهزة وشركات المقاولات وجهات قطاع الإنشاءات. من عملائنا: سنا الأوائل (SACC)، والمسار الحديث، ومصنع التكامل، والعربية، وكيان المدينة، ومساعد الجهني، والوسام.', en: 'We serve ready-mix concrete plants, contracting companies and construction-sector entities. Our clients include SACC, Al-Masar Al-Hadeeth, Al-Takamol, Al Arabia, Kayan AlMadinah, Mosaed Al-Juhani and Alwesam.' },
      chips: function () { return [{ label: T('عرض العملاء', 'View clients'), scroll: 'clients', act: true }, { label: T('كن عميلنا', 'Become a client'), intent: 'quote' }]; } },
    { id: 'about', w: 2, ar: ['من انتم', 'عن الشركه', 'نبذه', 'تاسس', 'تأسس', 'تاريخ', 'من نحن'], en: ['who are you', 'about', 'founded', 'established', 'history', 'company'],
      a: { ar: 'بريشيوس دور شركة سعودية متخصصة في النقل والمقاولات، مقرها المدينة المنورة، تأسست عام 2026 كشركة ذات مسؤولية محدودة.', en: 'Precious Door is a Saudi transport and contracting company headquartered in Madinah, founded in 2026 as a limited liability company.' },
      chips: function () { return [{ label: T('الرؤية', 'Vision'), intent: 'vision' }, { label: T('التراخيص', 'Licensing'), intent: 'license' }, { label: T('عرض القسم', 'View section'), scroll: 'about', act: true }]; } },
    { id: 'vision', w: 3, ar: ['رويه', 'رؤيه', 'رسال', 'قيم', 'اهداف', 'هدف', 'استراتيج'], en: ['vision', 'mission', 'value', 'goal', 'objective', 'strateg'],
      a: { ar: 'رؤيتنا أن نكون إحدى العلامات الرائدة في النقل والخدمات اللوجستية وشريكًا استراتيجيًا موثوقًا في سلاسل إمداد مواد البناء. قيمنا: الموثوقية، الاحترافية، الجودة، المسؤولية، التطوير، الشراكة.', en: 'Our vision is to be a leading brand in transport and logistics and a trusted strategic partner in building-materials supply chains. Our values: reliability, professionalism, quality, responsibility, development and partnership.' },
      chips: function () { return [{ label: T('عرض القسم', 'View section'), scroll: 'vision', act: true }]; } },
    { id: 'license', w: 3, ar: ['ترخيص', 'رخص', 'سجل', 'تجاري', 'رسمي', 'موثوق', 'نظامي'], en: ['licen', 'regist', 'official', 'legal', ' cr ', 'trusted'],
      a: { ar: 'نعم، الشركة مرخصة. هي شركة ذات مسؤولية محدودة بسجل تجاري نشط، الرقم الوطني الموحد 7054605519، صدر بتاريخ 20/06/2026، ويشمل 10 أنشطة مرخصة.', en: 'Yes, the company is licensed. It is a limited liability company with an active commercial registration, unified national number 7054605519, issued on 20/06/2026, covering 10 licensed activities.' },
      chips: function () { return [{ label: T('كل الخدمات', 'All services'), intent: 'services' }]; } },
    { id: 'contact', w: 3, ar: ['تواصل', 'رقم', 'جوال', 'هاتف', 'اتصال', 'اتصل', 'واتس', 'ايميل', 'بريد', 'عنوان', 'موقع', 'مقر', 'وين', 'فين', 'خريط', 'دوام', 'ساعات'],
      en: ['contact', 'phone', 'call', 'whatsapp', 'email', 'mail', 'address', 'location', 'where', 'map', 'reach', 'hours', 'open'],
      a: { ar: 'هاتفنا وواتساب: ' + PD.phoneDisplay + '\nالبريد: ' + PD.email + '\nالعنوان: المدينة المنورة، حي أبو كبير، شارع محمد بن عبدالمنعم بن عمار، مبنى 7452. العنوان الوطني المختصر DMWF7452.',
           en: 'Phone and WhatsApp: ' + PD.phoneDisplay + '\nEmail: ' + PD.email + '\nAddress: Madinah, Abu Kabir District, Muhammad Ibn Abdul Muneam Ibn Ammar St., Building 7452. National short address: DMWF7452.' },
      chips: function () { return contactChips(); } },
    { id: 'bye', w: 1, ar: ['مع السلامه', 'وداعا', ' باي'], en: ['bye', 'goodbye', 'see you'],
      a: { ar: 'في أمان الله. نسعد بخدمتك في أي وقت.', en: 'Goodbye. We are glad to serve you any time.' } }
  ];
  INTENTS.forEach(function (it) {
    it.k = { ar: it.ar.map(norm), en: it.en.map(norm) };
  });
  function byId(id) { for (var i = 0; i < INTENTS.length; i++) if (INTENTS[i].id === id) return INTENTS[i]; }
  function detect(q) {
    var s = ' ' + norm(q).replace(/\s+/g, ' ') + ' ', best = null, bs = 0;
    INTENTS.forEach(function (it) {
      var sc = 0;
      it.k.ar.concat(it.k.en).forEach(function (k) { if (k.trim() && s.indexOf(k) > -1) sc += it.w + (k.length > 4 ? 1 : 0); });
      if (sc > bs) { bs = sc; best = it; }
    });
    return best;
  }

  /* ---- quote flow ---- */
  var SVC = [
    { v: 'transport', ar: 'النقل والشحن', en: 'Transport & freight' },
    { v: 'logistics', ar: 'الخدمات اللوجستية', en: 'Logistics & operations' },
    { v: 'spare', ar: 'قطع الغيار', en: 'Spare parts' },
    { v: 'contracting', ar: 'المقاولات', en: 'Contracting' },
    { v: 'other', ar: 'أخرى', en: 'Something else' }
  ];
  function svcOf(v) { for (var i = 0; i < SVC.length; i++) if (SVC[i].v === v) return SVC[i]; return SVC[4]; }
  function startQuote(preset) {
    flow = { step: 'service', d: {} };
    if (preset) { flow.d.service = preset; flow.step = 'details'; return bot(T('تمام، ' + svcOf(preset).ar + '. اكتب تفاصيل طلبك: ماذا تحتاج، والكمية، والموقع؟', 'Got it: ' + svcOf(preset).en + '. Describe your request: what you need, the quantity and the location.'), [{ label: T('إلغاء', 'Cancel'), cancel: true }]); }
    return bot(T('يسعدنا ذلك. أي خدمة تحتاج؟', 'Happy to help. Which service do you need?'),
      SVC.map(function (s) { return { label: s[L], intent: 'quote', value: s.v }; }).concat([{ label: T('إلغاء', 'Cancel'), cancel: true }]));
  }
  function stepQuote(text, value) {
    var f = flow;
    if (f.step === 'service') {
      f.d.service = value || 'other'; f.step = 'details';
      return bot(T('اكتب تفاصيل طلبك: ماذا تحتاج، والكمية، والموقع؟', 'Describe your request: what you need, the quantity and the location.'), [{ label: T('إلغاء', 'Cancel'), cancel: true }]);
    }
    if (f.step === 'details') {
      f.d.msg = text; f.step = 'name';
      return bot(T('وما اسمك الكريم؟', 'And your name, please?'), [{ label: T('إلغاء', 'Cancel'), cancel: true }]);
    }
    if (f.step === 'name') {
      f.d.name = text; flow = null;
      var s = svcOf(f.d.service);
      var body = T('السلام عليكم، أنا ' + f.d.name + '.\nالخدمة المطلوبة: ' + s.ar + '\n' + f.d.msg, 'Hello, my name is ' + f.d.name + '.\nService: ' + s.en + '\n' + f.d.msg);
      // mirror into the page form so nothing is lost
      fName.value = f.d.name; fMsg.value = f.d.msg; fService.value = f.d.service; syncLinks();
      return bot(T('شكرًا ' + f.d.name + '، طلبك جاهز. اختر طريقة الإرسال:', 'Thank you ' + f.d.name + ', your request is ready. Choose how to send it:'), [
        { label: T('إرسال عبر واتساب', 'Send via WhatsApp'), href: waBase + '?text=' + encodeURIComponent(body) },
        { label: T('إرسال بالبريد', 'Send by email'), href: 'mailto:' + PD.email + '?subject=' + encodeURIComponent(T('طلب خدمة: ', 'Service request: ') + s[L]) + '&body=' + encodeURIComponent(body) },
        { label: T('اتصال', 'Call'), href: 'tel:' + PD.phone }
      ]);
    }
  }

  /* ---- ask ---- */
  async function ask(text, intentId, value) {
    if (busy) return;
    text = (text || '').trim(); if (!text) return;
    busy = true; sendBtn.disabled = true;
    me(text);
    try {
      if (flow && !(intentId && intentId !== 'quote')) {
        await stepQuote(text, value);
      } else {
        flow = null;
        var it = intentId ? byId(intentId) : detect(text);
        if (it && it.flow === 'quote') { await startQuote(value); }
        else if (it) {
          var lang = intentId ? L : (isArabicText(text) ? 'ar' : 'en');
          var chips = it.chips ? it.chips() : null;
          await bot(it.a[lang], chips);
        } else {
          var lg = isArabicText(text) ? 'ar' : 'en';
          await bot(lg === 'ar'
            ? 'لم أجد إجابة دقيقة لهذا السؤال. يمكنك اختيار موضوع من الأسفل، أو التواصل مع فريقنا مباشرة.'
            : 'I could not find a precise answer to that. Pick a topic below, or contact our team directly.',
            mainChips().concat(contactChips().slice(0, 2)));
        }
      }
    } finally { busy = false; sendBtn.disabled = false; input.focus(); }
  }
  $('#chatForm').addEventListener('submit', function (e) { e.preventDefault(); var q = input.value; input.value = ''; ask(q); });

  /* ---------------- motion: header shadow, progress bar, scroll reveal ---------------- */
  (function () {
    var top = $('#top'), prog = $('#prog'), ticking = false;
    function frame() {
      ticking = false;
      var h = document.documentElement.scrollHeight - window.innerHeight;
      if (top) top.classList.toggle('sc', window.scrollY > 8);
      if (prog && h > 0) prog.style.transform = 'scaleX(' + Math.min(1, window.scrollY / h) + ')';
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
    frame();

    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;

    var groups = [
      ['.head', '> *'], ['.manifest', '> *'], ['.steps', '> *'], ['.vm', '> *'], ['.vals', '> *'], ['.obj', '> *'],
      ['.logos', '> *'], ['.faqs', '> *'], ['.cards', '> *'], ['.about-text', '> *'], ['.kv', '> *'], ['.foot-grid', '> *']
    ];
    var singles = ['.sub', '.quote', '.about > :not(.about-text)', '.contact > :not(.cards)', '.foot-base'];
    var items = [];
    function add(el, d, z) { if (el && items.indexOf(el) < 0) { items.push(el); el._d = d; el._z = z; } }
    groups.forEach(function (g) {
      $$(g[0]).forEach(function (box) {
        $$(g[0] + ' ' + g[1]).forEach(function (el) { if (el.parentNode === box) add(el, (box.children.length > 1 ? Array.prototype.indexOf.call(box.children, el) % 3 : 0) * 90, g[0] === '.logos'); });
      });
    });
    singles.forEach(function (q) { $$(q).forEach(function (el) { add(el, 0, false); }); });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target; io.unobserve(el);
        el.classList.add('in');
        setTimeout(function () { el.classList.remove('rv', 'in', 'z'); el.style.removeProperty('--d'); }, 1000 + el._d);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });

    items.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.92 && r.bottom > 0) return; /* already on screen: leave untouched */
      el.classList.add('rv'); if (el._z) el.classList.add('z');
      if (el._d) el.style.setProperty('--d', el._d + 'ms');
      io.observe(el);
    });
    window.addEventListener('beforeprint', function () { items.forEach(function (el) { el.classList.add('in'); }); });
  })();
})();
