import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { sanitizeSafeUrl, sanitizeText } from '@/lib/utils';
import {
  detectAssistiveTouchActivation,
  detectSystemAccessibilityPreference,
} from '@/lib/blindAccessibility';
import type { AppLang } from '@/lib/i18n';

/** Category key (slug). Categories are managed from the admin panel. */
export type GuideCategory = string;

export interface GuideCategoryDef {
  key: string;
  title: string;
}

export const DEFAULT_CATEGORIES: GuideCategoryDef[] = [
  { key: 'acil-surec', title: 'Acil Servis Süreci' },
  { key: 'acil-durumlar', title: 'Acil Durumlar ve İlk Yardım' },
  { key: 'sik-sikayetler', title: 'Sık Görülen Şikayetler' },
  { key: 'gunluk-saglik', title: 'Sindirim, Sıvı ve Ağrı' },
];

export function slugifyCategory(title: string): string {
  return (
    title
      .toLocaleLowerCase('tr-TR')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `kategori-${Date.now().toString(36)}`
  );
}

export type TriageTone = 'overview' | 'red' | 'amber' | 'green' | 'teal';

export interface VideoCaptionSlide {
  timeLabel: string;
  heading: string;
  subtitle: string;
  imageUrl?: string;
}

export interface GuideItem {
  id: string;
  slug: string;
  shortLabel?: string;
  qrCodeLabel: string;
  category: GuideCategory;
  triageTone: TriageTone;
  isMainEntrance?: boolean;
  hasCprMetronome?: boolean;
  hasBreathingPacer?: boolean;
  title: string;
  locationLabel: string;
  durationLabel: string;
  imageUrl: string;
  imageAlt: string;
  videoUrl?: string;
  audioUrl?: string;
  summary: string;
  blindDirection?: string;
  audioScript: string;
  steps: string[];
  importantWarning?: string;
  neverDoList?: string[];
  videoSlides: VideoCaptionSlide[];
}

export interface UrgentAlert {
  id: string;
  title: string;
  message: string;
  severity: 'critical' | 'warning' | 'info';
  targetSlug: 'all' | string;
  active: boolean;
  updatedAt: string;
}

const STORAGE_KEY = 'acilora_mobile_guides_v5';
const CHANNEL_NAME = 'acilora_mobile_sync_v5';

