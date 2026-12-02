import React, { createContext, useContext, useEffect, useState } from 'react';
import { sanitizeSafeUrl, sanitizeText } from '@/lib/utils';
import { detectSystemAccessibilityPreference } from '@/lib/blindAccessibility';

export type GuideCategory = 'ana-giris' | 'acil-bolum' | 'ilk-yardim';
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
  videoUrl?: string; // Supports idb:// uploaded MP4/WebM or https:// video URL
  audioUrl?: string; // Supports idb:// uploaded MP3/WAV or https:// audio URL
  summary: string;
  blindDirection?: string; // Clock-face & step-count spatial direction for blind/low-vision patients
  audioScript: string; // Full Turkish voice script for blind/low-vision TTS & verbatim transcript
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

const STORAGE_KEY = 'acilora_mobile_guides_v2';
const CHANNEL_NAME = 'acilora_mobile_sync_v2';

export const DEFAULT_GUIDES: GuideItem[] = [
  {
    id: 'g-1',
    slug: 'acil-giris',
    qrCodeLabel: 'QR-ACIL-GIRIS',
    category: 'ana-giris',
    triageTone: 'overview',
    isMainEntrance: true,
    title: 'Acil Servis Giriş Rehberi',
    locationLabel: 'Ana Giriş',
    durationLabel: '01:20 Sesli & Görüntülü Anlatım',
    imageUrl: '/images/acil-giris.webp',
    imageAlt: 'Hastane acil servis ana giriş kapısı ve ambulans yanaşma alanı',
    summary:
      'Acil servise hoş geldiniz. Bu ana rehber; kayıt, triyaj ölçümü, kırmızı-sarı-yeşil alan yönlendirmesi, tahlil/röntgen ve taburculuk adımlarının tamamını anlatır.',
    blindDirection:
      'Giriş kapısındaki sarı kabartmalı kılavuz izi takip ederek saat 12 yönünde düz 10 adım ilerleyiniz; tam karşınızda Triyaj ve İlk Kayıt Bankosu yer almaktadır.',
    audioScript:
      'Acilora Acil Servis Ana Giriş Rehberine hoş geldiniz. Göğüs ağrısı, şiddetli nefes darlığı, bilinç kaybı veya durmayan kanama varsa sıra beklemeden doğrudan Kırmızı Alana geçiniz. Diğer tüm başvurular için birinci adım olarak hemen karşınızdaki Kayıt ve Triyaj Bankosuna kimliğinizle başvurunuz. Görevli hemşiremiz tansiyon, ateş ve oksijen ölçümünüzü yaparak aciliyet durumunuza göre sizi Kırmızı, Sarı veya Yeşil Alana yönlendirecektir. Gittiğiniz her bölümün kapısındaki karekodu okutarak o birime ait sesli ve görüntülü açıklamayı dinleyebilirsiniz.',
    steps: [
      'Hayati tehlike (göğüs ağrısı, bilinç kaybı, ağır travma) varsa sıra almadan doğrudan Kırmızı Alana ilerleyiniz.',
      'Diğer durumlarda T.C. kimlik kartınızla Giriş Kayıt ve Triyaj Bankosuna başvurunuz.',
      'Triyaj görevlisine ana şikayetinizi, düzenli ilaçlarınızı ve ilaç alerjilerinizi söyleyiniz.',
      'Size verilen renk koduna (Kırmızı, Sarı veya Yeşil şerit) göre koridordaki ilgili bölüme geçiniz.',
      'Gittiğiniz bölümdeki karekodu okutarak o bölümde yapılacak işlemleri sesli veya görüntülü takip ediniz.',
    ],
    importantWarning:
      'Muayene ve müşahede alanlarına enfeksiyon kontrolü nedeniyle yalnızca 1 refakatçi kabul edilmektedir.',
    videoSlides: [
      {
        timeLabel: 'Bölüm 1/4',
        heading: 'Karşılama ve Hayati Risk Kontrolü',
        subtitle: 'Göğüs ağrısı, nefes darlığı veya bilinç kaybında beklemeden Kırmızı Alana geçilir.',
        imageUrl: '/images/acil-giris.webp',
      },
      {
        timeLabel: 'Bölüm 2/4',
        heading: 'Kayıt ve Triyaj Ölçümü',
        subtitle: 'Tansiyon, ateş ve oksijen ölçümü yapılarak aciliyet renginiz belirlenir.',
        imageUrl: '/images/kirmizi-alan.webp',
      },
      {
        timeLabel: 'Bölüm 3/4',
        heading: 'Muayene, Kan Tahlili ve Görüntüleme',
        subtitle: 'İlgili alanda hekim muayenesi, serum tedavisi ve röntgen/tahlil işlemleri yapılır.',
        imageUrl: '/images/ilk-yardim-kit.webp',
      },
      {
        timeLabel: 'Bölüm 4/4',
        heading: 'E-Reçete ve Taburculuk',
        subtitle: 'Sonuçlar değerlendirildikten sonra epikriz raporu ve e-reçete ile çıkış yapılır.',
        imageUrl: '/images/ilk-yardim-ilac.webp',
      },
    ],
  },
  {
    id: 'g-2',
    slug: 'triyaj-kayit',
    qrCodeLabel: 'QR-TRIYAJ-01',
    category: 'acil-bolum',
    triageTone: 'teal',
    title: 'Triyaj ve Kayıt Bankosu',
    locationLabel: 'Giriş • Banko 1',
    durationLabel: '00:50 Sesli & Görüntülü',
    imageUrl: '/images/kirmizi-alan.webp',
    imageAlt: 'Hastane acil servis kayıt ve triyaj karşılama bankosu',
    summary:
      'Acil serviste muayene sırası geliş saatine göre değil, hastanın tıbbi aciliyet derecesine göre belirlenir.',
    blindDirection:
      'Triyaj bankosunun hemen önündesiniz. Göğüs hizasındaki kimlik uzatma penceresi saat 12 yönündedir; tansiyon ve oksijen ölçüm kol desteği sağ elinizin hizasındadır.',
    audioScript:
      'Triyaj ve İlk Değerlendirme Bankosundasınız. Lütfen kimliğinizi hazırlayınız. Hemşiremiz kan basıncınızı, ateşinizi ve parmak ucu oksijen değerinizi ölçecektir. Gebelik ihtimali, kalp pili, kan sulandırıcı ilaç kullanımı veya alerjiniz varsa mutlaka bu aşamada belirtiniz.',
    steps: [
      'Kimlik kartınızı görevli personele uzatınız.',
      'Tansiyon ve oksijen ölçümü için kolunuzu dinlenme masasına yerleştiriniz.',
      'Gebelik, diyabet, kalp hastalığı veya ilaç alerjiniz varsa hemşireye bildiriniz.',
      'Yönlendirme fişinizdeki renkli koridor şeridini takip ederek muayene odasına ilerleyiniz.',
    ],
    importantWarning:
      'Beklerken baş dönmesi, soğuk terleme veya ağrıda artış olursa hemen triyaj hemşiresine haber veriniz.',
    videoSlides: [
      {
        timeLabel: 'Adım 1/2',
        heading: 'Yaşamsal Bulguların Ölçülmesi',
        subtitle: 'Tansiyon, nabız, ateş ve oksijen değerleriniz 30 saniyede kayıt altına alınır.',
        imageUrl: '/images/kirmizi-alan.webp',
      },
      {
        timeLabel: 'Adım 2/2',
        heading: 'Öncelik Renginin Belirlenmesi',
        subtitle: 'Kritik hastaların beklemeden hekime ulaşması için Kırmızı, Sarı veya Yeşil kod atanır.',
        imageUrl: '/images/triyaj.webp',
      },
    ],
  },
  {
    id: 'g-3',
    slug: 'kirmizi-alan',
    qrCodeLabel: 'QR-KIRMIZI-02',
    category: 'acil-bolum',
    triageTone: 'red',
    title: 'Kırmızı Alan Girişi',
    locationLabel: 'Kırmızı Şerit',
    durationLabel: '00:45 Sesli & Görüntülü',
    imageUrl: '/images/sari-alan.webp',
    imageAlt: 'Acil servis kritik müdahale ekibi hekimi',
    summary:
      'Hayati tehlike taşıyan hastalara saniyeler içinde ekip halinde müdahale edilen yüksek öncelikli acil alandır.',
    blindDirection:
      'Otomatik sedye kapısının önündesiniz. Sedye geçişini açık bırakmak için saat 3 yönüne dönüp 4 adım ilerleyerek Hasta Yakını Bilgilendirme Noktasına geçiniz.',
    audioScript:
      'Kırmızı Alan girişindesiniz. İçeride hayati risk taşıyan hastalara acil tıp ekibi tarafından kesintisiz müdahale edilmektedir. Sedye geçişini kapatmamak için lütfen otomatik kapı önünde durmayınız. Hasta yakınlarımız yan taraftaki Bilgilendirme Noktasında bekleyebilir; sorumlu hekimimiz ilk müdahale tamamlandığında size bizzat bilgi verecektir.',
    steps: [
      'Sedye ve ambulans kapısının önünü her zaman açık bırakınız.',
      'Hastanın kullandığı ilaç listesi veya önceki raporları yanınızdaysa görevli personele teslim ediniz.',
      'Hasta Yakını Bilgilendirme Alanında sorumlu doktorun çağrısını bekleyiniz.',
    ],
    importantWarning:
      'İçeride hayati müdahale yapıldığından izinsiz giriş ve telefonla görüntü kaydı kesinlikle yasaktır.',
    videoSlides: [
      {
        timeLabel: 'Adım 1/2',
        heading: 'Sıfır Bekleme ile Kritik Müdahale',
        subtitle: 'Kalp krizi, solunum yetmezliği ve ağır travmalar doğrudan monitörize alana alınır.',
        imageUrl: '/images/sari-alan.webp',
      },
      {
        timeLabel: 'Adım 2/2',
        heading: 'Hekim Bilgilendirme Süreci',
        subtitle: 'İlk stabilizasyon sağlanır sağlanmaz hekimimiz hasta yakınlarını yüz yüze bilgilendirir.',
        imageUrl: '/images/acil-giris.webp',
      },
    ],
  },
  {
    id: 'g-4',
    slug: 'sari-alan-musahede',
    qrCodeLabel: 'QR-SARI-03',
    category: 'acil-bolum',
    triageTone: 'amber',
    title: 'Sarı Alan ve Müşahede',
    locationLabel: 'Sarı Şerit',
    durationLabel: '00:55 Sesli & Görüntülü',
    imageUrl: '/images/ilk-yardim-kit.webp',
    imageAlt: 'Eldivenli sağlık personelinin damar yolu ve enjeksiyon uygulaması',
    summary:
      'Damar yolu açılması, serum/ilaç tedavisi, kan tahlili ve yakın gözlem gerektiren hastalarımızın tedavi bölümüdür.',
    blindDirection:
      'Sarı kabartmalı iz boyunca ilerlediğinizde sol duvarda gözlem yatakları sıralanır; her yatağın sağ başucunda kabartmalı hemşire çağrı butonu bulunmaktadır.',
    audioScript:
      'Sarı Alan Muayene ve Müşahede Bölümündesiniz. Doktor muayenenizin ardından kan tahlili, EKG veya serum tedaviniz burada uygulanır. Doktorunuz izin vermeden su veya yiyecek tüketmeyiniz. Serum akış hızına kesinlikle dokunmayınız; serum bittiğinde veya kolunuzda ağrı ve şişlik olduğunda yatak başındaki hemşire çağrı butonuna basınız.',
    steps: [
      'Barkodlu hasta bilekliğinizi hemşireye okutarak gözlem yatağınıza geçiniz.',
      'Ultrason veya tomografi ihtimaline karşı doktor onayı olmadan su ve yemek yemeyiniz.',
      'Serum ayarını değiştirmeyiniz; ihtiyaç halinde yatak başı çağrı zilini kullanınız.',
      'Kan tahlili sonuçlarınız ortalama 45-60 dakika içinde doktor ekranına otomatik düşer.',
    ],
    importantWarning:
      'Kan verdikten sonra pamuğu dirseğinizi bükmeden 5 dakika boyunca düz bastırınız.',
    videoSlides: [
      {
        timeLabel: 'Adım 1/2',
        heading: 'Damar Yolu, Kan Alma ve Serum Takibi',
        subtitle: 'Tedaviniz süresince yaşamsal bulgularınız hemşire ekibimizce düzenli kontrol edilir.',
        imageUrl: '/images/ilk-yardim-kit.webp',
      },
      {
        timeLabel: 'Adım 2/2',
        heading: 'Tahlil ve Görüntüleme Sonuç Değerlendirmesi',
        subtitle: 'Sonuçlar çıktığında hekiminiz ikinci muayeneyi yaparak tedaviyi tamamlar.',
        imageUrl: '/images/radyoloji-lab.webp',
      },
    ],
  },
  {
    id: 'g-5',
    slug: 'yesil-alan',
    qrCodeLabel: 'QR-YESIL-04',
    category: 'acil-bolum',
    triageTone: 'green',
    title: 'Yeşil Alan Polikliniği',
    locationLabel: 'Yeşil Şerit',
    durationLabel: '00:40 Sesli & Görüntülü',
    imageUrl: '/images/triyaj.webp',
    imageAlt: 'Beyaz önlüklü ve stetoskoplu acil poliklinik hekimi',
    summary:
      'Genel durumu stabil, ayaktan muayene ve reçete/enjeksiyon ile tedavisi planlanan hastalarımız için muayene koridorudur.',
    blindDirection:
      'Koridor boyunca sağ duvar üzerinde 8’er adım arayla 1’den 4’e kadar muayene odaları yer alır; kapı kollarının üstünde kabartma oda numaraları bulunur.',
    audioScript:
      'Yeşil Alan Ayaktan Muayene Koridorundasınız. Lütfen sıra numaranızı muayene odası kapısı üzerindeki ekrandan takip ediniz. Muayene sonrasında enjeksiyon veya pansuman yazıldıysa koridor sonundaki Uygulama Odasına geçebilir; e-reçete numaranızla nöbetçi eczaneden ilaçlarınızı alabilirsiniz.',
    steps: [
      'Kapı üstü çağrı ekranından sıra numaranızı takip ediniz.',
      'Muayene sırasında şikayet sürenizi ve kullandığınız ilaçları doktorunuza belirtiniz.',
      'Enjeksiyon önerildiyse Uygulama Odasına, reçete yazıldıysa çıkış bankosuna ilerleyiniz.',
    ],
    videoSlides: [
      {
        timeLabel: 'Adım 1/2',
        heading: 'Sıra Çağrı Ekranı ve Hekim Muayenesi',
        subtitle: 'Numaranız yandığında ilgili muayene odasına giriniz.',
        imageUrl: '/images/triyaj.webp',
      },
      {
        timeLabel: 'Adım 2/2',
        heading: 'E-Reçete ve Nöbetçi Eczane Çıkışı',
        subtitle: 'Tedaviniz tamamlandığında e-reçete kodunuzla ilaçlarınızı temin edebilirsiniz.',
        imageUrl: '/images/taburcu-eczane.webp',
      },
    ],
  },
  {
    id: 'g-6',
    slug: 'taburcu-eczane',
    qrCodeLabel: 'QR-CIKIS-05',
    category: 'acil-bolum',
    triageTone: 'green',
    title: 'Taburculuk ve Eczane',
    locationLabel: 'Çıkış Bankosu',
    durationLabel: '00:40 Sesli & Görüntülü',
    imageUrl: '/images/ilk-yardim-ilac.webp',
    imageAlt: 'Reçeteli tablet ilaç paketleri',
    summary:
      'Tedavisi tamamlanan hastalarımız için damar yolu çıkarımı, epikriz raporu, ilaç kullanımı ve nöbetçi eczane bilgileri.',
    blindDirection:
      'Taburculuk bankosu saat 12 yönünde tam karşınızdadır; hastaneden dış çıkış otomatik kapısı saat 9 yönünde 8 adım solunuzda yer alır.',
    audioScript:
      'Geçmiş olsun, Taburculuk ve Çıkış Noktasındasınız. Hastaneden ayrılmadan önce kolunuzdaki damar yolu kelebeğinin hemşire tarafından çıkarıldığından emin olunuz. Doktorunuzun yazdığı e-reçete kodunu ve epikriz raporunuzu çıkış bankosundan veya e-Nabız üzerinden görebilirsiniz. Evde yüksek ateş, nefes darlığı veya ilaç alerjisi gelişirse vakit kaybetmeden tekrar acil servisimize başvurunuz.',
    steps: [
      'Kolunuzda damar yolu (branül) takılıysa çıkış öncesi mutlaka hemşireye çıkarttırınız.',
      'E-reçete kodunuzu ve ilaç kullanım saatlerinizi kontrol ediniz.',
      'Önerilen poliklinik kontrol randevunuzu MHRS üzerinden almayı unutmayınız.',
    ],
    importantWarning:
      'Damar yolu kelebeği takılı halde kesinlikle hastaneden ayrılmayınız.',
    videoSlides: [
      {
        timeLabel: 'Adım 1/2',
        heading: 'Güvenli Çıkış ve Damar Yolu Kontrolü',
        subtitle: 'Branül çıkarılır ve yapılan tedavinin özeti olan epikriz raporu teslim edilir.',
        imageUrl: '/images/ilk-yardim-ilac.webp',
      },
      {
        timeLabel: 'Adım 2/2',
        heading: 'Evde Dikkat Edilecek Belirtiler',
        subtitle: 'Şikayetlerde artış veya ilaç reaksiyonu halinde derhal acile başvurunuz.',
        imageUrl: '/images/taburcu-eczane.webp',
      },
    ],
  },
  {
    id: 'g-7',
    slug: 'kalp-masaji-cpr',
    qrCodeLabel: 'QR-ILKYARDIM-CPR',
    category: 'ilk-yardim',
    triageTone: 'red',
    hasCprMetronome: true,
    title: 'Kalp Masajı (CPR)',
    locationLabel: 'İlk Yardım',
    durationLabel: '110 Bası/Dk Sesli Ritimli',
    imageUrl: '/images/radyoloji-lab.webp',
    imageAlt: 'Kalp anatomisi ve elektrokardiyografi ritim çizelgesi',
    summary:
      'Bilinci kapalı ve normal nefes almayan kişide 112 ambulansı gelene kadar hayati organlara kan pompalayan temel yaşam desteğidir.',
    audioScript:
      'Kalp durması şüphesinde önce çevre güvenliğini sağlayın ve kişinin omuzlarına dokunarak iyi misiniz diye yüksek sesle seslenin. Yanıt yoksa ve göğüs kafesi normal inip kalkmıyorsa hemen 112 Acil Servisi hoparlöre alarak arayın. Kişiyi sert ve düz bir zemine sırtüstü yatırın. Göğüs kemiğinin tam ortasına iki elinizi kenetleyerek yerleştirin. Dirseklerinizi hiç bükmeden göğsü beş santimetre çökecek şekilde dakikada yüz ile yüz yirmi bası hızında ritmik kalp masajına başlayın. Sayfadaki yüz on ritim metronomunu başlatarak doğru hızı sesli takip edebilirsiniz.',
    steps: [
      'Bilinç ve solunumu 10 saniye içinde kontrol edin; tepki yoksa hemen 112’yi arayın.',
      'Hastayı sert ve düz bir zemine sırtüstü yatırın.',
      'Göğüs kemiğinin tam ortasına iki elinizi üst üste kenetleyerek yerleştirin.',
      'Dirsekler dik olacak şekilde göğsü 5-6 cm bastırın ve her bası sonrası göğsün yükselmesine izin verin.',
      'Dakikada 100-120 bası hızında 112 ekibi gelene kadar kesintisiz devam edin.',
    ],
    neverDoList: [
      'Bilinci kapalı kişiye kesinlikle su, kolonya veya ilaç vermeyin.',
      'Yumuşak yatak üzerinde kalp masajı yapmayın; düz ve sert zemine alın.',
    ],
    videoSlides: [
      {
        timeLabel: 'Adım 1/2',
        heading: 'Bilinç Kontrolü ve 112 Çağrısı',
        subtitle: 'Yanıt ve normal solunum yoksa vakit kaybetmeden 112 ve şok cihazı (OED) isteyin.',
        imageUrl: '/images/radyoloji-lab.webp',
      },
      {
        timeLabel: 'Adım 2/2',
        heading: 'Göğüs Ortasına Dakikada 110 Ritmik Bası',
        subtitle: 'Dirsekleri kırmadan 5 cm derinlikte kesintisiz kalp masajı uygulayın.',
        imageUrl: '/images/yesil-alan.webp',
      },
    ],
  },
  {
    id: 'g-8',
    slug: 'heimlich-manevrasi',
    qrCodeLabel: 'QR-ILKYARDIM-HML',
    category: 'ilk-yardim',
    triageTone: 'red',
    title: 'Boğulma ve Heimlich Manevrası',
    locationLabel: 'İlk Yardım',
    durationLabel: '5 Sırt Vuruşu + 5 Karın Basısı',
    imageUrl: '/images/yesil-alan.webp',
    imageAlt: 'Acil ilk yardım sağlık uzmanı',
    summary:
      'Soluk borusuna yabancı cisim kaçması sonucu konuşamayan, öksüremeyen ve nefes alamayan kişide hayat kurtaran müdahaledir.',
    audioScript:
      'Kişi nefes alamıyor, ses çıkaramıyor ve ellerini boğazına götürüyorsa tam tıkanma vardır. Önce kişiyi öne doğru eğin ve iki kürek kemiğinin arasına elinizin topuğuyla beş kez kuvvetlice vurun. Cisim çıkmadıysa arkasına geçip sarılın. Bir elinizi yumruk yapıp göbek deliğinin hemen üstüne yerleştirin. Diğer elinizle yumruğunuzu kavrayıp içe ve yukarı doğru beş kez kuvvetlice çekin. Cisim çıkana kadar beş sırt vuruşu ve beş karın basısına devam edin.',
    steps: [
      'Kişi ses çıkaramıyor ve öksüremiyorsa hemen öne eğerek kürek kemikleri arasına 5 kez sertçe vurun.',
      'Arkasına geçip yumruğunuzu göbek deliği ile göğüs kemiği arasına yerleştirin.',
      'Diğer elinizle yumruğunuzu kavrayıp içe ve yukarı doğru 5 kez güçlü bası yapın.',
      '1 yaş altı bebeklerde karın basısı yapılmaz; 5 sırt vuruşu ve 5 göğüs basısı uygulanır.',
    ],
    neverDoList: [
      'Boğazda görünmeyen cismi parmakla körlemesine çıkarmaya çalışmayın.',
      'Öksürebilen kişiye sırttan vurmayın; öksürmeye teşvik edin.',
    ],
    videoSlides: [
      {
        timeLabel: 'Adım 1/2',
        heading: 'Kürek Kemikleri Arasına 5 Vuruş',
        subtitle: 'Gövdeyi öne eğerek el topuğuyla süpürür tarzda 5 kez vurun.',
        imageUrl: '/images/yesil-alan.webp',
      },
      {
        timeLabel: 'Adım 2/2',
        heading: 'Göbek Üstüne İçe ve Yukarı 5 Heimlich Basısı',
        subtitle: 'Diyaframı yukarı iterek yabancı cismin dışarı atılmasını sağlayın.',
        imageUrl: '/images/ilk-yardim-kit.webp',
      },
    ],
  },
  {
    id: 'g-9',
    slug: 'kanama-ve-yanik',
    qrCodeLabel: 'QR-ILKYARDIM-KNM',
    category: 'ilk-yardim',
    triageTone: 'amber',
    title: 'Kanama ve Yanık Müdahalesi',
    locationLabel: 'İlk Yardım',
    durationLabel: 'Temel Travma İlk Yardımı',
    imageUrl: '/images/taburcu-eczane.webp',
    imageAlt: 'Tıbbi ilk yardım ve tedavi malzemeleri',
    summary:
      'Kesici yaralanmalarda doğrudan bası ile kanama kontrolü ve sıcak yanıklarında 20 dakika serin su uygulaması.',
    audioScript:
      'Şiddetli kanamada yara üzerine temiz bir bezle doğrudan ve kesintisiz baskı uygulayın. İlk bez kanla dolarsa yerinden kaldırmayın, üzerine ikinci bir temiz bez koyarak bastırmaya devam edin. Sıcak su veya alev yanıklarında ise yanan bölgeyi derhal tazyiksiz serin musluk suyu altında yirmi dakika tutun, yüzük ve saat gibi takıları şişlik oluşmadan çıkarın.',
    steps: [
      'Kanayan bölgeye temiz bir bezle aralıksız doğrudan baskı uygulayın; ilk bezi asla kaldırmayın.',
      'Kırık şüphesi yoksa kanayan kol veya bacağı kalp seviyesinin üzerine kaldırın.',
      'Yanıklarda bölgeyi buzlu olmayan serin çeşme suyu altında 15-20 dakika soğutun.',
      'Yanık üzerindeki su dolu kabarcıkları patlatmayın; diş macunu veya yoğurt sürmeyin.',
    ],
    neverDoList: [
      'Yaraya saplanmış bıçak, cam veya yabancı cismi kesinlikle çekip çıkarmayın.',
      'Yanık bölgesine buz, diş macunu, yoğurt veya salça sürmeyin.',
    ],
    videoSlides: [
      {
        timeLabel: 'Kanama Kontrolü',
        heading: 'Temiz Bezle Kesintisiz Doğrudan Bası',
        subtitle: 'Pıhtıyı bozmamak için ilk bezi kaldırmadan üzerine ikinci bez ekleyin.',
        imageUrl: '/images/ilk-yardim-kit.webp',
      },
      {
        timeLabel: 'Yanık İlk Yardımı',
        heading: '20 Dakika Serin Musluk Suyu',
        subtitle: 'Takıları erkenden çıkarın ve temiz nemli bezle örterek acile başvurun.',
        imageUrl: '/images/taburcu-eczane.webp',
      },
    ],
  },
  {
    id: 'g-10',
    slug: 'kaygi-ve-panik',
    qrCodeLabel: 'QR-ILKYARDIM-PNK',
    category: 'ilk-yardim',
    triageTone: 'green',
    hasBreathingPacer: true,
    title: 'Kaygı ve Panik Kontrolü',
    locationLabel: 'İlk Yardım',
    durationLabel: '01:20 Nefes Rehberi',
    imageUrl: '/images/yesil-alan.webp',
    imageAlt: 'Hastaya sakinleştirici nefes egzersizi yaptıran sağlık uzmanı',
    summary:
      'Yoğun kaygı, çarpıntı ve panik anında nefesi düzenleyerek kalp hızını sakinleştiren adım adım rehber.',
    audioScript:
      'Şu an güvendesiniz. Lütfen omuzlarınızı gevşetin ve sadece sesime odaklanın. Burnunuzdan dört saniye boyunca derin ve sakin bir nefes alın. Şimdi bir mumu yavaşça üfler gibi ağzınızdan sekiz saniyede nefesinizi bırakın. Göğüs ağrısı kolunuza veya çenenize yayılıyorsa derhal Kırmızı Alan görevlisine haber veriniz.',
    steps: [
      'Dik ama rahat bir pozisyonda oturun ve omuzlarınızı serbest bırakın.',
      'Burnunuzdan 4 saniye boyunca yavaş ve derin nefes alın.',
      'Ağzınızdan 8 saniye boyunca yavaşça nefesinizi verin.',
      'Şikayetiniz geçmez veya göğüs baskısı eşlik ederse hemen hemşireye bildiriniz.',
    ],
    videoSlides: [
      {
        timeLabel: 'Adım 1/3',
        heading: 'Şu An Güvendesiniz',
        subtitle: 'Omuzlarınızı gevşetin ve yalnızca nefes alışverişinize odaklanın.',
        imageUrl: '/images/yesil-alan.webp',
      },
      {
        timeLabel: 'Adım 2/3',
        heading: '4 Saniye Burnunuzdan Derin Nefes Alın',
        subtitle: 'Burnunuzdan 4 saniye boyunca sakin ve derin bir nefes çekin.',
        imageUrl: '/images/triyaj.webp',
      },
      {
        timeLabel: 'Adım 3/3',
        heading: '8 Saniyede Yavaşça Nefesinizi Bırakın',
        subtitle: 'Bir mumu üfler gibi 8 saniyede nefesinizi yavaşça verin.',
        imageUrl: '/images/acil-giris.webp',
      },
    ],
  },
];

