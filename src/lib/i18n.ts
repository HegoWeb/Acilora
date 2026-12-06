export type AppLang = 'tr' | 'en' | 'ar';

export const LANG_SPEECH_LOCALE: Record<AppLang, 'tr-TR' | 'en-US' | 'ar-SA'> = {
  tr: 'tr-TR',
  en: 'en-US',
  ar: 'ar-SA',
};

export interface UiStrings {
  skipToMain: string;
  skipToVideo: string;
  voiceModeBtn: string;
  voiceModeOn: string;
  voiceModeOff: string;
  cmdBtn: string;
  cmdListening: string;
  cmdStartLabel: string;
  cmdStopLabel: string;
  largeTextLabel: string;
  largeTextOnLabel: string;
  call112: string;
  call112Aria: string;
  footerKvkk: string;
  footerPrivacy: string;
  footerCookie: string;
  homeTitle: string;
  homeSubtitle: string;
  searchPlaceholder: string;
  searchAria: string;
  searchClear: string;
  searchResults: string;
  noSearchResults: string;
  otherGuides: string;
  disclaimer: string;
  voiceUnlockHome: string;
  voiceUnlockGuide: string;
  voiceListTopicsBtn: string;
  voiceCommandBtn: string;
  voiceStopListenBtn: string;
  voiceMuteBtn: string;
  voiceActiveHint: string;
  listeningHint: string;
  speakingHint: string;
  detectedCommandPrefix: string;
  closeToHomeAria: string;
  playVideo: string;
  playBtn: string;
  pauseBtn: string;
  restartBtn: string;
  muteBtn: string;
  unmuteBtn: string;
  cprOn: string;
  cprOff: string;
  silentRescueNotice: string;
  showSteps: string;
  hideSteps: string;
  emergency112Short: string;
  errorTitle: string;
  errorBody: string;
  errorReload: string;
  errorHome: string;
}