export const DEFAULT_GUIDES: GuideItem[] = [
  /* 1. ACİL SERVİS SÜRECİ VE HASTA GÜVENLİĞİ (4 VİDEO) */
  {
    id: 'v-1',
    slug: 'triyaj-renkli-alanlar',
    shortLabel: 'Triyaj Alanları',
    qrCodeLabel: 'QR-ACIL-001',
    category: 'acil-surec',
    triageTone: 'overview',
    isMainEntrance: true,
    title: 'Acil Serviste Triyaj ve Renkli Alanlar',
    locationLabel: 'Acil Servis Giriş ve Triyaj',
    durationLabel: '01:02',
    imageUrl: '/images/posters/triyaj-renkli-alanlar.webp?v=2',
    imageAlt: 'Acil serviste triyaj ve kırmızı, sarı, yeşil alanları anlatan sağlık personeli',
    videoUrl: '/videos/triyaj-renkli-alanlar.mp4?v=2',
    summary:
      'Acil servislerde hastaların geliş sırasına göre değil tıbbi aciliyet derecesine göre Kırmızı, Sarı ve Yeşil alanlara yönlendirilme sürecini açıklar.',
    blindDirection:
      'Giriş kapısından sarı kabartmalı kılavuz izi takip ederek saat 12 yönünde 10 adım ilerlediğinizde Triyaj Değerlendirme Bankosuna ulaşırsınız.',
    audioScript:
      'Triyaj, acil servise başvuran hastaların sağlık durumlarının aciliyet derecesine göre değerlendirilmesi ve uygun müdahale alanına yönlendirilmesidir. Kırmızı Alan; kalp durması, solunum durması, ciddi göğüs ağrısı ve ağır kanama gibi hayati tehlikesi bulunan hastalara hemen müdahale edilen alandır. Sarı Alan; şiddetli karın ağrısı, kırık şüphesi ve orta dereceli travmalar gibi ciddi sağlık sorunu bulunan hastaların değerlendirildiği alandır. Yeşil Alan ise hafif baş ağrısı, soğuk algınlığı ve hafif ağrılar gibi genel durumu stabil hastalar içindir.',
    steps: [
      'Acil servise başvurduğunuzda önce triyaj biriminde aciliyet derecenizin değerlendirilmesini bekleyin.',
      'Kırmızı Alan: Kalp/solunum durması, ciddi göğüs ağrısı ve ağır kanamalarda anında müdahale edilir.',
      'Sarı Alan: Şiddetli karın ağrısı, kırık şüphesi ve orta dereceli travmalar değerlendirilir.',
      'Yeşil Alan: Soğuk algınlığı ve hafif ağrılar gibi durumu stabil başvurular muayene edilir.',
      'Muayene önceliğinin geliş saatine göre değil, tıbbi aciliyet derecesine göre belirlendiğini unutmayın.',
    ],
    importantWarning:
      'Kalp durması, solunum durması, ciddi göğüs ağrısı veya ağır kanamada sıra beklemeden Kırmızı Alana başvurunuz.',
    videoSlides: [],
  },
  {
    id: 'v-18',
    slug: 'heimlich-manevrasi',
    shortLabel: 'Heimlich Manevrası',
    qrCodeLabel: 'QR-ACIL-018',
    category: 'acil-surec',
    triageTone: 'red',
    title: 'Heimlich Manevrası: Hayat Kurtaran 4 Adım',
    locationLabel: 'Acil İlk Yardım • Hava Yolu Açma',
    durationLabel: '01:05',
    imageUrl: '/images/posters/heimlich-manevrasi.webp?v=2',
    imageAlt: 'Boğulma anında uygulanan Heimlich manevrasını anlatan sağlık uzmanı',
    videoUrl: '/videos/heimlich-manevrasi.mp4?v=2',
    summary:
      'Nefes borusuna yabancı cisim kaçması sonucu gelişen tam tıkanmada hayat kurtaran 4 temel Heimlich manevrası adımını anlatır.',
    audioScript:
      'Heimlich manevrası, nefes borusuna kaçan cismin karına yapılan basınçla dışarı atılmasını sağlayan hayat kurtarıcı uygulamadır. Kişinin arkasına geçip dengeli durun; bir elinizi yumruk yapıp başparmak tarafını göbek deliğinin biraz yukarısına, göğüs kafesinin altına yerleştirin ve diğer elinizle kavrayın. Hızlı ve güçlü şekilde içe ve yukarı doğru J hareketiyle bastırın ve cisim çıkana kadar tekrarlayın. Kişi konuşamıyor, nefes alamıyor ve yüzü morarıyorsa hemen uygulayın ve birinden 112’yi aramasını isteyin.',
    steps: [
      'Kişinin arkasına geçin, ayaklarınızı omuz genişliğinde açarak dengeli durun.',
      'Bir elinizi yumruk yapıp göbek deliğinin biraz üstüne, göğüs kafesinin altına yerleştirin ve diğer elinizle kavrayın.',
      'Kişiyi kendinize doğru kaldırıyormuş gibi hızlı ve güçlü şekilde içe ve yukarı doğru (J hareketiyle) bastırın.',
      'Cisim çıkana veya kişi yeniden nefes almaya başlayana kadar hareketi tekrarlayın.',
      'Kişi öksürebiliyor ve konuşabiliyorsa (kısmi tıkanma) müdahale etmeyip öksürmeye teşvik edin.',
    ],
    importantWarning:
      'Kişi konuşamıyor, nefes alamıyor ve morarıyorsa tam tıkanma vardır; derhal Heimlich manevrasını uygulayın ve 112’yi aratın.',
    videoSlides: [],
  },
  {
    id: 'v-19',
    slug: 'acil-servis-kurallari',
    shortLabel: 'Acil Servis Kuralları',
    qrCodeLabel: 'QR-ACIL-019',
    category: 'acil-surec',
    triageTone: 'teal',
    title: 'Acil Servis Kuralları: Hasta ve Refakatçi Rehberi',
    locationLabel: 'Acil Servis Genel Bilgilendirme',
    durationLabel: '00:57',
    imageUrl: '/images/posters/acil-servis-kurallari.webp?v=2',
    imageAlt: 'Acil servis hasta ve refakatçi kurallarını anlatan sağlık personeli',
    videoUrl: '/videos/acil-servis-kurallari.mp4?v=2',
    summary:
      'Hasta güvenliği ve hızlı tıbbi müdahale için acil serviste hasta ve refakatçilerin uyması gereken temel kuralları açıklar.',
    audioScript:
      'Ameliyat, anestezi veya tahlil gerekebileceğinden doktor veya hemşire onayı olmadan hiçbir şey yiyip içmeyin. Şikayetlerinizi, kronik hastalıklarınızı, düzenli ilaçlarınızı ve alerjilerinizi eksiksiz anlatın. Hastanın yanında en fazla bir refakatçi bulunsun ve personel yönlendirmedikçe müdahale odalarına girmeyin. Sessizlik, el hijyeni ve maske kurallarına uyarak sağlık ekibinin çalışmasını destekleyin.',
    steps: [
      'Tahlil veya müdahale ihtimaline karşı doktor/hemşire onayı olmadan hiçbir şey yiyip içmeyin.',
      'Kronik hastalıklarınızı, düzenli kullandığınız ilaçları ve alerjilerinizi eksiksiz bildirin.',
      'Hastanın yanında en fazla 1 refakatçi bulundurun; izinsiz müdahale alanlarına girmeyin.',
      'Sessizlik, sınırlı telefon kullanımı, el hijyeni ve maske kurallarına uyun.',
      'İstenen tetkik ve müşahede adımlarına uyun; tedavi reddinde ilgili yasal formu doldurun.',
    ],
    importantWarning:
      'Doktor veya hemşire onayı olmadan kesinlikle su veya yiyecek tüketmeyin.',
    videoSlides: [],
  },
  {
    id: 'v-2',
    slug: 'alerji-guvenligi',
    shortLabel: 'Alerji Güvenliği',
    qrCodeLabel: 'QR-ACIL-002',
    category: 'acil-surec',
    triageTone: 'amber',
    title: 'Alerji Güvenliği ve Taburculuk Süreci',
    locationLabel: 'Müşahede ve Taburculuk',
    durationLabel: '01:07',
    imageUrl: '/images/posters/alerji-guvenligi.webp?v=2',
    imageAlt: 'Acil serviste ilaç ve gıda alerjisi güvenliğini anlatan sağlık personeli',
    videoUrl: '/videos/alerji-guvenligi.mp4?v=2',
    summary:
      'İlaç ve serum uygulaması öncesi alerji bildirimi, müşahede takibi ve taburculuk sonrası alerji kartı çıkartılması adımlarını anlatır.',
    audioScript:
      'Acil serviste takip boyunca sedyede kalınmalı, ilaç veya serum uygulanmadan önce bilinen tüm ilaç, gıda ve madde alerjileri sağlık ekibine bildirilmelidir. Tedavi sırasında ani kızarıklık, kaşıntı, yüzde veya dudaklarda şişme gelişirse derhal hemşireye haber verilmelidir. Taburculuk sonrasında reaksiyona yol açan ilaç not edilmeli, asla tekrar kullanılmamalı ve ilk 3 gün içinde aile hekimine başvurularak alerji kartı çıkarılmalıdır.',
    steps: [
      'İlaç veya serum uygulanmadan önce tüm ilaç, gıda ve madde alerjilerinizi sağlık ekibine bildirin.',
      'Tedavi esnasında kızarıklık, kaşıntı veya yüz/dudak şişmesi hissederseniz hemen hemşire ziline basın.',
      'Reaksiyon yapan ilacın adını kaydedin; asla tekrar kullanmayın ve danışmadan muadil almayın.',
      'Diş hekimi dahil başvurduğunuz tüm hekimlere alerji durumunuzu belirtin.',
      'Taburculuk sonrası ilk 3 gün içinde aile hekiminize başvurarak alerji kartı çıkarın.',
    ],
    importantWarning:
      'Nefes darlığı, dudak, dil veya boğazda şişme, yayılan kurdeşen veya bayılma hissi gelişirse derhal 112’yi arayın.',
    videoSlides: [],
  },
  {
    id: 'v-3',
    slug: 'dusmeleri-onleme',
    shortLabel: 'Düşmeleri Önleme',
    qrCodeLabel: 'QR-ACIL-003',
    category: 'acil-surec',
    triageTone: 'amber',
    title: 'Hastanede Düşmeleri Önleme Rehberi',
    locationLabel: 'Müşahede ve Yataklı Alanlar',
    durationLabel: '00:49',
    imageUrl: '/images/posters/dusmeleri-onleme.webp?v=2',
    imageAlt: 'Hastanede düşme riskini önleme kurallarını anlatan hemşire',
    videoUrl: '/videos/dusmeleri-onleme.mp4?v=2',
    summary:
      'Tedavi ve gözlem sırasında düşme riskini önlemek için yataktan güvenli kalkış, çağrı zili kullanımı ve refakat kurallarını açıklar.',
    audioScript:
      'Yataktan kalkmadan önce mutlaka hemşireden yardım isteyin; ayağa kalkarken önce yatak kenarında oturun, biraz bekleyin ve yavaşça kalkın. Kaymayan terlik veya ayakkabı kullanın, yürürken serum askısı ve tıbbi cihazlara dikkat edin. Çağrı zilini daima uzanabileceğiniz yerde bulundurun; baş dönmesi veya halsizlik hissederseniz tek başınıza hareket etmeyin.',
    steps: [
      'Yataktan kalkmadan önce hemşireden yardım isteyin; önce yatak kenarında oturup bekleyerek yavaşça kalkın.',
      'Kaymayan, ayağınıza uygun terlik veya ayakkabı kullanın; serum askısı ve kablolara dikkat edin.',
      'Yatak korkuluklarını indirmeyin ve çağrı zilini her zaman ulaşabileceğiniz yerde tutun.',
      'Baş dönmesi, görme bulanıklığı veya halsizlik hissederseniz tek başınıza yürümeyin.',
    ],
    importantWarning:
      'Baş dönmesi, baygınlık hissi veya ani halsizlik yaşarsanız tek başınıza kalkmayın, hemen çağrı ziline basın.',
    videoSlides: [],
  },
  {
    id: 'v-4',
    slug: 'aydinlatilmis-onam',
    shortLabel: 'Aydınlatılmış Onam',
    qrCodeLabel: 'QR-ACIL-004',
    category: 'acil-surec',
    triageTone: 'teal',
    title: 'Aydınlatılmış Onam ve Hasta Hakları',
    locationLabel: 'Hasta Bilgilendirme ve Kayıt',
    durationLabel: '00:51',
    imageUrl: '/images/posters/aydinlatilmis-onam.webp?v=2',
    imageAlt: 'Aydınlatılmış onam ve tedavi karar hakkını anlatan hekim',
    videoUrl: '/videos/aydinlatilmis-onam.mp4?v=2',
    summary:
      'Tıbbi işlem öncesinde hastaların bilgilendirilme, soru sorma, onam verme ve tedaviyi reddetme haklarını açıklar.',
    audioScript:
      'Herhangi bir tıbbi işlem veya tedavi uygulanmadan önce yapılacak işlemin neden gerekli olduğunu, nasıl uygulanacağını, olası yararlarını ve risklerini öğrenme hakkınız vardır. Anlamadığınız her konuyu çekinmeden sorabilir, bilgilendirme sonrasında tedaviyi özgür iradenizle kabul edebilir veya olası sonuçlarını öğrenerek reddedebilirsiniz.',
    steps: [
      'Tıbbi işlem öncesinde tedavinin neden gerekli olduğunu ve nasıl uygulanacağını hekiminizden öğrenin.',
      'İşlemin olası yararları ve riskleri hakkında açıklama isteyin.',
      'Anlamadığınız her noktayı çekinmeden sağlık personeline sorun.',
      'Tedaviyi reddetmeyi düşünüyorsanız doğabilecek tıbbi sonuçları dikkatle dinleyip özgür iradenizle karar verin.',
    ],
    importantWarning:
      'Tedaviyi reddetmeniz halinde oluşabilecek sağlık risklerini hekiminizden tam öğrenmeden karar vermeyin.',
    videoSlides: [],
  },

  /* 2. ACİL DURUMLAR VE İLK YARDIM (5 VİDEO) */
  {
    id: 'v-5',
    slug: 'kalp-krizi',
    shortLabel: 'Kalp Krizi',
    qrCodeLabel: 'QR-ACIL-005',
    category: 'acil-durumlar',
    triageTone: 'red',
    hasCprMetronome: true,
    title: 'Kalp Krizi Belirtileri ve Acil Müdahale',
    locationLabel: 'Kırmızı Alan • Kritik Acil',
    durationLabel: '00:54',
    imageUrl: '/images/posters/kalp-krizi.webp?v=2',
    imageAlt: 'Kalp krizi belirtilerini ve 112 çağrısını anlatan acil servis hekimi',
    videoUrl: '/videos/kalp-krizi.mp4?v=2',
    summary:
      'Göğüste baskı, sol kola/çeneye yayılan ağrı, soğuk terleme ve nefes darlığında saniyeler içinde yapılması gerekenleri anlatır.',
    audioScript:
      'Kalp krizi, kalbi besleyen damarlardan birinin tıkanmasıyla ortaya çıkar. Göğüste baskı, sıkışma, ağrı veya yanma sol kola, omuza, sırta ya da çeneye yayılabilir; nefes darlığı, soğuk terleme ve bulantı eşlik edebilir. Bu belirtiler başladığında geçmesini beklemeden hemen 112 aranmalı ve kendi aracınızla gitmeye çalışmadan dinlenerek ambulans beklenmelidir.',
    steps: [
      'Göğüste baskı, sıkışma ve sol kol, omuz, sırt veya çeneye yayılan ağrıyı ciddiye alın.',
      'Nefes darlığı, soğuk terleme, bulantı ve ani halsizlik belirtilerini kontrol edin.',
      'Belirtilerin geçmesini beklemeden derhal 112 Acil Çağrı Merkezi’ni arayın.',
      'Kendi aracınızla hastaneye gitmeye çalışmayın; efor sarf etmeden dinlenerek ambulansı bekleyin.',
    ],
    importantWarning:
      'Kalp krizi şüphesinde asla kendi aracınızla yola çıkmayın; hemen 112’yi arayıp dinlenerek ambulansı bekleyin.',
    videoSlides: [],
  },
  {
    id: 'v-6',
    slug: 'inme-belirtileri',
    shortLabel: 'İnme (Felç)',
    qrCodeLabel: 'QR-ACIL-006',
    category: 'acil-durumlar',
    triageTone: 'red',
    title: 'İnme (Felç) Belirtileri ve İlk Yardım',
    locationLabel: 'Kırmızı Alan • Nörolojik Acil',
    durationLabel: '00:45',
    imageUrl: '/images/posters/inme-belirtileri.webp?v=2',
    imageAlt: 'İnme ve felç belirtilerini anlatan sağlık uzmanı',
    videoUrl: '/videos/inme-belirtileri.mp4?v=2',
    summary:
      'Yüzde kayma, kol/bacakta tek taraflı güçsüzlük ve konuşma bozukluğunda zaman kaybetmeden yapılması gerekenleri açıklar.',
    audioScript:
      'İnme, beyne giden kan akışının bozulmasıyla aniden gelişir. Yüzde kayma, tek taraflı kol ya da bacakta güçsüzlük, konuşma bozukluğu, ani görme veya denge kaybı başlıca belirtilerdir. Geçmesini beklemeden hemen 112 aranmalı, belirtilerin başladığı saat not edilmeli ve yutma zorluğu riski nedeniyle hastaya kesinlikle su, yiyecek veya ilaç verilmemelidir.',
    steps: [
      'Yüzde kayma, tek taraflı kol/bacak güçsüzlüğü ve konuşma bozukluğunu hemen kontrol edin.',
      'Belirtilerin kendiliğinden geçmesini beklemeden derhal 112’yi arayın.',
      'Tedavi planlaması için şikayetlerin başladığı tam saati mutlaka not edin.',
      'Yutma güçlüğü riski nedeniyle hastaya ağızdan su, yiyecek veya ilaç kesinlikle vermeyin.',
    ],
    importantWarning:
      'Belirtiler kısa sürede düzelse bile mutlaka acil servise başvurun; hastaya ağızdan su veya ilaç vermeyin.',
    videoSlides: [],
  },
  {
    id: 'v-7',
    slug: 'bayilma-ve-koma',
    shortLabel: 'Bayılma & Koma',
    qrCodeLabel: 'QR-ACIL-007',
    category: 'acil-durumlar',
    triageTone: 'red',
    hasCprMetronome: true,
    title: 'Koma ve Bayılma Durumlarında İlk Yardım',
    locationLabel: 'Acil İlk Yardım Rehberi',
    durationLabel: '01:02',
    imageUrl: '/images/posters/bayilma-ve-koma.webp?v=2',
    imageAlt: 'Bayılma ve bilinç kaybında ilk yardım adımlarını anlatan uzman',
    videoUrl: '/videos/bayilma-ve-koma.mp4?v=2',
    summary:
      'Ani bilinç kaybı ve bayılmada çevre güvenliği, solunum kontrolü, yan güvenli pozisyon ve 112 çağrısı adımlarını anlatır.',
    audioScript:
      'Kişi aniden bayıldığında önce çevre güvenliğini sağlayın, seslenerek ve omuzlarına dokunarak bilincini kontrol edin. Tepki yoksa hemen 112’yi arayın ve solunumu değerlendirin; normal solunum varsa yan güvenli pozisyona alın, solunum yoksa kalp masajına başlayın. Bayılan kişiye kesinlikle su veya ilaç vermeyin, yüzüne su dökmeyin.',
    steps: [
      'Çevre güvenliğini sağlayın; omuzlarına hafifçe dokunup seslenerek bilinç kontrolü yapın.',
      'Yanıt yoksa vakit kaybetmeden 112 Acil Çağrı Merkezi’ni arayın.',
      'Normal solunum varsa ve travma şüphesi yoksa hastayı yan güvenli pozisyona alın.',
      'Normal solunum yoksa 112 yönlendirmesiyle derhal kalp masajına başlayın.',
      'Hastaya ağızdan hiçbir şey vermeyin ve yüzüne su dökmeyin.',
    ],
    importantWarning:
      'Bilinci kapalı kişiye kesinlikle su, kolonya veya ilaç vermeyin; uyandırmak için sarsmayın.',
    videoSlides: [],
  },
  {
    id: 'v-8',
    slug: 'yanik-ilk-yardim',
    shortLabel: 'Yanık İlk Yardım',
    qrCodeLabel: 'QR-ACIL-008',
    category: 'acil-durumlar',
    triageTone: 'amber',
    title: 'Yanıklarda Doğru İlk Yardım',
    locationLabel: 'Travma ve İlk Yardım',
    durationLabel: '00:50',
    imageUrl: '/images/posters/yanik-ilk-yardim.webp?v=2',
    imageAlt: 'Yanıklarda soğutma ve koruma ilk yardımını anlatan sağlık personeli',
    videoUrl: '/videos/yanik-ilk-yardim.mp4?v=2',
    summary:
      'Yanık anında 15–20 dakika akan suyla soğutma, takıları çıkarma ve kaçınılması gereken yanlış uygulamaları özetler.',
    audioScript:
      'Önce kişiyi yanık kaynağından uzaklaştırın ve yüzük, saat gibi takıları şişlik oluşmadan çıkarın. Yanık alanını en az 15 ila 20 dakika oda sıcaklığındaki temiz akan su altında tutun. Yanığa kesinlikle buz koymayın; diş macunu, yoğurt, salça veya yağ sürmeyin, su toplamış kabarcıkları patlatmayın ve temiz nemli bezle örtün.',
    steps: [
      'Kişiyi yanık kaynağından uzaklaştırın; şişlik gelişmeden yüzük ve saat gibi takıları çıkarın.',
      'Yanık bölgesini 15–20 dakika oda sıcaklığında temiz akan su altında soğutun.',
      'Buz koymayın; diş macunu, yoğurt, salça veya krem kesinlikle sürmeyin.',
      'Su dolu kabarcıkları patlatmayın ve yapışmış kıyafetleri çekiştirmeyin.',
      'Bölgeyi temiz, nemli ve yapışmayan steril bir bezle örtüp sağlık kuruluşuna başvurun.',
    ],
    importantWarning:
      'Yüz, el, eklem, elektrik veya kimyasal yanıklarda vakit kaybetmeden 112’yi arayın veya acile başvurun.',
    videoSlides: [],
  },
  {
    id: 'v-9',
    slug: 'kirik-ve-cikik',
    shortLabel: 'Kırık ve Çıkık',
    qrCodeLabel: 'QR-ACIL-009',
    category: 'acil-durumlar',
    triageTone: 'amber',
    title: 'Kırık ve Çıkık Şüphesinde İlk Yardım',
    locationLabel: 'Travma ve Ortopedik Acil',
    durationLabel: '00:56',
    imageUrl: '/images/posters/kirik-ve-cikik.webp?v=2',
    imageAlt: 'Kırık ve çıkıklarda sabitleme ilk yardımını anlatan uzman',
    videoUrl: '/videos/kirik-ve-cikik.mp4?v=2',
    summary:
      'Düşme ve darbe sonrası kırık/çıkık şüphesinde bölgeyi hareket ettirmeden sabitleme ve soğuk uygulama kurallarını açıklar.',
    audioScript:
      'Kırık veya çıkık şüphesi olan bölgeyi kesinlikle hareket ettirmeyin ve kemiği yerine oturtmaya çalışmayın. Yaralı bölgeyi bulunduğu pozisyonda sert bir destekle sabitleyin. Buzu doğrudan cilde değdirmeden bez üzerinden soğuk uygulama yapın; şekil bozukluğu, uyuşma veya boyun-sırt travması varsa hastayı kıpırdatmadan 112’yi arayın.',
    steps: [
      'Şüpheli bölgeyi hareket ettirmeyin ve çıkan ya da eğrilen kemiği düzeltmeye çalışmayın.',
      'Yaralı uzvu bulunduğu pozisyonda karton veya tahta destekle sabitleyin.',
      'Şişliği azaltmak için buzu bez arasına sararak soğuk uygulama yapın.',
      'Açık yara varsa temiz bir bezle nazikçe kapatın.',
    ],
    importantWarning:
      'Şekil bozukluğu, morarma, uyuşma veya boyun/sırt yaralanması varsa hastayı hiç kıpırdatmadan 112’yi arayın.',
    videoSlides: [],
  },

  /* 3. SIK GÖRÜLEN ŞİKAYETLER (6 VİDEO) */
  {
    id: 'v-20',
    slug: 'yuksek-ates-yonetimi',
    shortLabel: 'Yüksek Ateş',
    qrCodeLabel: 'QR-ACIL-020',
    category: 'sik-sikayetler',
    triageTone: 'amber',
    title: 'Yüksek Ateş Yönetimi ve Acil Başvuru',
    locationLabel: 'Acil Servis ve Evde Bakım',
    durationLabel: '00:59',
    imageUrl: '/images/posters/yuksek-ates-yonetimi.webp?v=2',
    imageAlt: 'Yüksek ateşte doğru uygulama ve acil kriterlerini anlatan sağlık personeli',
    videoUrl: '/videos/yuksek-ates-yonetimi.mp4?v=2',
    summary:
      'Yüksek ateşte ılık uygulama, sıvı alımı, kaçınılması gereken yanlışlar ve 39°C üzeri acil başvuru kriterlerini açıklar.',
    audioScript:
      'Ateş vücudun enfeksiyonlara karşı savunma yanıtıdır; üşüseniz bile kalın örtünmeyin, ince pamuklu giyinin ve bol sıvı tüketin. Ateşi düşürmek için soğuk su, buz veya sirkeli su kullanmayın; ılık duş veya ılık bezle pansuman yapın. Ateş 39 derece ve üzerindeyse, 48 saati geçerse veya bilinç bulanıklığı, ense sertliği, nefes darlığı, sürekli kusma ya da döküntü varsa hemen acile başvurun.',
    steps: [
      'Üşüme olsa bile kalın örtünmeyin; ince pamuklu kıyafet giyin ve bol sıvı için.',
      'Soğuk su, buz veya sirkeli su kullanmayın; ılık duş veya ılık suyla pansuman yapın.',
      'Doktorun önerdiği ateş düşürücüyü belirtilen doz ve saat aralıklarında kullanın.',
      'Ateş 39°C üzerine çıkarsa veya 48 saatten uzun sürerse acil servise başvurun.',
    ],
    importantWarning:
      '39°C üzeri ateşe bilinç bulanıklığı, ense sertliği, nefes darlığı, durmayan kusma veya döküntü eşlik ediyorsa hemen 112’yi arayın.',
    videoSlides: [],
  },
  {
    id: 'v-21',
    slug: 'soguk-alginligi-grip',
    shortLabel: 'Grip & Soğuk Algınlığı',
    qrCodeLabel: 'QR-ACIL-021',
    category: 'sik-sikayetler',
    triageTone: 'teal',
    title: 'Soğuk Algınlığı ve Grip Bakım Rehberi',
    locationLabel: 'Taburculuk ve Evde İyileşme',
    durationLabel: '01:07',
    imageUrl: '/images/posters/soguk-alginligi-grip.webp?v=2',
    imageAlt: 'Soğuk algınlığı ve gripte takip ve evde bakım önerilerini anlatan uzman',
    videoUrl: '/videos/soguk-alginligi-grip.mp4?v=2',
    summary:
      'Soğuk algınlığı ve gripte acil servis takibi, evde dinlenme/sıvı desteği ve yeniden acile başvuru gerektiren durumları anlatır.',
    audioScript:
      'Acil servisteki takip süresince sedyenizde dinlenin ve ilaç öncesi alerji bilginizi paylaşın. Taburculuk sonrası ilaçlarınızı düzenli kullanın, bol sıvı tüketin, istirahat edin ve odanızı sık havalandırıp el hijyenine dikkat edin. İlk 3 gün içinde aile hekiminize başvurun; 38,5 derece üzeri düşmeyen ateş, nefes darlığı veya göğüste batma olursa hemen acile gelin.',
    steps: [
      'Acil serviste takip boyunca sedyede dinlenin ve alerji geçmişinizi paylaşın.',
      'Reçete edilen ilaçları doktorunuzun belirttiği saat ve dozda kullanın.',
      'Bol sıvı tüketin, yatak istirahati yapın ve odanızı düzenli havalandırın.',
      'Taburculuk sonrası ilk 3 gün içinde kontrol için aile hekiminize başvurun.',
    ],
    importantWarning:
      'Düşmeyen 38,5°C üzeri ateş, nefes darlığı, göğüste batma veya yutkunmayı engelleyen boğaz ağrısında hemen acile başvurun.',
    videoSlides: [],
  },
  {
    id: 'v-10',
    slug: 'yuksek-dusuk-tansiyon',
    shortLabel: 'Tansiyon Rehberi',
    qrCodeLabel: 'QR-ACIL-010',
    category: 'sik-sikayetler',
    triageTone: 'amber',
    title: 'Yüksek ve Düşük Tansiyon Yönetimi',
    locationLabel: 'Klinik Hasta Eğitimi',
    durationLabel: '01:01',
    imageUrl: '/images/posters/yuksek-dusuk-tansiyon.webp?v=2',
    imageAlt: 'Yüksek ve düşük tansiyonda doğru müdahaleyi anlatan sağlık personeli',
    videoUrl: '/videos/yuksek-dusuk-tansiyon.mp4?v=2',
    summary:
      'Yüksek (140/90+) ve düşük (90/60 altı) tansiyon belirtilerini, evde doğru ilk adımları ve 112 gerektiren acil durumları açıklar.',
    audioScript:
      'İdeal tansiyon 120’ye 80’dir; 140’a 90 üzeri yüksek, 90’a 60 altı ise düşük tansiyondur. Tansiyon yükseldiğinde sessiz bir yerde oturun, yalnızca doktorunuzun verdiği ilacı alın; limonlu su veya sirke içmeyin. Tansiyon düştüğünde sırt üstü uzanıp ayaklarınızı 30 santimetre kaldırın. Göğüs sıkışması veya konuşma bozukluğu varsa hemen 112’yi arayın.',
    steps: [
      'Tansiyon yükseldiğinde sessiz bir yerde oturun, yakalarınızı gevşetin ve doktorunuzun verdiği ilacı alın.',
      'Limonlu su, sarımsak, sirke veya bitkisel karışımlar kesinlikle kullanmayın.',
      'Tansiyon düştüğünde sırt üstü uzanıp ayaklarınızı 30 cm yukarı kaldırın.',
      'Sabah ve akşam dinlenmiş halde ölçüm yapın; ilaçlarınızı hekime danışmadan bırakmayın.',
    ],
    importantWarning:
      'Göğüs sıkışması, sol kola vuran ağrı, konuşma bozukluğu veya yüzde kayma eşlik ediyorsa hemen 112’yi arayın.',
    videoSlides: [],
  },
  {
    id: 'v-11',
    slug: 'bas-agrisi-vertigo',
    shortLabel: 'Baş Ağrısı & Vertigo',
    qrCodeLabel: 'QR-ACIL-011',
    category: 'sik-sikayetler',
    triageTone: 'teal',
    title: 'Baş Ağrısı, Migren ve Vertigo Farkları',
    locationLabel: 'Poliklinik ve Acil Bilgilendirme',
    durationLabel: '00:55',
    imageUrl: '/images/posters/bas-agrisi-vertigo.webp?v=2',
    imageAlt: 'Gerilim tipi baş ağrısı, migren ve vertigo farklarını anlatan uzman',
    videoUrl: '/videos/bas-agrisi-vertigo.mp4?v=2',
    summary:
      'Sık karıştırılan gerilim tipi baş ağrısı, migren ve baş dönmesi (vertigo) belirtilerini ayırt etme ve doğru dinlenme adımlarını anlatır.',
    audioScript:
      'Gerilim tipi baş ağrısı başı bant gibi sıkar; dinlenmek genellikle yeterlidir. Migren tek taraflı zonklayıcıdır, ışık ve ses hassasiyeti yapar; karanlık ve sessiz odada istirahat edilmelidir. Vertigo ise iç kulak kaynaklı baş dönmesidir; ani hareket etmeden sırt üstü uzanıp gözlerinizi kapatın. Konuşma bozukluğu veya güçsüzlük varsa hemen acile başvurun.',
    steps: [
      'Bant tarzı gerilim baş ağrısında sakin ortamda dinlenin.',
      'Işık ve ses hassasiyetli migren atağında karanlık, sessiz odada dinlenip reçeteli ilacınızı alın.',
      'Etrafın döndüğü vertigo atağında ani baş hareketlerinden kaçınıp uzanın.',
      'Her baş ağrısını doğrudan tansiyona bağlamadan eşlik eden bulguları izleyin.',
    ],
    importantWarning:
      'Baş ağrısı veya baş dönmesine konuşma bozukluğu, yüzde kayma, çift görme ya da bayılma eşlik ediyorsa acile başvurun.',
    videoSlides: [],
  },
  {
    id: 'v-12',
    slug: 'panik-atak',
    shortLabel: 'Panik Atak',
    qrCodeLabel: 'QR-ACIL-012',
    category: 'sik-sikayetler',
    triageTone: 'green',
    hasBreathingPacer: true,
    title: 'Panik Atağı Yönetmek: 3 Temel Adım',
    locationLabel: 'Sakinleşme ve Nefes Rehberi',
    durationLabel: '00:59',
    imageUrl: '/images/posters/panik-atak.webp?v=2',
    imageAlt: 'Panik atak anında nefes ve odaklanma adımlarını anlatan sağlık personeli',
    videoUrl: '/videos/panik-atak.mp4?v=2',
    summary:
      'Panik atak sırasında gelişen çarpıntı ve nefes darlığını güvenli oturuş, yavaş nefes ve çevresel odaklanma ile kontrol altına almayı öğretir.',
    audioScript:
      'Yaşadığınız çarpıntı ve nefes darlığı vücudunuzun geçici bir alarm tepkisidir. Güvenli bir yere oturun ve hızlı nefes almaktan kaçının. Burnunuzdan yavaşça nefes alın, kısa süre tutup ağzınızdan uzun sürede verin. Omuzlarınızı gevşetin ve çevrenizdeki nesnelere, renklere ve seslere odaklanın.',
    steps: [
      'Güvenli ve ferah bir yere oturun; hemen ayağa kalkmak için acele etmeyin.',
      'Uyuşmayı artıran hızlı nefesten kaçının; burnunuzdan yavaşça alıp ağzınızdan uzun sürede verin.',
      'Dikkatinizi çevrenizdeki nesnelere, renklere ve seslere yönlendirin.',
      'Omuzlarınızı ve çenenizi gevşeterek kas gerginliğini azaltın.',
    ],
    importantWarning:
      'Göğüs ağrısı veya baygınlık hissini ilk kez yaşıyorsanız mutlaka sağlık personeline muayene olun.',
    videoSlides: [],
  },
  {
    id: 'v-13',
    slug: 'bulanti-ve-kusma',
    shortLabel: 'Bulantı ve Kusma',
    qrCodeLabel: 'QR-ACIL-013',
    category: 'sik-sikayetler',
    triageTone: 'teal',
    title: 'Bulantı ve Kusmada Yapılması Gerekenler',
    locationLabel: 'Müşahede ve Evde Bakım',
    durationLabel: '01:02',
    imageUrl: '/images/posters/bulanti-ve-kusma.webp?v=2',
    imageAlt: 'Bulantı ve kusmada sıvı alımı ve beslenmeyi anlatan sağlık uzmanı',
    videoUrl: '/videos/bulanti-ve-kusma.mp4?v=2',
    summary:
      'Kusma sonrası mideyi dinlendirme, yudum yudum sıvı alımı, hafif beslenme ve acil başvuru gerektiren uyarı işaretlerini açıklar.',
    audioScript:
      'Kusma sonrasında hemen katı gıda yemeyin, suyu küçük yudumlarla dengeli şekilde alın. Mide yatıştığında haşlanmış patates, pirinç, muz veya sade tost gibi hafif besinler seçin ve hekime danışmadan ilaç kullanmayın. Yüksek ateş, ense sertliği, kanlı kusma veya 24 saati aşan kusmada derhal acile başvurun.',
    steps: [
      'Kusma sonrası hemen katı gıda tüketmeyip mideyi dinlendirin.',
      'Sıvı kaybını önlemek için suyu küçük yudumlarla yavaşça için.',
      'Mide rahatladığında haşlanmış patates, pirinç, muz gibi hafif gıdalar tüketin.',
      'Hekime danışmadan kendi başınıza bulantı ilacı almayın.',
    ],
    importantWarning:
      'Yüksek ateş, ense sertliği, kanlı/kahve telvesi kusma veya 24 saati aşan kusmada derhal acile başvurun.',
    videoSlides: [],
  },

  /* 4. SİNDİRİM, SIVI VE GÜNLÜK SAĞLIK (4 VİDEO) */
  {
    id: 'v-14',
    slug: 'mide-mikrobu',
    shortLabel: 'Mide Mikrobu',
    qrCodeLabel: 'QR-ACIL-014',
    category: 'gunluk-saglik',
    triageTone: 'green',
    title: 'Gastroenterit (Mide Mikrobu) Rehberi',
    locationLabel: 'Enfeksiyon ve Beslenme Rehberi',
    durationLabel: '00:43',
    imageUrl: '/images/posters/mide-mikrobu.webp?v=2',
    imageAlt: 'Gastroenterit ve sıvı takviyesini anlatan sağlık personeli',
    videoUrl: '/videos/mide-mikrobu.mp4?v=2',
    summary:
      'İshal, bulantı ve karın kramplarıyla seyreden mide mikrobunda sıvı kaybını önleme ve hijyen kurallarını anlatır.',
    audioScript:
      'Gastroenterit mide ve bağırsakların iltihaplanmasıdır; ishal, kusma ve karın krampları yapar ve en önemli risk sıvı kaybıdır. Bol sıvı takviyesi ve hafif gıdalarla beslenin; el hijyenine ve gıdaları iyi yıkamaya özen gösterin. Ağız kuruluğu, az idrar veya baş dönmesi varsa doktora başvurun.',
    steps: [
      'Sıvı kaybını önlemek için gün boyu düzenli sıvı takviyesi alın.',
      'Sindirim sistemini yormayan yağsız ve hafif gıdalar tüketin.',
      'El hijyenine özen gösterin; sebze ve meyveleri bol suyla yıkayın.',
      'Pişmiş gıdaları oda sıcaklığında uzun süre bekletmeyin.',
    ],
    importantWarning:
      'Şiddetli ağız kuruluğu, idrar azalması veya baş dönmesi gibi sıvı kaybı belirtilerinde hekime başvurun.',
    videoSlides: [],
  },
  {
    id: 'v-15',
    slug: 'sivi-kaybi',
    shortLabel: 'Sıvı Kaybı',
    qrCodeLabel: 'QR-ACIL-015',
    category: 'gunluk-saglik',
    triageTone: 'green',
    title: 'Sıvı Kaybı ve Dehidrasyonu Önleme',
    locationLabel: 'Genel Sağlık Rehberi',
    durationLabel: '00:51',
    imageUrl: '/images/posters/sivi-kaybi.webp?v=2',
    imageAlt: 'Vücutta sıvı kaybı belirtilerini ve su tüketimini anlatan uzman',
    videoUrl: '/videos/sivi-kaybi.mp4?v=2',
    summary:
      'Dehidrasyonun erken belirtilerini ve ateş, ishal veya sıcak havalarda doğru su ve mineral dengesini koruma yollarını açıklar.',
    audioScript:
      'Ağız kuruluğu, koyu idrar, baş ağrısı ve halsizlik sıvı kaybının erken belirtileridir. Susama hissini beklemeden düzenli su için; çay ve kahvenin suyun yerini tutmadığını unutmayın. Ateş, ishal ve sıcak havalarda su tüketiminizi artırın, ayran veya maden suyuyla mineral dengesini destekleyin.',
    steps: [
      'Susama hissini beklemeden gün boyu düzenli su için.',
      'Çay ve kahvenin suyun yerini tutmadığını unutmayın.',
      'İdrar renginizi takip edin; maden suyu veya ayranla mineral desteği sağlayın.',
      'Ateş, ishal ve sıcak havalarda su tüketiminizi artırın.',
    ],
    importantWarning:
      'Kas krampları, çarpıntı, şiddetli baş dönmesi veya bayılma hissi gelişirse tıbbi destek alın.',
    videoSlides: [],
  },
  {
    id: 'v-16',
    slug: 'kabizlik-yonetimi',
    shortLabel: 'Kabızlık Çözümü',
    qrCodeLabel: 'QR-ACIL-016',
    category: 'gunluk-saglik',
    triageTone: 'green',
    title: 'Kabızlık Nedenleri ve Pratik Çözümler',
    locationLabel: 'Sindirim Sağlığı Rehberi',
    durationLabel: '01:03',
    imageUrl: '/images/posters/kabizlik-yonetimi.webp?v=2',
    imageAlt: 'Kabızlıkta su, lif ve hareket önerilerini anlatan uzman',
    videoUrl: '/videos/kabizlik-yonetimi.mp4?v=2',
    summary:
      'Günlük su ve lif tüketimi, yürüyüş ve doğru tuvalet alışkanlıklarıyla kabızlığı giderme yollarını ve uyarı işaretlerini anlatır.',
    audioScript:
      'Günde en az 2 litre su içmek, sabah ılık su tüketmek, lifli gıdaları artırmak ve düzenli yürüyüş yapmak bağırsak hareketlerini destekler. Tuvalet ihtiyacını ertelemeyin, aşırı ıkınmayın. Dışkıda kan, kilo kaybı veya kansızlık varsa vakit kaybetmeden doktora başvurun.',
    steps: [
      'Günde en az 2 litre su için ve güne ılık suyla başlayın.',
      'Lifli sebze, meyve ve tam tahılları artırıp düzenli yürüyüş yapın.',
      'Tuvalet ihtiyacınızı ertelemeyin ve tuvalette aşırı ıkınmayın.',
      'Doktor önerisi olmadan uzun süreli müshil kullanmayın.',
    ],
    importantWarning:
      'Dışkıda kan, açıklanamayan kilo kaybı veya şiddetli karın ağrısı varsa derhal hekime başvurun.',
    videoSlides: [],
  },
  {
    id: 'v-17',
    slug: 'adet-sancisi',
    shortLabel: 'Adet Sancısı',
    qrCodeLabel: 'QR-ACIL-017',
    category: 'gunluk-saglik',
    triageTone: 'teal',
    title: 'Adet Sancısını Hafifletme Rehberi',
    locationLabel: 'Kadın Sağlığı ve Ağrı Yönetimi',
    durationLabel: '01:05',
    imageUrl: '/images/posters/adet-sancisi.webp?v=2',
    imageAlt: 'Adet sancısında evde güvenli rahatlama adımlarını anlatan sağlık uzmanı',
    videoUrl: '/videos/adet-sancisi.mp4?v=2',
    summary:
      'Adet sancısını hafifletmek için ılık uygulama, dinlenme, su tüketimi ve acil başvuru gerektiren durumları açıklar.',
    audioScript:
      'Adet sancısını azaltmak için sakin bir ortamda dinlenin, karın ve bel bölgenize ılık su torbası veya sıcak havlu uygulayın. Hafif yürüyüş ve nefes egzersizleri gerginliği azaltır; bol su için ve kontrolsüz ağrı kesici kullanmaktan kaçının. Baygınlık, aşırı kanama veya yüksek ateş eşlik ederse hemen sağlık kuruluşuna başvurun.',
    steps: [
      'Dinlenin; karın ve bel bölgenize ılık su torbası veya sıcak havlu uygulayın.',
      'Kas gerginliğini azaltmak için hafif yürüyüş ve nefes egzersizleri yapın.',
      'Bol su için ve aşırı yağlı gıdalardan kaçının.',
      'Hekime danışmadan kontrolsüz ağrı kesici kullanmayın.',
    ],
    importantWarning:
      'Şiddetli ağrıya baygınlık, aşırı kanama, yüksek ateş veya durmayan kusma eşlik ederse acile başvurun.',
    videoSlides: [],
  },
];

