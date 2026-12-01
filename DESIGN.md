# Acilora — Studio Design System & Brand Architecture (`DESIGN.md`)

## 1. Marka Konumlandırması & İsim Stratejisi
- **Marka Adı**: **Acilora** (`Acil` + `Ora` — Acil Servis & İlk Yardım Sesli/Görüntülü Rehber Ekosistemi)
- **Yatırım & Tescil Uygunluğu**: Türkçe özel karakter barındırmaz (`acilora.com`, `acilora.health`). Nice 09 (Mobil/Web Yazılım), 42 (SaaS/Bulut Sağlık Teknolojisi) ve 44 (Tıbbi Rehberlik) sınıflarında türetilmiş özgün kelime (*neologism*) yapısıyla hem Türkiye hem global pazarlarda ölçeklenebilir.
- **Logo Sembolü ("Ses & Pusula / Acoustic Wayfinding Beacon")**: Cenevre Sözleşmesi kapsamındaki tescil edilemez kızılhaç/kızılay sembollerinden tamamen bağımsız; dışta 4 yuvarlatılmış koridor/QR yönlendirme kadrajı, merkezde sesli anlatımı ve yaşam nabzını simgeleyen 3 dikey akustik bar ve sağ üstte canlı bildirim noktasından oluşur.

## 2. Yüzey ve Renk Hiyerarşisi (Swiss-Clinical Precision — WCAG AAA)
- **Zemin (Sterile Warm Alabaster)**: `#F6F8FA` — Hastane florasan aydınlatması altında ekran parlamasını (*glare*) kırar.
- **Yükseltilmiş Kart Yüzeyi**: `#FFFFFF` + `1px` yapısal çizgi (`#E2E8F0`).
- **Koyu Kurumsal / Gece Yüzeyi (Midnight Clinical Slate)**: `#0B192C` ve derin katman `#07111E`.
- **Tekil Ana Marka Vurgusu (Clinical Teal)**: `#0D6E6E` (Hover/Aktif: `#0F8A8A`, Açık Vurgu: `#CCFBF1`). Panik nabzını düşürür, medikal güven verir.
- **Evrensel Tıbbi Triyaj & Kritik Uyarı Renkleri** *(Yalnızca triyaj kodu ve admin acil uyarılarında kullanılır)*:
  - Kritik / Kırmızı Alan / Admin Acil Uyarı: `#DC2626`
  - Öncelikli / Sarı Alan / Dikkat: `#D97706`
  - Normal Akış / Yeşil Alan / Onay: `#059669`

## 3. Tipografi Sistemi (SIL Open Font License — Sıfır Telif Riski)
- **Display & Fiziksel Tabelalar**: `Plus Jakarta Sans` (`700–800`, `letter-spacing: -0.035em`, sıkı satır yüksekliği).
- **Arayüz, Video Altyazıları & Rehber Adımları**: `Inter` (`400–600`) + Yaşlı/Acil Yüksek Okunabilirlik Modunda tek tuşla devreye giren Braille Enstitüsü standardı `Atkinson Hyperlegible`.
- **QR İstasyon Kodları, Oda Numaraları & Zamanlayıcılar**: `JetBrains Mono` (`500`, `0.12em` büyük harf mikro etiketler).

## 4. Mekansal Kompozisyon & Hareket Kuralları
- **Çerçevesiz 3B Sahne Yasası**: Ana sayfa (Hero) sağ sahnesinde yer alan 3B WebGL Mekansal Yönlendirme Feneri (`Three.js`), hiçbir dikdörtgen kutu veya çerçeve içine hapsedilmeden doğrudan açık sahnede süzülür.
- **60/120 FPS Akış**: `Lenis` akıcı kaydırma ve `GSAP ScrollTrigger` senkronizasyonu, `prefers-reduced-motion: reduce` tam uyumu ve View Transitions API (`document.startViewTransition`) geçişleri.