export const UI_STRINGS: Record<AppLang, UiStrings> = {
  tr: {
    skipToMain: 'Ana içeriğe geç',
    skipToVideo: 'Videoya ve sesli anlatıma geç',
    voiceModeBtn: 'Sesli',
    voiceModeOn: 'Sesli Rehber Modu Açık',
    voiceModeOff: 'Sesli Rehber Modu Aç',
    cmdBtn: 'Komut',
    cmdListening: 'Dinliyor',
    cmdStartLabel: 'Sesli Komut Ver',
    cmdStopLabel: 'Sesli Komut Dinleniyor, Durdur',
    largeTextLabel: 'AA+ Büyük Yazı',
    largeTextOnLabel: 'AA+ Büyük Yazı Açık',
    call112: '112',
    call112Aria: '112 Acil Ara',
    footerKvkk: 'KVKK Aydınlatma',
    footerPrivacy: 'Gizlilik',
    footerCookie: 'Çerez Politikası',
    homeTitle: 'Hasta Bilgilendirme Videoları',
    homeSubtitle: 'İzlemek istediğiniz konuya dokunun',
    searchPlaceholder: 'Konu ara (Örn: Kalp, İnme, Tansiyon, Yanık)...',
    searchAria: 'Konu ara',
    searchClear: 'Aramayı temizle',
    searchResults: 'Arama Sonuçları',
    noSearchResults: 'Aradığınız ifadeyle eşleşen bir rehber bulunamadı.',
    otherGuides: 'Diğer Rehberler',
    disclaimer:
      'Videolar genel bilgilendirme amaçlıdır. Hayati acil durumlarda doğrudan sağlık personeline başvurun veya 112’yi arayın.',
    voiceUnlockHome: 'Sesli Anlatım ve Komutları Başlatmak İçin Dokunun',
    voiceUnlockGuide: 'Videoyu ve sesli anlatımı başlatmak için dokunun',
    voiceListTopicsBtn: 'Konuları Say',
    voiceCommandBtn: 'Komut Ver',
    voiceStopListenBtn: 'Dinlemeyi Durdur',
    voiceMuteBtn: 'Sustur',
    voiceActiveHint: 'Sesli rehber etkin',
    listeningHint: 'Dinleniyor... Konu adını söyleyin (Örn: Kalp krizi)',
    speakingHint: 'Seslendiriliyor...',
    detectedCommandPrefix: 'Algılanan komut:',
    closeToHomeAria: 'Kapat ve Ana Sayfaya Dön',
    playVideo: 'Videoyu Oynat',
    playBtn: 'Oynat',
    pauseBtn: 'Duraklat',
    restartBtn: 'Baştan başlat',
    muteBtn: 'Sesi Kapat',
    unmuteBtn: 'Sesi Aç',
    cprOn: '110/dk Açık',
    cprOff: '110/dk Ritim',
    silentRescueNotice:
      'Bu video dosyasının ses düzeyi çok düşük olduğu için metin otomatik seslendiriliyor.',
    showSteps: 'Yazılı Adımlar',
    hideSteps: 'Adımları Gizle',
    emergency112Short: '112 Acil',
    errorTitle: 'Beklenmeyen Bir Hata Oluştu',
    errorBody:
      'Ekran yüklenirken geçici bir sorun yaşandı. Acil tıbbi yardım için doğrudan sağlık personeline ulaşın veya 112’yi arayın.',
    errorReload: 'Sayfayı Yenile',
    errorHome: 'Ana Sayfaya Dön',
  },
  en: {
    skipToMain: 'Skip to main content',
    skipToVideo: 'Skip to video and voice guide',
    voiceModeBtn: 'Voice',
    voiceModeOn: 'Voice Guide Mode On',
    voiceModeOff: 'Enable Voice Guide Mode',
    cmdBtn: 'Voice Cmd',
    cmdListening: 'Listening',
    cmdStartLabel: 'Start Voice Command',
    cmdStopLabel: 'Voice Command Active, Stop',
    largeTextLabel: 'AA+ Large Text',
    largeTextOnLabel: 'AA+ Large Text On',
    call112: '112',
    call112Aria: 'Call 112 Emergency',
    footerKvkk: 'Data Privacy (KVKK)',
    footerPrivacy: 'Privacy',
    footerCookie: 'Cookie Policy',
    homeTitle: 'Patient Education Videos',
    homeSubtitle: 'Tap the topic you want to watch or listen to',
    searchPlaceholder: 'Search topic (e.g. Heart, Stroke, Burn, Fever)...',
    searchAria: 'Search topic',
    searchClear: 'Clear search',
    searchResults: 'Search Results',
    noSearchResults: 'No matching guide was found.',
    otherGuides: 'Other Guides',
    disclaimer:
      'Videos are for general guidance only. In life-threatening emergencies, alert medical staff immediately or call 112.',
    voiceUnlockHome: 'Tap to Start Voice Guidance & Voice Commands',
    voiceUnlockGuide: 'Tap to start video and voice guidance',
    voiceListTopicsBtn: 'List Topics',
    voiceCommandBtn: 'Speak',
    voiceStopListenBtn: 'Stop Listening',
    voiceMuteBtn: 'Mute',
    voiceActiveHint: 'Voice guide active',
    listeningHint: 'Listening... Say a topic name (e.g. Heart Attack)',
    speakingHint: 'Speaking...',
    detectedCommandPrefix: 'Heard:',
    closeToHomeAria: 'Close and Return Home',
    playVideo: 'Play Video',
    playBtn: 'Play',
    pauseBtn: 'Pause',
    restartBtn: 'Restart',
    muteBtn: 'Mute Audio',
    unmuteBtn: 'Unmute Audio',
    cprOn: '110/min On',
    cprOff: '110/min Beat',
    silentRescueNotice:
      'This video audio track is very quiet; the written script is being read aloud.',
    showSteps: 'Written Steps',
    hideSteps: 'Hide Steps',
    emergency112Short: '112 Emergency',
    errorTitle: 'An Unexpected Error Occurred',
    errorBody:
      'A temporary display error happened. For urgent medical help, notify emergency staff or call 112 immediately.',
    errorReload: 'Reload Page',
    errorHome: 'Go to Home',
  },
  ar: {
    skipToMain: 'انتقل إلى المحتوى الرئيسي',
    skipToVideo: 'انتقل إلى الفيديو والدليل الصوتي',
    voiceModeBtn: 'صوتي',
    voiceModeOn: 'الوضع الصوتي مفعّل',
    voiceModeOff: 'تفعيل الوضع الصوتي',
    cmdBtn: 'أمر',
    cmdListening: 'يستمع',
    cmdStartLabel: 'إعطاء أمر صوتي',
    cmdStopLabel: 'إيقاف الاستماع للأوامر',
    largeTextLabel: 'AA+ تكبير الخط',
    largeTextOnLabel: 'AA+ الخط الكبير مفعّل',
    call112: '112',
    call112Aria: 'اتصل بالطوارئ 112',
    footerKvkk: 'حماية البيانات',
    footerPrivacy: 'الخصوصية',
    footerCookie: 'سياسة الارتباط',
    homeTitle: 'فيديوهات تثقيف المرضى',
    homeSubtitle: 'اضغط على الموضوع الذي تريد مشاهدته أو سماعه',
    searchPlaceholder: 'ابحث عن موضوع (مثال: قلب، جلطة، حروق)...',
    searchAria: 'بحث عن موضوع',
    searchClear: 'مسح البحث',
    searchResults: 'نتائج البحث',
    noSearchResults: 'لم يتم العثور على دليل مطابق.',
    otherGuides: 'أدلة أخرى',
    disclaimer:
      'الفيديوهات للتوعية العامة فقط. في الحالات الطارئة راجع الكادر الطبي فوراً أو اتصل بالرقم 112.',
    voiceUnlockHome: 'اضغط لبدء التوجيه الصوتي والأوامر',
    voiceUnlockGuide: 'اضغط لتشغيل الفيديو والشرح الصوتي',
    voiceListTopicsBtn: 'اسرد المواضيع',
    voiceCommandBtn: 'تحدث',
    voiceStopListenBtn: 'إيقاف الاستماع',
    voiceMuteBtn: 'كتم',
    voiceActiveHint: 'الدليل الصوتي مفعّل',
    listeningHint: 'جاري الاستماع... قل اسم الموضوع',
    speakingHint: 'جاري القراءة الصوتية...',
    detectedCommandPrefix: 'الأمر المسموع:',
    closeToHomeAria: 'إغلاق والعودة للرئيسية',
    playVideo: 'تشغيل الفيديو',
    playBtn: 'تشغيل',
    pauseBtn: 'إيقاف مؤقت',
    restartBtn: 'إعادة',
    muteBtn: 'كتم الصوت',
    unmuteBtn: 'تشغيل الصوت',
    cprOn: 'إيقاع 110 مفعّل',
    cprOff: 'إيقاع 110/د',
    silentRescueNotice: 'صوت هذا الفيديو منخفض جداً؛ يتم الآن قراءة الشرح صوتياً تلقائياً.',
    showSteps: 'الخطوات المكتوبة',
    hideSteps: 'إخفاء الخطوات',
    emergency112Short: 'طوارئ 112',
    errorTitle: 'حدث خطأ غير متوقع',
    errorBody:
      'حدث خلل مؤقت في عرض الصفحة. للحالات الطارئة تواصل مع الطاقم الطبي أو اتصل بـ 112 فوراً.',
    errorReload: 'إعادة تحميل الصفحة',
    errorHome: 'العودة للرئيسية',
  },
};