export const DEFAULT_ALERTS: UrgentAlert[] = [
  {
    id: 'al-1',
    title: 'ACİL SERVİS UYARISI',
    message:
      'Göğüs ağrısı, nefes darlığı, bilinç kaybı veya ağır kanama varsa sıra beklemeden Kırmızı Alana geçiniz.',
    severity: 'critical',
    targetSlug: 'all',
    active: true,
    updatedAt: 'Canlı',
  },
];

interface PlatformState {
  guides: GuideItem[];
  alerts: UrgentAlert[];
  categories: GuideCategoryDef[];
  highLegibility: boolean;
  blindAssistMode: boolean;
  lang: AppLang;
}

interface AciloraContextValue extends PlatformState {
  toggleHighLegibility: () => void;
  toggleBlindAssistMode: () => void;
  enableBlindAssistMode: () => void;
  setLang: (lang: AppLang) => void;
  upsertGuide: (guide: GuideItem) => void;
  deleteGuide: (id: string) => void;
  moveGuide: (id: string, direction: -1 | 1) => void;
  importPlatformState: (raw: unknown) => { ok: boolean; message: string };
  addAlert: (alert: Omit<UrgentAlert, 'id' | 'updatedAt'>) => void;
  toggleAlertActive: (id: string) => void;
  deleteAlert: (id: string) => void;
  addCategory: (title: string) => string | null;
  renameCategory: (key: string, title: string) => void;
  deleteCategory: (key: string) => boolean;
  moveCategory: (key: string, direction: -1 | 1) => void;
  retryPendingSync: () => void;
  resetToDefaults: () => void;
}