export const DEFAULT_ALERTS: UrgentAlert[] = [
  {
    id: 'al-1',
    title: 'ÖNEMLİ ACİL SERVİS UYARISI',
    message:
      'Göğüs ağrısı, nefes darlığı, bilinç kaybı veya şiddetli kanama varsa sıra beklemeden doğrudan Kırmızı Alana geçiniz.',
    severity: 'critical',
    targetSlug: 'all',
    active: true,
    updatedAt: 'Canlı',
  },
];

interface PlatformState {
  guides: GuideItem[];
  alerts: UrgentAlert[];
  highLegibility: boolean;
  blindAssistMode: boolean;
}

interface AciloraContextValue extends PlatformState {
  toggleHighLegibility: () => void;
  toggleBlindAssistMode: () => void;
  enableBlindAssistMode: () => void;
  upsertGuide: (guide: GuideItem) => void;
  deleteGuide: (id: string) => void;
  addAlert: (alert: Omit<UrgentAlert, 'id' | 'updatedAt'>) => void;
  toggleAlertActive: (id: string) => void;
  deleteAlert: (id: string) => void;
  resetToDefaults: () => void;
}

const AciloraContext = createContext<AciloraContextValue | null>(null);

const LEGACY_VERBOSE_TITLES = new Set([
  'Acil Servis Ana Giriş — Tüm Süreç Rehberi',
  'Triyaj ve İlk Değerlendirme Bankosu',
  'Kırmızı Alan ve Resüsitasyon Girişi',
  'Sarı Alan Muayene, Kan Alma ve Müşahede',
  'Yeşil Alan Ayaktan Muayene Polikliniği',
  'Taburculuk, Epikriz ve Nöbetçi Eczane Rehberi',
  'İlk Yardım: Kalp Durması ve Kalp Masajı (CPR)',
  'İlk Yardım: Boğulma ve Heimlich Manevrası',
  'İlk Yardım: Şiddetli Kanama ve Yanık Müdahalesi',
]);