export const DEFAULT_CATEGORY_TRANSLATIONS: Record<string, { en: string; ar: string }> = {
  'acil-surec': { en: 'Emergency Process', ar: 'إجراءات قسم الطوارئ' },
  'acil-durumlar': { en: 'Emergencies & First Aid', ar: 'حالات الطوارئ والإسعافات الأولية' },
  'sik-sikayetler': { en: 'Common Symptoms', ar: 'الأعراض الشائعة' },
  'gunluk-saglik': { en: 'Hydration, Digestion & Pain', ar: 'السوائل والهضم والألم' },
};

interface GuideTranslationEntry {
  en: { shortLabel: string; title: string; summary: string };
  ar: { shortLabel: string; title: string; summary: string };
}

export const DEFAULT_GUIDE_TRANSLATIONS: Record<string, GuideTranslationEntry> = {
  'triyaj-renkli-alanlar': {
    en: {
      shortLabel: 'Triage & Zones',
      title: 'Emergency Triage and Color Zones',
      summary: 'Learn how Red, Yellow, and Green triage areas determine priority in the emergency room.',
    },
    ar: {
      shortLabel: 'الفرز والمناطق',
      title: 'فرز الطوارئ والمناطق الملونة',
      summary: 'تعرّف على كيفية تحديد الأولوية الطبية عبر المناطق الحمراء والصفراء والخضراء.',
    },
  },
  'heimlich-manevrasi': {
    en: {
      shortLabel: 'Heimlich Maneuver',
      title: 'Heimlich Maneuver (Choking First Aid)',
      summary: 'Four immediate steps to clear a blocked airway in a choking adult.',
    },
    ar: {
      shortLabel: 'مناورة هيمليك',
      title: 'مناورة هيمليك لإسعاف الاختناق',
      summary: 'أربع خطوات فورية لفتح مجرى الهواء عند انسداده.',
    },
  },
  'acil-servis-kurallari': {
    en: {
      shortLabel: 'ER Rules',
      title: 'Emergency Room Rules & Companion Guide',
      summary: 'Companion limits, registration steps, and infection control rules inside the ER.',
    },
    ar: {
      shortLabel: 'قواعد الطوارئ',
      title: 'قواعد قسم الطوارئ والمرافقين',
      summary: 'تعليمات التسجيل وعدد المرافقين والسلامة داخل قسم الطوارئ.',
    },
  },
  'alerji-guvenligi': {
    en: {
      shortLabel: 'Allergy Safety',
      title: 'Drug Allergy Safety & Red Wristband',
      summary: 'Why you must report drug or food allergies before any injection or medication.',
    },
    ar: {
      shortLabel: 'سلامة الحساسية',
      title: 'الوقاية من الحساسية والسوار الأحمر',
      summary: 'أهمية الإبلاغ الفوري عن حساسية الأدوية قبل تلقي أي علاج.',
    },
  },
  'dusmeleri-onleme': {
    en: {
      shortLabel: 'Fall Prevention',
      title: 'Preventing Falls in the Emergency Room',
      summary: 'How to use stretcher rails, call bells, and non-slip support safely.',
    },
    ar: {
      shortLabel: 'منع السقوط',
      title: 'الوقاية من السقوط في الطوارئ',
      summary: 'إرشادات السلامة عند النهوض واستخدام حواجز السرير.',
    },
  },
  'aydinlatilmis-onam': {
    en: {
      shortLabel: 'Informed Consent',
      title: 'What Is Informed Consent?',
      summary: 'Your right to understand procedures, risks, and alternatives before signing consent.',
    },
    ar: {
      shortLabel: 'الموافقة المستنيرة',
      title: 'ما هي الموافقة الطبية المستنيرة؟',
      summary: 'حقك في معرفة تفاصيل الإجراء الطبي ومخاطره قبل التوقيع.',
    },
  },
  'kalp-krizi': {
    en: {
      shortLabel: 'Heart Attack',
      title: 'Heart Attack Warning Signs & Urgent Action',
      summary: 'Recognize chest pressure, arm/jaw pain, cold sweat, and go straight to Red Zone or call 112.',
    },
    ar: {
      shortLabel: 'نوبة قلبية',
      title: 'أعراض النوبة القلبية والتصرف السريع',
      summary: 'التعرف على ألم الصدر وضيق التنفس وطلب الإسعاف 112 فوراً.',
    },
  },
  'inme-belirtileri': {
    en: {
      shortLabel: 'Stroke Signs',
      title: 'Stroke Recognition (FAST Test)',
      summary: 'Check for face drooping, arm weakness, and slurred speech; every minute matters.',
    },
    ar: {
      shortLabel: 'أعراض الجلطة',
      title: 'علامات السكتة الدماغية السريعة',
      summary: 'فحص ميلان الوجه وضعف الذراع وثقل اللسان والاتصال الفوري بالطوارئ.',
    },
  },
  'bayilma-ve-koma': {
    en: {
      shortLabel: 'Fainting & Coma',
      title: 'First Aid for Fainting and Unconsciousness',
      summary: 'Safe positioning, airway check, and what never to give an unconscious person.',
    },
    ar: {
      shortLabel: 'الإغماء والغيبوبة',
      title: 'الإسعافات الأولية للإغماء وفقدان الوعي',
      summary: 'وضعية الإفاقة الآمنة والتحقق من التنفس دون إعطاء أي سوائل.',
    },
  },
  'yanik-ilk-yardim': {
    en: {
      shortLabel: 'Burn First Aid',
      title: 'Thermal & Chemical Burn First Aid',
      summary: 'Cool with running water for 15–20 minutes and never apply toothpaste or yogurt.',
    },
    ar: {
      shortLabel: 'إسعاف الحروق',
      title: 'الإسعافات الأولية للحروق',
      summary: 'التبريد بالماء الجاري 15-20 دقيقة وتجنب وضع أي مواد منزلية.',
    },
  },
  'kirik-ve-cikik': {
    en: {
      shortLabel: 'Fracture & Sprain',
      title: 'Fracture and Dislocation First Aid',
      summary: 'Immobilize the injured limb cleanly and avoid trying to set bones yourself.',
    },
    ar: {
      shortLabel: 'الكسور والخلع',
      title: 'إسعاف الكسور والالتواءات',
      summary: 'تثبيت الطرف المصاب وعدم محاولة إرجاع العظم يدوياً.',
    },
  },
  'yuksek-ates-yonetimi': {
    en: {
      shortLabel: 'High Fever',
      title: 'Managing High Fever Safely',
      summary: 'Lukewarm compress, hydration, and red-flag symptoms requiring urgent care.',
    },
    ar: {
      shortLabel: 'الحمى العالية',
      title: 'التعامل الآمن مع ارتفاع الحرارة',
      summary: 'الكمادات الفاترة وشرب السوائل وعلامات الخطر التي تستوجب الطوارئ.',
    },
  },
  'soguk-alginligi-grip': {
    en: {
      shortLabel: 'Cold & Flu',
      title: 'Common Cold, Flu & Warning Signs',
      summary: 'Rest, fluids, mask hygiene, and when respiratory symptoms need emergency review.',
    },
    ar: {
      shortLabel: 'الزكام والإنفلونزا',
      title: 'نزلات البرد والإنفلونزا',
      summary: 'الراحة وشرب السوائل وعلامات ضيق التنفس التي تتطلب المراجعة.',
    },
  },
  'yuksek-dusuk-tansiyon': {
    en: {
      shortLabel: 'Blood Pressure',
      title: 'High & Low Blood Pressure Guidance',
      summary: 'Proper rest positioning and warning signs of hypertensive crisis or hypotension.',
    },
    ar: {
      shortLabel: 'ضغط الدم',
      title: 'ارتفاع وهبوط ضغط الدم',
      summary: 'الوضعية المناسبة وأعراض الخطر عند تغير ضغط الدم الحاد.',
    },
  },
  'bas-agrisi-vertigo': {
    en: {
      shortLabel: 'Headache & Vertigo',
      title: 'Headache and Dizziness (Vertigo)',
      summary: 'Moving slowly to prevent falls and spotting sudden severe thunderclap headache signs.',
    },
    ar: {
      shortLabel: 'الصداع والدوار',
      title: 'الصداع الشديد والدوار',
      summary: 'الحركة ببطء لمنع السقوط والتمييز بين الدوار العادي والأعراض الطارئة.',
    },
  },
  'panik-atak': {
    en: {
      shortLabel: 'Panic Attack',
      title: 'Calm Breathing for Panic Attacks',
      summary: '4-second inhale, 6-second slow exhale guidance when feeling acute anxiety.',
    },
    ar: {
      shortLabel: 'نوبة الهلع',
      title: 'تهدئة التنفس في نوبات الهلع',
      summary: 'تمارين التنفس العميق والبطيء لتخفيف التسارع والقلق.',
    },
  },
  'bulanti-ve-kusma': {
    en: {
      shortLabel: 'Nausea & Vomiting',
      title: 'Nausea and Vomiting Care',
      summary: 'Small sips of water after rest and red flags like inability to keep fluids down.',
    },
    ar: {
      shortLabel: 'الغثيان والقيء',
      title: 'العناية عند الغثيان والقيء',
      summary: 'الترطيب التدريجي بجرعات صغيرة وعلامات الجفاف الشديد.',
    },
  },
  'mide-mikrobu': {
    en: {
      shortLabel: 'Stomach Bug',
      title: 'Gastroenteritis (Stomach Infection)',
      summary: 'Fluid replacement, hand hygiene, and recognizing severe abdominal pain or bloody stool.',
    },
    ar: {
      shortLabel: 'نزلة معوية',
      title: 'التهاب المعدة والأمعاء',
      summary: 'تعويض السوائل ونظافة اليدين وعلامات الخطورة المعوية.',
    },
  },
  'sivi-kaybi': {
    en: {
      shortLabel: 'Dehydration',
      title: 'Dehydration Signs & Oral Hydration',
      summary: 'Recognizing dry mouth, dizziness, dark urine, and safe rehydration.',
    },
    ar: {
      shortLabel: 'فقدان السوائل',
      title: 'علامات الجفاف وتعويض السوائل',
      summary: 'ملاحظة جفاف الفم والدوخة وأهمية تعويض الأملاح والسوائل.',
    },
  },
  'kabizlik-yonetimi': {
    en: {
      shortLabel: 'Constipation',
      title: 'Constipation Relief & Care',
      summary: 'Fiber intake, fluids, gentle movement, and when abdominal distension needs evaluation.',
    },
    ar: {
      shortLabel: 'الإمساك',
      title: 'الوقاية من الإمساك وعلاجه',
      summary: 'شرب الماء والألياف والحركة الآمنة ومتى تجب استشارة الطبيب.',
    },
  },
  'adet-sancisi': {
    en: {
      shortLabel: 'Menstrual Pain',
      title: 'Menstrual Cramps & Relief',
      summary: 'Warm compress, hydration, rest, and severe bleeding or fainting red flags.',
    },
    ar: {
      shortLabel: 'آلام الدورة',
      title: 'تخفيف آلام الدورة الشهرية',
      summary: 'الكمادات الدافئة والراحة وعلامات النزف الشديد التي تتطلب المراجعة.',
    },
  },
};

export function getLocalizedCategoryTitle(
  cat: { key: string; title: string },
  lang: AppLang
): string {
  if (lang === 'tr') return cat.title;
  return DEFAULT_CATEGORY_TRANSLATIONS[cat.key]?.[lang] || cat.title;
}

export function getLocalizedGuide<
  T extends { slug: string; shortLabel?: string; title: string; summary: string },
>(guide: T, lang: AppLang): T {
  if (lang === 'tr') return guide;
  const entry = DEFAULT_GUIDE_TRANSLATIONS[guide.slug]?.[lang];
  if (!entry) return guide;
  return {
    ...guide,
    shortLabel: entry.shortLabel,
    title: entry.title,
    summary: entry.summary,
  };
}