const AciloraContext = createContext<AciloraContextValue | null>(null);

function normalizeCategory(raw: string): GuideCategory {
  if (raw === 'ilk-yardim') return 'acil-durumlar';
  if (raw === 'ana-giris' || raw === 'acil-bolum') return 'acil-surec';
  return raw || 'acil-surec';
}

function sanitizeCategories(raw: unknown): GuideCategoryDef[] | null {
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const list = raw
    .filter(
      (c): c is GuideCategoryDef =>
        Boolean(c) && typeof c.key === 'string' && typeof c.title === 'string'
    )
    .map((c) => ({ key: c.key.trim(), title: c.title.trim() }))
    .filter((c) => {
      if (!c.key || !c.title || seen.has(c.key)) return false;
      seen.add(c.key);
      return true;
    });
  return list.length > 0 ? list : null;
}

function resolveInitialLang(savedLang?: unknown): AppLang {
  if (typeof window !== 'undefined') {
    const qp = new URLSearchParams(window.location.search).get('lang');
    if (qp === 'tr' || qp === 'en' || qp === 'ar') return qp;
  }
  if (savedLang === 'tr' || savedLang === 'en' || savedLang === 'ar') return savedLang;
  return 'tr';
}

function loadInitialState(): PlatformState {
  const sys = detectSystemAccessibilityPreference();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlatformState>;
      if (Array.isArray(parsed.guides) && parsed.guides.length > 0) {
        return {
          guides: parsed.guides.map((g) => ({
            ...g,
            category: normalizeCategory(g.category),
          })),
          alerts: Array.isArray(parsed.alerts) ? parsed.alerts : DEFAULT_ALERTS,
          categories: sanitizeCategories(parsed.categories) || DEFAULT_CATEGORIES,
          highLegibility:
            Boolean(parsed.highLegibility) || sys.prefersHighContrast || sys.largeOsFontScale,
          blindAssistMode:
            Boolean(parsed.blindAssistMode) || sys.shouldAutoEnableBlindAssist,
          lang: resolveInitialLang(parsed.lang),
        };
      }
    }
  } catch {
    // Ignore storage read error
  }
  return {
    guides: DEFAULT_GUIDES,
    alerts: DEFAULT_ALERTS,
    categories: DEFAULT_CATEGORIES,
    highLegibility: sys.prefersHighContrast || sys.largeOsFontScale,
    blindAssistMode: sys.shouldAutoEnableBlindAssist,
    lang: resolveInitialLang(),
  };
}