function enrichGuidesWithDefaults(items: GuideItem[]): GuideItem[] {
  const mapped = items.map((item) => {
    const def = DEFAULT_GUIDES.find((d) => d.slug === item.slug || d.id === item.id);
    if (!def) return item;
    const isUnmodifiedLegacyTitle = LEGACY_VERBOSE_TITLES.has(item.title);
    return {
      ...item,
      title: isUnmodifiedLegacyTitle ? def.title : item.title,
      locationLabel: isUnmodifiedLegacyTitle ? def.locationLabel : item.locationLabel,
      blindDirection: item.blindDirection ?? def.blindDirection,
      hasBreathingPacer: item.hasBreathingPacer ?? def.hasBreathingPacer,
    };
  });
  const panicDef = DEFAULT_GUIDES.find((d) => d.slug === 'kaygi-ve-panik');
  if (panicDef && !mapped.some((m) => m.slug === 'kaygi-ve-panik')) {
    mapped.push(panicDef);
  }
  return mapped;
}

function loadInitialState(): PlatformState {
  const sys = detectSystemAccessibilityPreference();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlatformState>;
      if (Array.isArray(parsed.guides)) {
        return {
          guides: enrichGuidesWithDefaults(parsed.guides),
          alerts: Array.isArray(parsed.alerts) ? parsed.alerts : DEFAULT_ALERTS,
          highLegibility: Boolean(parsed.highLegibility) || sys.prefersHighContrast,
          blindAssistMode:
            Boolean(parsed.blindAssistMode) || sys.prefersHighContrast || sys.isAutoVoiceUrl,
        };
      }
    }
  } catch {
    // Ignore storage read error
  }
  return {
    guides: DEFAULT_GUIDES,
    alerts: DEFAULT_ALERTS,
    highLegibility: sys.prefersHighContrast,
    blindAssistMode: sys.prefersHighContrast || sys.isAutoVoiceUrl,
  };
}

