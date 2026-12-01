import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';

export const KvkkPage: React.FC = () => {
  useEffect(() => {
    document.title = 'KVKK Aydınlatma Metni — Acilora';
  }, []);

  return (
    <article className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <div className="border-b border-slate-200 pb-6 space-y-2">
        <span className="font-mono-label text-xs text-[#0D6E6E] font-bold flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4" />
          6698 SAYILI KVKK KAPSAMINDA BİLGİLENDİRME
        </span>
        <h1
          id="page-main-heading"
          tabIndex={-1}
          className="font-display text-3xl font-extrabold text-[#0B192C] outline-none"
        >
          Kişisel Verilerin Korunması ve Aydınlatma Metni
        </h1>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5 text-sm text-slate-700 leading-relaxed">
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0B192C]">1. Veri Sorumlusu Kimliği</h2>
          <p>
            6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) uyarınca veri sorumlusu
            sıfatıyla <strong>[ŞİRKET TAM UNVANI — Örn: Acilora Sağlık Teknolojileri A.Ş.]</strong>{' '}
            (MERSİS: <code>[MERSİS NO]</code>, KEP: <code>[KEP ADRESİ]</code>, E-posta:{' '}
            <code>kvkk@acilora.com</code>) olarak kişisel verilerinizin güvenliğine en üst düzeyde
            özen göstermekteyiz.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0B192C]">
            2. İşlenen Veriler ve Veri Minimizasyonu İlkesi
          </h2>
          <p>
            Acilora hasta yönlendirme QR ekranları; hasta veya hasta yakınlarından{' '}
            <strong>ad, soyad, T.C. kimlik numarası veya sağlık geçmişi talep etmeden</strong>{' '}
            anonim olarak sesli ve görüntülü bilgilendirme sunar. Yalnızca erişilebilirlik
            tercihiniz (büyük punto modu) ve çerez onay durumunuz cihazınızda yerel olarak saklanır.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold text-[#0B192C]">
            3. KVKK Madde 11 Kapsamındaki Haklarınız
          </h2>
          <p>
            KVKK’nın 11. maddesi uyarınca kişisel verilerinizin işlenip işlenmediğini öğrenme,
            düzeltilmesini veya silinmesini talep etme haklarınızı <code>kvkk@acilora.com</code>{' '}
            adresine yazılı olarak iletebilirsiniz.
          </p>
        </section>
      </div>
    </article>
  );
};

export const PrivacyPolicyPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Gizlilik Politikası — Acilora';
  }, []);

  return (
    <article className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <div className="border-b border-slate-200 pb-6 space-y-2">
        <span className="font-mono-label text-xs text-[#0D6E6E] font-bold flex items-center gap-1.5">
          <FileText className="w-4 h-4" />
          VERİ GÜVENLİĞİ VE GİZLİLİK İLKELERİ
        </span>
        <h1
          id="page-main-heading"
          tabIndex={-1}
          className="font-display text-3xl font-extrabold text-[#0B192C] outline-none"
        >
          Gizlilik Politikası (Privacy Policy)
        </h1>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4 text-sm text-slate-700 leading-relaxed">
        <h2 className="font-display text-lg font-bold text-[#0B192C]">
          Üçüncü Taraf İzleyici (Tracker) Bulunmaması
        </h2>
        <p>
          Acilora acil servis rehber sayfalarında açık rızanız olmaksızın hiçbir reklam pikseli,
          davranışsal profilleme veya üçüncü taraf oturum kayıt aracı çalıştırılmaz. Tüm iletişim
          HTTPS / TLS güvenlik standartları ve katı İçerik Güvenlik Politikası (CSP) başlıkları
          altında korunur.
        </p>
        <h2 className="font-display text-lg font-bold text-[#0B192C]">
          Uluslararası Uyumluluk (GDPR &amp; KVKK)
        </h2>
        <p>
          Platform mimarisi hem Türkiye 6698 sayılı KVKK hem de Avrupa Birliği Genel Veri Koruma
          Tüzüğü (GDPR) “Privacy by Design” (Tasarımdan İtibaren Gizlilik) prensiplerine uygun
          olarak yapılandırılmıştır.
        </p>
      </div>
    </article>
  );
};

export const CookiePolicyPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Çerez (Cookie) Politikası — Acilora';
  }, []);

  return (
    <article className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
      <div className="border-b border-slate-200 pb-6 space-y-2">
        <span className="font-mono-label text-xs text-[#0D6E6E] font-bold">
          ePRIVACY &amp; KVKK ÇEREZ ENVANTERİ
        </span>
        <h1
          id="page-main-heading"
          tabIndex={-1}
          className="font-display text-3xl font-extrabold text-[#0B192C] outline-none"
        >
          Çerez ve Yerel Depolama Politikası
        </h1>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4 text-sm text-slate-700">
        <p>
          Acilora üzerinde yalnızca platformun temel işlevlerini yerine getirmesi için zorunlu
          olan yerel depolama anahtarları kullanılmaktadır:
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[#0B192C]">
                <th className="py-2.5 pr-4 font-bold">Anahtar Adı</th>
                <th className="py-2.5 pr-4 font-bold">Kategori</th>
                <th className="py-2.5 pr-4 font-bold">Amaç</th>
                <th className="py-2.5 font-bold">Süre</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2.5 pr-4 font-mono">acilora_cookie_consent_v1</td>
                <td className="py-2.5 pr-4">Zorunlu</td>
                <td className="py-2.5 pr-4">Kullanıcının çerez tercih kararını saklar.</td>
                <td className="py-2.5">180 Gün</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-mono">acilora_platform_state_v1</td>
                <td className="py-2.5 pr-4">Zorunlu İşlevsel</td>
                <td className="py-2.5 pr-4">Büyük punto erişilebilirlik ve istasyon verisi.</td>
                <td className="py-2.5">Oturum / Kalıcı</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </article>
  );
};

export const NotFoundPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Sayfa Bulunamadı — Acilora';
  }, []);

  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-5">
      <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-slate-200 text-[#0B192C]">
        404 • İSTASYON BULUNAMADI
      </span>
      <h1 className="font-display text-3xl font-extrabold text-[#0B192C]">
        Aradığınız QR İstasyonu veya Sayfa Mevcut Değil
      </h1>
      <p className="text-sm text-slate-600">
        Lütfen acil servis girişindeki ana rehbere dönün veya doğrudan bölüm listesinden seçim yapın.
      </p>
      <div className="flex justify-center gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0D6E6E] px-5 py-3 text-sm font-bold text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Ana Giriş Rehberini Aç
        </Link>
      </div>
    </div>
  );
};