export const AciloraProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PlatformState>(loadInitialState);
  const pendingSyncRef = useRef(false);
  const latestStateRef = useRef(state);

  useEffect(() => {
    latestStateRef.current = state;
    document.documentElement.dataset.legibility = state.highLegibility ? 'high' : 'normal';
    document.documentElement.dataset.blindAssist = state.blindAssistMode ? 'on' : 'off';
    const isAdminRoute = window.location.pathname.startsWith('/yonetim-paneli');
    document.documentElement.lang = isAdminRoute ? 'tr' : state.lang;
    document.documentElement.dir = !isAdminRoute && state.lang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota error
    }
  }, [state]);

  useEffect(() => {
    const contrastQueries = [
      '(prefers-contrast: more)',
      '(forced-colors: active)',
      '(inverted-colors: inverted)',
      '(prefers-reduced-transparency: reduce)',
    ]
      .map((q) => window.matchMedia?.(q))
      .filter((mq): mq is MediaQueryList => Boolean(mq));

    const onMediaAssistChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setState((prev) => ({ ...prev, highLegibility: true, blindAssistMode: true }));
      }
    };
    contrastQueries.forEach((mq) => mq.addEventListener?.('change', onMediaAssistChange));

    let recentKeyboard = false;
    let keyboardTimer: ReturnType<typeof setTimeout> | null = null;
    const onKeyDown = () => {
      recentKeyboard = true;
      if (keyboardTimer) clearTimeout(keyboardTimer);
      keyboardTimer = setTimeout(() => {
        recentKeyboard = false;
      }, 450);
    };

    const onAssistClickCapture = (ev: MouseEvent) => {
      if (
        !window.location.pathname.startsWith('/yonetim-paneli') &&
        detectAssistiveTouchActivation(ev, recentKeyboard)
      ) {
        setState((prev) => (prev.blindAssistMode ? prev : { ...prev, blindAssistMode: true }));
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('click', onAssistClickCapture, true);

    return () => {
      if (keyboardTimer) clearTimeout(keyboardTimer);
      contrastQueries.forEach((mq) => mq.removeEventListener?.('change', onMediaAssistChange));
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('click', onAssistClickCapture, true);
    };
  }, []);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (ev) => {
        if (ev.data && ev.data.type === 'SYNC_STATE_V6') {
          setState(ev.data.payload);
        }
      };
    }
    return () => channel?.close();
  }, []);

  useEffect(() => {
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.guides) && data.guides.length > 0) {
          setState((prev) => ({
            ...prev,
            guides: data.guides.map((g: GuideItem) => ({
              ...g,
              category: normalizeCategory(g.category),
            })),
            alerts: Array.isArray(data.alerts) ? data.alerts : prev.alerts,
            categories: sanitizeCategories(data.categories) || prev.categories,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const persistServerState = (next: PlatformState) => {
    fetch('/api/state', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        guides: next.guides,
        alerts: next.alerts,
        categories: next.categories,
      }),
    })
      .then((r) => {
        if (r.status === 401) {
          pendingSyncRef.current = true;
          window.dispatchEvent(new CustomEvent('acilora:session-expired'));
        } else if (r.ok) {
          pendingSyncRef.current = false;
        }
      })
      .catch(() => {
        pendingSyncRef.current = true;
      });
  };

  const retryPendingSync = () => {
    if (pendingSyncRef.current) {
      persistServerState(latestStateRef.current);
    }
  };

  const broadcastUpdate = (updater: (prev: PlatformState) => PlatformState) => {
    const next = updater(latestStateRef.current);
    latestStateRef.current = next;
    setState(next);
    persistServerState(next);
    if ('BroadcastChannel' in window) {
      try {
        const ch = new BroadcastChannel(CHANNEL_NAME);
        ch.postMessage({ type: 'SYNC_STATE_V6', payload: next });
        ch.close();
      } catch {
        // Ignore channel error
      }
    }
  };

  const toggleHighLegibility = () => {
    setState((prev) => ({ ...prev, highLegibility: !prev.highLegibility }));
  };

  const toggleBlindAssistMode = () => {
    setState((prev) => ({ ...prev, blindAssistMode: !prev.blindAssistMode }));
  };

  const enableBlindAssistMode = () => {
    setState((prev) => (prev.blindAssistMode ? prev : { ...prev, blindAssistMode: true }));
  };

  const sanitizeMediaRef = (raw?: string): string => {
    if (!raw) return '';
    if (
      raw.startsWith('/cdn/') ||
      raw.startsWith('/images/') ||
      raw.startsWith('/videos/') ||
      raw.startsWith('idb://')
    ) {
      return raw;
    }
    return sanitizeSafeUrl(raw);
  };

  const upsertGuide = (raw: GuideItem) => {
    const clean: GuideItem = {
      ...raw,
      title: sanitizeText(raw.title),
      shortLabel: raw.shortLabel ? sanitizeText(raw.shortLabel) : '',
      qrCodeLabel: sanitizeText(raw.qrCodeLabel).toUpperCase(),
      locationLabel: sanitizeText(raw.locationLabel),
      durationLabel: sanitizeText(raw.durationLabel),
      imageUrl: sanitizeMediaRef(raw.imageUrl) || '/images/posters/triyaj-renkli-alanlar.webp?v=2',
      imageAlt: sanitizeText(raw.imageAlt) || sanitizeText(raw.title),
      videoUrl: sanitizeMediaRef(raw.videoUrl),
      audioUrl: sanitizeMediaRef(raw.audioUrl),
      summary: sanitizeText(raw.summary),
      blindDirection: raw.blindDirection ? sanitizeText(raw.blindDirection) : '',
      audioScript: sanitizeText(raw.audioScript),
      importantWarning: raw.importantWarning ? sanitizeText(raw.importantWarning) : '',
      steps: raw.steps.map(sanitizeText).filter(Boolean),
      neverDoList: (raw.neverDoList || []).map(sanitizeText).filter(Boolean),
    };
    broadcastUpdate((prev) => {
      const exists = prev.guides.some((g) => g.id === clean.id);
      return {
        ...prev,
        guides: exists
          ? prev.guides.map((g) => (g.id === clean.id ? clean : g))
          : [clean, ...prev.guides],
      };
    });
  };

  const deleteGuide = (id: string) => {
    broadcastUpdate((prev) => ({
      ...prev,
      guides: prev.guides.filter((g) => g.id !== id),
    }));
  };

  const setLang = (lang: AppLang) => {
    setState((prev) => (prev.lang === lang ? prev : { ...prev, lang }));
  };

  const moveGuide = (id: string, direction: -1 | 1) => {
    broadcastUpdate((prev) => {
      const targetGuide = prev.guides.find((g) => g.id === id);
      if (!targetGuide) return prev;
      const siblingIndices: number[] = [];
      prev.guides.forEach((g, idx) => {
        if (g.category === targetGuide.category) siblingIndices.push(idx);
      });
      const posInCat = siblingIndices.findIndex((i) => prev.guides[i].id === id);
      const swapPos = posInCat + direction;
      if (posInCat < 0 || swapPos < 0 || swapPos >= siblingIndices.length) return prev;
      const idxA = siblingIndices[posInCat];
      const idxB = siblingIndices[swapPos];
      const nextGuides = [...prev.guides];
      [nextGuides[idxA], nextGuides[idxB]] = [nextGuides[idxB], nextGuides[idxA]];
      return { ...prev, guides: nextGuides };
    });
  };

  const importPlatformState = (raw: unknown): { ok: boolean; message: string } => {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, message: 'Geçersiz JSON dosyası.' };
    }
    const obj = raw as Record<string, unknown>;
    if (!Array.isArray(obj.guides) || obj.guides.length === 0) {
      return { ok: false, message: 'Yedek dosyasında geçerli rehber listesi bulunamadı.' };
    }
    const cleanedGuides: GuideItem[] = obj.guides
      .filter((g): g is GuideItem => Boolean(g) && typeof (g as GuideItem).slug === 'string' && typeof (g as GuideItem).title === 'string')
      .map((g) => ({
        ...g,
        id: String(g.id || `g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
        slug: sanitizeText(g.slug),
        title: sanitizeText(g.title),
        shortLabel: g.shortLabel ? sanitizeText(g.shortLabel) : '',
        qrCodeLabel: sanitizeText(g.qrCodeLabel || 'QR').toUpperCase(),
        locationLabel: sanitizeText(g.locationLabel || ''),
        durationLabel: sanitizeText(g.durationLabel || '01:00'),
        category: normalizeCategory(g.category),
        triageTone: (['red', 'amber', 'green', 'teal'].includes(g.triageTone) ? g.triageTone : 'teal') as TriageTone,
        imageUrl: sanitizeMediaRef(g.imageUrl) || '/images/posters/triyaj-renkli-alanlar.webp?v=2',
        imageAlt: sanitizeText(g.imageAlt || g.title),
        videoUrl: sanitizeMediaRef(g.videoUrl),
        audioUrl: sanitizeMediaRef(g.audioUrl),
        summary: sanitizeText(g.summary || ''),
        blindDirection: g.blindDirection ? sanitizeText(g.blindDirection) : '',
        audioScript: sanitizeText(g.audioScript || ''),
        importantWarning: g.importantWarning ? sanitizeText(g.importantWarning) : '',
        steps: Array.isArray(g.steps) ? g.steps.map(sanitizeText).filter(Boolean) : [],
        neverDoList: Array.isArray(g.neverDoList) ? g.neverDoList.map(sanitizeText).filter(Boolean) : [],
        videoSlides: Array.isArray(g.videoSlides) ? g.videoSlides : [],
      }));

    if (cleanedGuides.length === 0) {
      return { ok: false, message: 'İçe aktarılacak geçerli rehber kaydı bulunamadı.' };
    }

    const cleanedCategories = sanitizeCategories(obj.categories) || latestStateRef.current.categories;
    const cleanedAlerts: UrgentAlert[] = Array.isArray(obj.alerts)
      ? obj.alerts
          .filter((a): a is UrgentAlert => Boolean(a) && typeof (a as UrgentAlert).message === 'string')
          .map((a) => ({
            id: String(a.id || `al-${Date.now()}`),
            title: sanitizeText(a.title || 'BİLGİLENDİRME'),
            message: sanitizeText(a.message),
            severity: (['critical', 'warning', 'info'].includes(a.severity) ? a.severity : 'info') as 'critical' | 'warning' | 'info',
            targetSlug: sanitizeText(a.targetSlug || 'all'),
            active: Boolean(a.active),
            updatedAt: sanitizeText(a.updatedAt || 'Canlı'),
          }))
      : latestStateRef.current.alerts;

    broadcastUpdate((prev) => ({
      ...prev,
      guides: cleanedGuides,
      categories: cleanedCategories,
      alerts: cleanedAlerts,
    }));

    return {
      ok: true,
      message: `${cleanedGuides.length} rehber ve ${cleanedCategories.length} kategori yedekten geri yüklendi.`,
    };
  };

  const addAlert = (alert: Omit<UrgentAlert, 'id' | 'updatedAt'>) => {
    const newAlert: UrgentAlert = {
      id: `al-${Date.now()}`,
      title: sanitizeText(alert.title),
      message: sanitizeText(alert.message),
      severity: alert.severity,
      targetSlug: alert.targetSlug,
      active: alert.active,
      updatedAt: new Date().toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    broadcastUpdate((prev) => ({
      ...prev,
      alerts: [newAlert, ...prev.alerts],
    }));
  };

  const toggleAlertActive = (id: string) => {
    broadcastUpdate((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, active: !a.active } : a)),
    }));
  };

  const deleteAlert = (id: string) => {
    broadcastUpdate((prev) => ({
      ...prev,
      alerts: prev.alerts.filter((a) => a.id !== id),
    }));
  };

  const addCategory = (title: string): string | null => {
    const cleanTitle = sanitizeText(title).trim().slice(0, 80);
    if (!cleanTitle) return null;
    const existing = latestStateRef.current.categories.find(
      (c) => c.title.toLocaleLowerCase('tr-TR') === cleanTitle.toLocaleLowerCase('tr-TR')
    );
    if (existing) return existing.key;
    let key = slugifyCategory(cleanTitle);
    const taken = new Set(latestStateRef.current.categories.map((c) => c.key));
    let n = 2;
    while (taken.has(key)) {
      key = `${slugifyCategory(cleanTitle)}-${n++}`;
    }
    broadcastUpdate((prev) => ({
      ...prev,
      categories: [...prev.categories, { key, title: cleanTitle }],
    }));
    return key;
  };

  const renameCategory = (key: string, title: string) => {
    const cleanTitle = sanitizeText(title).trim().slice(0, 80);
    if (!cleanTitle) return;
    broadcastUpdate((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.key === key ? { ...c, title: cleanTitle } : c)),
    }));
  };

  const deleteCategory = (key: string): boolean => {
    const cur = latestStateRef.current;
    if (cur.guides.some((g) => g.category === key)) return false;
    if (cur.categories.length <= 1) return false;
    broadcastUpdate((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.key !== key),
    }));
    return true;
  };

  const moveCategory = (key: string, direction: -1 | 1) => {
    broadcastUpdate((prev) => {
      const idx = prev.categories.findIndex((c) => c.key === key);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= prev.categories.length) return prev;
      const list = [...prev.categories];
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, categories: list };
    });
  };

  const resetToDefaults = () => {
    broadcastUpdate((prev) => ({
      guides: DEFAULT_GUIDES,
      alerts: DEFAULT_ALERTS,
      categories: DEFAULT_CATEGORIES,
      highLegibility: false,
      blindAssistMode: prev.blindAssistMode,
      lang: prev.lang,
    }));
  };

  return (
    <AciloraContext.Provider
      value={{
        ...state,
        toggleHighLegibility,
        toggleBlindAssistMode,
        enableBlindAssistMode,
        setLang,
        upsertGuide,
        deleteGuide,
        moveGuide,
        importPlatformState,
        addAlert,
        toggleAlertActive,
        deleteAlert,
        addCategory,
        renameCategory,
        deleteCategory,
        moveCategory,
        retryPendingSync,
        resetToDefaults,
      }}
    >
      {children}
    </AciloraContext.Provider>
  );
};

export function useAcilora() {
  const ctx = useContext(AciloraContext);
  if (!ctx) throw new Error('useAcilora must be used inside AciloraProvider');
  return ctx;
}