export const AciloraProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PlatformState>(loadInitialState);

  useEffect(() => {
    document.documentElement.dataset.legibility = state.highLegibility ? 'high' : 'normal';
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota error
    }
  }, [state]);

  // Listen for OS accessibility changes + VoiceOver/TalkBack synthetic activation clicks
  useEffect(() => {
    const contrastMq = window.matchMedia?.('(prefers-contrast: more)');
    const onContrastChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setState((prev) => ({ ...prev, highLegibility: true, blindAssistMode: true }));
      }
    };
    contrastMq?.addEventListener?.('change', onContrastChange);

    // Detect VoiceOver / TalkBack synthetic activation (click with detail === 0 without prior keyboard press)
    let recentKeyboard = false;
    const onKeyDown = () => {
      recentKeyboard = true;
      setTimeout(() => {
        recentKeyboard = false;
      }, 400);
    };
    const onClickCapture = (ev: MouseEvent) => {
      if (ev.detail === 0 && !recentKeyboard && !window.location.pathname.startsWith('/yonetim-paneli')) {
        setState((prev) => (prev.blindAssistMode ? prev : { ...prev, blindAssistMode: true }));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('click', onClickCapture, true);

    return () => {
      contrastMq?.removeEventListener?.('change', onContrastChange);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('click', onClickCapture, true);
    };
  }, []);

  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (ev) => {
        if (ev.data && ev.data.type === 'SYNC_STATE_V2') {
          setState(ev.data.payload);
        }
      };
    }
    return () => channel?.close();
  }, []);

  useEffect(() => {
    // Hydrate from server state so any phone scanning QR sees latest media & alerts
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.guides)) {
          setState((prev) => ({
            ...prev,
            guides: enrichGuidesWithDefaults(data.guides),
            alerts: Array.isArray(data.alerts) ? data.alerts : prev.alerts,
          }));
        }
      })
      .catch(() => {});
  }, []);

  const persistServerState = (next: PlatformState) => {
    fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guides: next.guides, alerts: next.alerts }),
    }).catch(() => {});
  };

  const broadcastUpdate = (updater: (prev: PlatformState) => PlatformState) => {
    setState((prev) => {
      const next = updater(prev);
      persistServerState(next);
      if ('BroadcastChannel' in window) {
        try {
          const ch = new BroadcastChannel(CHANNEL_NAME);
          ch.postMessage({ type: 'SYNC_STATE_V2', payload: next });
          ch.close();
        } catch {
          // Ignore channel error
        }
      }
      return next;
    });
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
      qrCodeLabel: sanitizeText(raw.qrCodeLabel).toUpperCase(),
      locationLabel: sanitizeText(raw.locationLabel),
      durationLabel: sanitizeText(raw.durationLabel),
      imageUrl: sanitizeMediaRef(raw.imageUrl) || '/images/acil-giris.webp',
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

  const resetToDefaults = () => {
    broadcastUpdate((prev) => ({
      guides: DEFAULT_GUIDES,
      alerts: DEFAULT_ALERTS,
      highLegibility: false,
      blindAssistMode: prev.blindAssistMode,
    }));
  };

  return (
    <AciloraContext.Provider
      value={{
        ...state,
        toggleHighLegibility,
        toggleBlindAssistMode,
        enableBlindAssistMode,
        upsertGuide,
        deleteGuide,
        addAlert,
        toggleAlertActive,
        deleteAlert,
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
