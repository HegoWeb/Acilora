# Acilora — Hastane Acil Servis ve İlk Yardım Sesli & Görüntülü QR Rehberi

**Acilora**, hastanelerin acil servis girişlerinde, koridorlarında ve muayene/müşahede bölümlerinde konumlandırılan dinamik karekod (QR) noktaları üzerinden hasta ve hasta yakınlarına uygulama indirmeden saniyeler içinde **sesli anlatım**, **altyazılı video rehber**, **adım adım yapılacaklar** ve **anlık acil uyarılar** sunan mobil öncelikli dijital sağlık platformudur.

## Temel Özellikler

- **Mobil Öncelikli Hasta Arayüzü:** QR okutulduğu anda kurulum gerektirmeden doğrudan ilgili bölümün videosunu, sesli anlatımını ve yazılı adımlarını açar.
- **Görme Engelli Tam Erişilebilirliği (Lighthouse 100/100):** Tek dokunuşla yüksek sesli Türkçe anlatım (`1.0x` ve `0.85x` hız seçenekleri), ekran okuyucu uyumlu canlı uyarı anonsları, tam metin dökümü ve `AA+ Büyük Yazı` modu.
- **İlk ve Acil Yardım Modülü:** Kalp masajı (110 BPM sesli ritim metronomlu CPR), Heimlich manevrası, kanama kontrolü ve yanık müdahalesi rehberleri.
- **Ayrı Adresli Kurumsal Yönetim Paneli (`/yonetim-paneli`):**
  - Ana hasta ekranından tamamen bağımsız, `scrypt` şifrelemeli ve `HttpOnly` oturum korumalı kurumsal giriş.
  - Bölüm/konu ekleme, düzenleme, silme ve her video için ayrı yazdırılabilir/indirilebilir QR kod üretimi.
  - Anlık kırmızı/sarı/bilgi hastane duyurularını tüm ekranlara veya belirli bölümlere canlı yayınlama.
- **Arka Plan Otomatik Medya Optimizasyonu:** Yüklenen tüm fotoğraflar arka planda otomatik `.webp` formatına dönüştürülür; videolar otomatik küçültülerek `HTTP 206` parça akışı veya harici CDN üzerinden sunulur.

## Kurulum ve Çalıştırma

```bash
# Bağımlılıkları yükleyin
npm install

# Geliştirme ortamını başlatın
npm run dev

# Üretim derlemesi alın ve sunucuyu başlatın
npm run build
npm start
```

Yapılandırma değişkenleri için `.env.example` dosyasını `.env` olarak kopyalayarak kurum bilgilerinizi tanımlayabilirsiniz.
