import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BellRing,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileAudio,
  FileVideo,
  FolderKanban,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Tags,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  useAcilora,
  type GuideCategory,
  type GuideItem,
  type TriageTone,
} from '@/store/aciloraStore';
import {
  uploadAudioSilently,
  uploadImageSilently,
  uploadVideoSilently,
} from '@/lib/cdnPipeline';
import { writeUrlToNfcTag } from '@/lib/blindAccessibility';
import {
  AccessibleModalDialog,
  useAccessibleFormValidation,
} from '@/components/ui/MotionPrimitives';
import { AciloraLogo } from '@/components/brand/AciloraLogo';
import { cn } from '@/lib/utils';

interface AdminUserProfile {
  email: string;
  name: string;
  role: string;
  usingDefaultPassword?: boolean;
}

interface AnalyticsSummary {
  totals: {
    homeViews: number;
    guideViews: number;
    nfcScans: number;
    voiceCommands: number;
    blindModeHits: number;
  };
  bySlug: Record<string, number>;
  byLang: Record<string, number>;
  byDay: Record<string, number>;
}

const STOCK_HOSPITAL_IMAGES = [
  { label: 'Acil Servis Ana Giriş', url: '/images/acil-giris.webp' },
  { label: 'Kayıt ve Triyaj Bankosu', url: '/images/kirmizi-alan.webp' },
  { label: 'Kritik Müdahale Hekimi', url: '/images/sari-alan.webp' },
  { label: 'Damar Yolu ve Kan Alma', url: '/images/ilk-yardim-kit.webp' },
  { label: 'Poliklinik Muayene Hekimi', url: '/images/triyaj.webp' },
  { label: 'Kalp ve İlk Yardım', url: '/images/radyoloji-lab.webp' },
  { label: 'İlk Yardım Uzmanı', url: '/images/yesil-alan.webp' },
  { label: 'Taburculuk ve İlaç', url: '/images/ilk-yardim-ilac.webp' },
];


interface QrModalTarget {
  title: string;
  locationLabel: string;
  directUrl: string;
  nfcAutoUrl: string;
  downloadFileName: string;
  isHome?: boolean;
}

const QrPreviewBox: React.FC<{
  slug?: string;
  targetUrl?: string;
  size?: number;
  alt?: string;
}> = ({ slug, targetUrl, size = 56, alt = 'QR Kod' }) => {
  const [qr, setQr] = useState('');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = targetUrl || `${origin}/rehber/${slug || ''}`;

  useEffect(() => {
    QRCode.toDataURL(url, {
      width: size * 2,
      margin: 1,
      color: { dark: '#0B192C', light: '#FFFFFF' },
    })
      .then(setQr)
      .catch(() => {});
  }, [url, size]);

  if (!qr) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded-lg bg-slate-100 shrink-0"
      />
    );
  }
  return (
    <img
      src={qr}
      alt="Acilora bölüm erişim QR kodu"
      aria-label={alt}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="rounded-lg border border-slate-200 bg-white shrink-0"
    />
  );
};

export const AdminPanelPage: React.FC = () => {
  const {
    guides,
    alerts,
    categories,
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
  } = useAcilora();

  const categoryLabel = (key: string) =>
    categories.find((c) => c.key === key)?.title || 'Kategorisiz';

  // Enterprise server-verified session state
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [adminUser, setAdminUser] = useState<AdminUserProfile | null>(null);

  // Login Form state
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Sidebar section state
  const [section, setSection] = useState<
    'list' | 'editor' | 'alerts' | 'categories' | 'qrcodes' | 'analytics' | 'security'
  >('list');
  const [analyticsData, setAnalyticsData] = useState<AnalyticsSummary | null>(null);
  const [analyticsBusy, setAnalyticsBusy] = useState(false);
  const [backupMessage, setBackupMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [cleanupMessage, setCleanupMessage] = useState('');
  const [cleanupBusy, setCleanupBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GuideCategory>('all');
  const [toastMsg, setToastMsg] = useState('');

  // Category management state
  const [newCategoryTitle, setNewCategoryTitle] = useState('');
  const [editingCatKey, setEditingCatKey] = useState<string | null>(null);
  const [editingCatTitle, setEditingCatTitle] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [inlineNewCat, setInlineNewCat] = useState<string | null>(null);

  // Content Editor state
  const [editingGuide, setEditingGuide] = useState<GuideItem | null>(null);
  const [isNewItem, setIsNewItem] = useState(false);
  const [stepsText, setStepsText] = useState('');
  const [neverText, setNeverText] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  // Delete confirmation modal state
  const [guideToDelete, setGuideToDelete] = useState<GuideItem | null>(null);

  // QR & NFC Print/Download modal state
  const [qrModalTarget, setQrModalTarget] = useState<QrModalTarget | null>(null);
  const [highResQr, setHighResQr] = useState('');
  const [tactilePlacardMode, setTactilePlacardMode] = useState(true);
  const [nfcFeedback, setNfcFeedback] = useState('');

  const openGuideQrModal = (g: GuideItem) => {
    const origin = window.location.origin;
    setNfcFeedback('');
    setQrModalTarget({
      title: g.title,
      locationLabel: g.locationLabel,
      directUrl: `${origin}/rehber/${g.slug}`,
      nfcAutoUrl: `${origin}/rehber/${g.slug}?oto=1`,
      downloadFileName: `${g.slug}-qr.png`,
    });
  };

  const openHomeQrModal = () => {
    const origin = window.location.origin;
    setNfcFeedback('');
    setQrModalTarget({
      title: 'Acilora Ana Sayfa — Tüm Rehberler',
      locationLabel: 'Genel Giriş • Tüm Bölüm ve Videolar',
      directUrl: `${origin}/`,
      nfcAutoUrl: `${origin}/?oto=1`,
      downloadFileName: 'acilora-anasayfa-qr.png',
      isHome: true,
    });
  };

  // Alert Form state
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertSeverity, setAlertSeverity] = useState<'critical' | 'warning' | 'info'>('critical');
  const [alertTarget, setAlertTarget] = useState<string>('all');

  // Account Security / Change Password Form state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdMessage, setPwdMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const loginFormRef = useRef<HTMLFormElement>(null);
  const alertFormRef = useRef<HTMLFormElement>(null);
  useAccessibleFormValidation(loginFormRef);
  useAccessibleFormValidation(alertFormRef);

  useEffect(() => {
    document.title = 'Kurumsal Yönetim Girişi — Acilora';
    const prevLegibility = document.documentElement.dataset.legibility;
    document.documentElement.dataset.legibility = 'normal';

    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.user) {
          setAdminUser(data.user);
          setNewEmail(data.user.email);
          document.title = 'Yönetim Paneli — Acilora';
        }
      })
      .catch(() => {})
      .finally(() => setCheckingAuth(false));

    return () => {
      if (prevLegibility) {
        document.documentElement.dataset.legibility = prevLegibility;
      }
    };
  }, []);

  // Server rejected a write/upload because the session is gone: send admin back to login
  // without losing what they were editing (form state stays in this component).
  useEffect(() => {
    const onExpired = () => {
      setAdminUser(null);
      setIsUploading(false);
      setAuthError(
        'Oturum süreniz doldu. Lütfen tekrar giriş yapın; yaptığınız değişiklikler kaybolmadı.'
      );
      document.title = 'Kurumsal Yönetim Girişi — Acilora';
    };
    window.addEventListener('acilora:session-expired', onExpired);
    return () => window.removeEventListener('acilora:session-expired', onExpired);
  }, []);

  useEffect(() => {
    if (!qrModalTarget) return;
    QRCode.toDataURL(qrModalTarget.directUrl, {
      width: 600,
      margin: 2,
      color: { dark: '#0B192C', light: '#FFFFFF' },
    })
      .then(setHighResQr)
      .catch(() => {});
  }, [qrModalTarget]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  const filteredGuides = useMemo(() => {
    return guides.filter((g) => {
      const matchCat = categoryFilter === 'all' || g.category === categoryFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.locationLabel.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [guides, categoryFilter, searchQuery]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoginBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
          remember: rememberMe,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.authenticated) {
        setAuthError(data.error || 'Kurumsal e-posta adresi veya parola doğrulanamadı.');
        return;
      }
      setAdminUser(data.user);
      setNewEmail(data.user.email);
      setPasswordInput('');
      document.title = 'Yönetim Paneli — Acilora';
      retryPendingSync();
    } catch {
      setAuthError('Sunucu ile güvenli bağlantı kurulamadı.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } catch {
      // Ignore network error
    }
    setAdminUser(null);
    setPasswordInput('');
    document.title = 'Kurumsal Yönetim Girişi — Acilora';
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdMessage(null);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          currentPassword: currentPwd,
          newEmail: newEmail.trim(),
          newPassword: newPwd,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPwdMessage({ ok: false, text: data.error || 'Güncelleme başarısız oldu.' });
        return;
      }
      setAdminUser(data.user);
      setCurrentPwd('');
      setNewPwd('');
      setPwdMessage({ ok: true, text: 'Kurumsal giriş bilgileriniz başarıyla güncellendi.' });
    } catch {
      setPwdMessage({ ok: false, text: 'Bağlantı hatası oluştu.' });
    }
  };

  const loadAnalytics = async () => {
    setAnalyticsBusy(true);
    try {
      const res = await fetch('/api/admin/analytics', { credentials: 'same-origin' });
      if (res.status === 401) {
        window.dispatchEvent(new CustomEvent('acilora:session-expired'));
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as AnalyticsSummary;
        setAnalyticsData(data);
      }
    } finally {
      setAnalyticsBusy(false);
    }
  };

  const resetAnalytics = async () => {
    setAnalyticsBusy(true);
    try {
      const res = await fetch('/api/admin/analytics/reset', {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        window.dispatchEvent(new CustomEvent('acilora:session-expired'));
        return;
      }
      const data = await res.json();
      if (res.ok && data.analytics) {
        setAnalyticsData(data.analytics);
        showToast('Anonim kullanım sayaçları sıfırlandı.');
      }
    } finally {
      setAnalyticsBusy(false);
    }
  };

  const handleBackupDownload = () => {
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        guides,
        alerts,
        categories,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acilora-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage({ ok: true, text: 'Tüm içerik ve kategoriler JSON yedeği olarak indirildi.' });
  };

  const handleRestoreJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = importPlatformState(parsed);
      setBackupMessage({ ok: res.ok, text: res.message });
      if (res.ok) showToast(res.message);
    } catch {
      setBackupMessage({ ok: false, text: 'JSON yedek dosyası okunamadı.' });
    }
  };

  const handleOrphanMediaCleanup = async () => {
    setCleanupBusy(true);
    setCleanupMessage('');
    try {
      const res = await fetch('/api/admin/cleanup-media', {
        method: 'POST',
        credentials: 'same-origin',
      });
      if (res.status === 401) {
        window.dispatchEvent(new CustomEvent('acilora:session-expired'));
        return;
      }
      const data = await res.json();
      if (res.ok) {
        const mb = ((Number(data.freedBytes) || 0) / (1024 * 1024)).toFixed(2);
        setCleanupMessage(
          `Temizlik tamamlandı: ${Number(data.removedCount) || 0} kullanılmayan dosya silindi (${mb} MB boşaltıldı).`
        );
      } else {
        setCleanupMessage(data.error || 'Medya temizliği yapılamadı.');
      }
    } catch {
      setCleanupMessage('Sunucu ile bağlantı kurulamadı.');
    } finally {
      setCleanupBusy(false);
    }
  };

  const openCreateForm = () => {
    const num = guides.length + 1;
    const fresh: GuideItem = {
      id: `g-${Date.now()}`,
      slug: `bolum-${Date.now().toString().slice(-5)}`,
      shortLabel: '',
      qrCodeLabel: `QR-${String(num).padStart(3, '0')}`,
      category: categories[0]?.key || 'acil-surec',
      triageTone: 'teal',
      title: '',
      locationLabel: '',
      durationLabel: '01:00',
      imageUrl: '/images/posters/triyaj-renkli-alanlar.webp',
      imageAlt: 'Bölüm görseli',
      videoUrl: '',
      audioUrl: '',
      summary: '',
      blindDirection: '',
      audioScript: '',
      steps: [],
      importantWarning: '',
      neverDoList: [],
      videoSlides: [],
    };
    setEditingGuide(fresh);
    setIsNewItem(true);
    setStepsText('');
    setNeverText('');
    setUploadStatus('');
    setSection('editor');
  };

  const openEditForm = (item: GuideItem) => {
    setEditingGuide({ ...item });
    setIsNewItem(false);
    setStepsText(item.steps.join('\n'));
    setNeverText((item.neverDoList || []).join('\n'));
    setUploadStatus('');
    setSection('editor');
  };

  const onSelectVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingGuide) return;
    setIsUploading(true);
    setUploadStatus('Video yükleniyor...');
    try {
      const res = await uploadVideoSilently(file, (msg) => setUploadStatus(msg));
      setEditingGuide((prev) => (prev ? { ...prev, videoUrl: res.url } : prev));
      setUploadStatus(`Video yüklendi: ${file.name}`);
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : 'Video yüklenemedi.');
    } finally {
      setIsUploading(false);
    }
  };

  const onSelectAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingGuide) return;
    setIsUploading(true);
    setUploadStatus('Ses dosyası yükleniyor...');
    try {
      const res = await uploadAudioSilently(file, (msg) => setUploadStatus(msg));
      setEditingGuide((prev) => (prev ? { ...prev, audioUrl: res.url } : prev));
      setUploadStatus(`Ses dosyası yüklendi: ${file.name}`);
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : 'Ses yüklenemedi.');
    } finally {
      setIsUploading(false);
    }
  };

  const onSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingGuide) return;
    setIsUploading(true);
    setUploadStatus('Görsel yükleniyor...');
    try {
      const res = await uploadImageSilently(file, (msg) => setUploadStatus(msg));
      setEditingGuide((prev) => (prev ? { ...prev, imageUrl: res.url } : prev));
      setUploadStatus(`Görsel yüklendi: ${file.name}`);
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : 'Görsel yüklenemedi.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveContent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGuide || isUploading) return;

    const autoSlug =
      (isNewItem ? editingGuide.title : editingGuide.slug)
        .toLowerCase()
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ı/g, 'i')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || `icerik-${Date.now()}`;

    const parsedSteps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    upsertGuide({
      ...editingGuide,
      slug: autoSlug,
      shortLabel: editingGuide.shortLabel?.trim() || editingGuide.title,
      imageAlt: editingGuide.title,
      steps: parsedSteps,
      neverDoList: neverText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      videoSlides:
        editingGuide.videoSlides.length > 0
          ? editingGuide.videoSlides
          : [
              {
                timeLabel: editingGuide.locationLabel || 'Rehber',
                heading: editingGuide.title,
                subtitle: editingGuide.summary,
                imageUrl: editingGuide.imageUrl,
              },
            ],
    });

    setEditingGuide(null);
    setSection('list');
    showToast(isNewItem ? 'Yeni içerik eklendi ve QR kodu oluşturuldu.' : 'İçerik güncellendi.');
  };

  const confirmDelete = () => {
    if (!guideToDelete) return;
    deleteGuide(guideToDelete.id);
    setGuideToDelete(null);
    showToast('İçerik silindi.');
  };

  const handlePublishAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!alertTitle.trim() || !alertMessage.trim()) return;
    addAlert({
      title: alertTitle,
      message: alertMessage,
      severity: alertSeverity,
      targetSlug: alertTarget,
      active: true,
    });
    setAlertTitle('');
    setAlertMessage('');
    showToast('Önemli uyarı yayınlandı.');
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#0B192C] flex items-center justify-center text-slate-300 text-sm font-medium">
        Güvenli oturum doğrulanıyor...
      </div>
    );
  }

  /* 1. ENTERPRISE CORPORATE LOGIN SCREEN */
  if (!adminUser) {
    return (
      <div className="min-h-screen bg-[#F6F8FA] grid grid-cols-1 lg:grid-cols-12">
        {/* Left Institutional Security & Hospital Visual Panel */}
        <div className="hidden lg:flex lg:col-span-6 relative bg-[#0B192C] text-white p-12 flex-col justify-between overflow-hidden">
          <img
            src="/images/acil-giris.webp"
            alt="Acilora hastane acil servis kurumsal giriş arka plan görseli"
            aria-hidden="true"
            width={960}
            height={540}
            className="absolute inset-0 w-full h-full object-cover opacity-22 mix-blend-luminosity"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#0B192C] via-[#0B192C]/92 to-[#0D6E6E]/50"
          />

          <div className="relative z-10">
            <AciloraLogo variant="inverse" size="md" showTagline />
          </div>

          <div className="relative z-10 max-w-lg space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1 text-xs font-semibold text-[#5EEAD4]">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              KURUMSAL SAĞLIK YÖNETİM PORTALI
            </span>
            <h2 className="font-display text-3xl xl:text-4xl font-extrabold leading-tight">
              Acil Servis Bilgilendirme, Sesli Rehber ve Uyarı Yönetim Merkezi
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Hastane acil servis giriş, triyaj, müşahede ve ilk yardım noktalarındaki karekod
              içeriklerini, videoları ve anlık hasta duyurularını tek merkezden güvenli biçimde
              yönetin.
            </p>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-6 text-xs text-slate-400">
            <span>Yalnızca Yetkili Sağlık Kurumu Personeli</span>
            <span>Şifreli Oturum Koruması</span>
          </div>
        </div>

        {/* Right Clean Authentication Form */}
        <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12 bg-white">
          <div className="w-full max-w-md space-y-8">
            <div className="space-y-3">
              <div className="lg:hidden pb-2">
                <AciloraLogo variant="primary" size="md" />
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                <Lock className="w-3.5 h-3.5 text-[#0D6E6E]" aria-hidden="true" />
                Yetkili Personel Oturumu
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B192C]">
                Yönetim Paneline Giriş
              </h1>
              <p className="text-sm text-slate-600">
                Devam etmek için kurumsal e-posta adresinizi ve parolanızı giriniz.
              </p>
            </div>

            <form ref={loginFormRef} onSubmit={handleLogin} className="space-y-5">
              {/* Corporate Email */}
              <div className="acilora-field space-y-1.5">
                <label htmlFor="corp-email" className="block text-xs font-bold text-[#0B192C]">
                  Kurumsal E-Posta Adresi
                </label>
                <span id="email-hint" className="block text-xs text-slate-500">
                  Kurum tarafından tanımlanan yönetici e-posta adresi
                </span>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="corp-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="username"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    aria-describedby="email-hint"
                    data-error="email-error"
                    placeholder="ad.soyad@hastane.com"
                    className="w-full h-12 rounded-xl border border-slate-300 bg-[#F6F8FA] focus:bg-white pl-10 pr-4 text-sm text-[#0B192C] outline-none focus:border-[#0D6E6E] transition-colors"
                  />
                </div>
                <div id="email-error" className="field-error-msg text-xs text-[#B91C1C] font-semibold pt-1">
                  Lütfen geçerli bir kurumsal e-posta adresi giriniz.
                </div>
              </div>

              {/* Password with Visibility Toggle */}
              <div className="acilora-field space-y-1.5">
                <label htmlFor="corp-password" className="block text-xs font-bold text-[#0B192C]">
                  Parola
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="corp-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    data-error="pwd-error"
                    placeholder="••••••••••••"
                    className="w-full h-12 rounded-xl border border-slate-300 bg-[#F6F8FA] focus:bg-white pl-10 pr-11 text-sm text-[#0B192C] outline-none focus:border-[#0D6E6E] transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Parolayı gizle' : 'Parolayı göster'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-200/70 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div id="pwd-error" className="field-error-msg text-xs text-[#B91C1C] font-semibold pt-1">
                  Parolanız en az 8 karakter olmalıdır.
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#0D6E6E]"
                  />
                  Bu iş istasyonunda oturumu açık tut
                </label>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-[#B91C1C] flex items-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="w-full h-12 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] disabled:opacity-60 px-6 text-sm font-bold text-white shadow-xs transition-colors cursor-pointer"
              >
                {loginBusy ? 'Doğrulanıyor...' : 'Güvenli Giriş Yap'}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500 leading-relaxed">
              Yetki tanımlama veya parola sıfırlama işlemleri için hastane bilgi işlem (BİM / IT)
              biriminizle iletişime geçiniz.
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* 2. FULL LEFT-SIDEBAR CMS DASHBOARD */
  return (
    <div className="min-h-screen bg-slate-100 text-[#0B192C] flex flex-col lg:flex-row">
      {/* Left Sidebar */}
      <aside className="w-full lg:w-64 bg-[#0B192C] text-white shrink-0 flex flex-col justify-between print:hidden">
        <div className="p-5 space-y-6">
          <div className="border-b border-white/10 pb-4 space-y-3">
            <div className="flex items-center justify-between">
              <AciloraLogo variant="inverse" size="sm" />
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/10 text-[#5EEAD4]">
                YÖNETİM
              </span>
            </div>
            <div className="rounded-xl bg-white/6 px-3 py-2.5 text-xs">
              <div className="font-bold text-white truncate">{adminUser.name}</div>
              <div className="text-slate-400 truncate mt-0.5">{adminUser.email}</div>
            </div>
          </div>

          <nav aria-label="Yönetim Menüsü" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => setSection('list')}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer',
                section === 'list'
                  ? 'bg-[#0D6E6E] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              )}
            >
              <FolderKanban className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">İçerikler ({guides.length})</span>
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer',
                section === 'editor' && isNewItem
                  ? 'bg-[#0D6E6E] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              )}
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Yeni İçerik Ekle</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCategoryError('');
                setSection('categories');
              }}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer',
                section === 'categories'
                  ? 'bg-[#0D6E6E] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              )}
            >
              <Tags className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Kategoriler ({categories.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('alerts')}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer',
                section === 'alerts'
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              )}
            >
              <BellRing className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Önemli Uyarılar ({alerts.filter((a) => a.active).length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSection('qrcodes')}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer',
                section === 'qrcodes'
                  ? 'bg-[#0D6E6E] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              )}
            >
              <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">QR &amp; NFC Etiketleri</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('analytics');
                loadAnalytics();
              }}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer',
                section === 'analytics'
                  ? 'bg-[#0D6E6E] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              )}
            >
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">İstatistikler</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPwdMessage(null);
                setSection('security');
              }}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-left transition-colors cursor-pointer',
                section === 'security'
                  ? 'bg-[#0D6E6E] text-white'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              )}
            >
              <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Hesap &amp; Parola</span>
            </button>
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 flex lg:flex-col gap-2">
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Hasta Ekranını Gör <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Güvenli Çıkış
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-6">
        {toastMsg && (
          <div
            role="status"
            className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-[#065F46] flex items-center gap-2 shadow-2xs"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {toastMsg}
          </div>
        )}

        {/* VIEW 1: CONTENT MANAGEMENT LIST */}
        {section === 'list' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#0B192C]">
                  Bölüm İçerikleri, Videolar ve Sesli Anlatımlar
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Tüm acil servis bölümlerini ve ilk yardım konularını buradan ekleyebilir, düzenleyebilir veya silebilirsiniz.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateForm}
                className="h-11 inline-flex items-center gap-2 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] px-5 text-sm font-bold text-white shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Yeni İçerik Ekle
              </button>
            </div>

            {/* Search & Category Filter Bar */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Başlık veya bölüm ara..."
                  aria-label="İçerik ara"
                  className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none focus:border-[#0D6E6E] focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'all', label: 'Tümü' },
                  ...categories.map((c) => ({ key: c.key, label: c.title })),
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setCategoryFilter(f.key as 'all' | GuideCategory)}
                    className={cn(
                      'h-10 rounded-xl px-3.5 text-xs font-bold transition-colors cursor-pointer',
                      categoryFilter === f.key
                        ? 'bg-[#0B192C] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredGuides.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
                <p className="text-base font-bold text-[#0B192C]">
                  Kayıtlı içerik bulunamadı.
                </p>
                <p className="text-sm text-slate-500">
                  Yeni bir acil servis bölümü veya ilk yardım videosu eklemek için aşağıdaki butonu kullanın.
                </p>
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0D6E6E] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  İlk İçeriği Ekle
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-200">
                {filteredGuides.map((g) => (
                  <div
                    key={g.id}
                    className="p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <img
                        src={g.imageUrl}
                        alt="Acilora rehber içerik kapak önizlemesi"
                        aria-label={g.title}
                        width={80}
                        height={52}
                        className="w-20 h-[52px] rounded-lg object-cover bg-slate-200 shrink-0 hidden sm:block"
                      />
                      <QrPreviewBox slug={g.slug} size={52} />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              'rounded-md px-2 py-0.5 text-[11px] font-bold',
                              g.category === 'acil-durumlar'
                                ? 'bg-red-50 text-[#B91C1C]'
                                : g.category === 'acil-surec'
                                ? 'bg-teal-50 text-[#0D6E6E]'
                                : 'bg-slate-100 text-slate-700'
                            )}
                          >
                            {categoryLabel(g.category)}
                          </span>
                          {g.videoUrl && (
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#065F46]">
                              Video Yüklü
                            </span>
                          )}
                          {g.audioUrl && (
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                              Ses Kaydı Yüklü
                            </span>
                          )}
                        </div>
                        <h2 className="font-display text-base font-bold text-[#0B192C] truncate">
                          {g.title}
                        </h2>
                        <p className="text-xs text-slate-500 truncate">{g.locationLabel}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!searchQuery.trim() && (() => {
                        const siblings = guides.filter((x) => x.category === g.category);
                        const pos = siblings.findIndex((x) => x.id === g.id);
                        return (
                          <>
                            <button
                              type="button"
                              aria-label={`${g.title} yukarı taşı`}
                              disabled={pos <= 0}
                              onClick={() => moveGuide(g.id, -1)}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`${g.title} aşağı taşı`}
                              disabled={pos < 0 || pos >= siblings.length - 1}
                              onClick={() => moveGuide(g.id, 1)}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 text-slate-700 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => openGuideQrModal(g)}
                        className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-[#0B192C] cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#0D6E6E]" aria-hidden="true" />
                        QR &amp; NFC
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditForm(g)}
                        className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] hover:bg-[#0F8A8A] px-3.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        Düzenle
                      </button>

                      <button
                        type="button"
                        onClick={() => setGuideToDelete(g)}
                        className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-3 text-xs font-bold text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Sil
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: ADD / EDIT CONTENT FORM */}
        {section === 'editor' && editingGuide && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditingGuide(null);
                  setSection('list');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-[#0B192C] hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                İçerik Listesine Dön
              </button>
              <span className="text-xs font-semibold text-slate-500">
                {isNewItem ? 'Yeni Kayıt Oluşturuluyor' : 'Mevcut Kayıt Düzenleniyor'}
              </span>
            </div>

            <form
              onSubmit={handleSaveContent}
              className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6 shadow-xs"
            >
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B192C] border-b border-slate-100 pb-4">
                {isNewItem ? 'Yeni Bölüm / İlk Yardım İçeriği Ekle' : `İçeriği Düzenle: ${editingGuide.title}`}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="f-title" className="block text-xs font-bold text-[#0B192C]">
                    Video / Konu Tam Başlığı *
                  </label>
                  <input
                    id="f-title"
                    type="text"
                    required
                    placeholder="Örn: Kalp Krizi Belirtileri ve Acil Müdahale"
                    value={editingGuide.title}
                    onChange={(e) =>
                      setEditingGuide({ ...editingGuide, title: e.target.value })
                    }
                    className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="f-short" className="block text-xs font-bold text-[#0B192C]">
                    Kısa Buton İsmi *
                  </label>
                  <input
                    id="f-short"
                    type="text"
                    required
                    placeholder="Örn: Kalp Krizi"
                    value={editingGuide.shortLabel || ''}
                    onChange={(e) =>
                      setEditingGuide({ ...editingGuide, shortLabel: e.target.value })
                    }
                    className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="f-loc" className="block text-xs font-bold text-[#0B192C]">
                  Bölüm / Alt Açıklama Etiketi *
                </label>
                <input
                  id="f-loc"
                  type="text"
                  required
                  placeholder="Örn: Kırmızı Alan • Kritik Acil"
                  value={editingGuide.locationLabel}
                  onChange={(e) =>
                    setEditingGuide({ ...editingGuide, locationLabel: e.target.value })
                  }
                  className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="f-cat" className="block text-xs font-bold text-[#0B192C]">
                    Kategori
                  </label>
                  {inlineNewCat === null ? (
                    <div className="flex gap-2">
                      <select
                        id="f-cat"
                        value={editingGuide.category}
                        onChange={(e) =>
                          setEditingGuide({
                            ...editingGuide,
                            category: e.target.value,
                          })
                        }
                        className="flex-1 min-w-0 h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.title}
                          </option>
                        ))}
                        {!categories.some((c) => c.key === editingGuide.category) && (
                          <option value={editingGuide.category}>Kategorisiz</option>
                        )}
                      </select>
                      <button
                        type="button"
                        onClick={() => setInlineNewCat('')}
                        className="h-11 shrink-0 inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-[#0D6E6E] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        Yeni
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        id="f-cat"
                        type="text"
                        autoFocus
                        maxLength={80}
                        placeholder="Yeni kategori adı (Örn: Çocuk Acil)"
                        value={inlineNewCat}
                        onChange={(e) => setInlineNewCat(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const key = addCategory(inlineNewCat);
                            if (key) {
                              setEditingGuide({ ...editingGuide, category: key });
                              setInlineNewCat(null);
                            }
                          } else if (e.key === 'Escape') {
                            setInlineNewCat(null);
                          }
                        }}
                        className="flex-1 min-w-0 h-11 rounded-xl border border-[#0D6E6E] px-3.5 text-sm"
                      />
                      <button
                        type="button"
                        aria-label="Kategoriyi oluştur"
                        onClick={() => {
                          const key = addCategory(inlineNewCat);
                          if (key) {
                            setEditingGuide({ ...editingGuide, category: key });
                            setInlineNewCat(null);
                          }
                        }}
                        className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl bg-[#0D6E6E] text-white cursor-pointer"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Vazgeç"
                        onClick={() => setInlineNewCat(null)}
                        className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-xl border border-slate-300 text-slate-600 cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="f-tone" className="block text-xs font-bold text-[#0B192C]">
                    Alan Renk Kodu
                  </label>
                  <select
                    id="f-tone"
                    value={editingGuide.triageTone}
                    onChange={(e) =>
                      setEditingGuide({
                        ...editingGuide,
                        triageTone: e.target.value as TriageTone,
                      })
                    }
                    className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                  >
                    <option value="teal">Standart Bölüm / Triyaj</option>
                    <option value="red">Kırmızı Alan / Hayati Öncelik</option>
                    <option value="amber">Sarı Alan / Müşahede</option>
                    <option value="green">Yeşil Alan / Poliklinik</option>
                    <option value="overview">Ana Giriş</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                <h2 className="font-display text-sm font-bold text-[#0B192C]">
                  Video, Ses Kaydı ve Görsel Yükleme
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                    <label
                      htmlFor="up-vid"
                      className="flex items-center gap-1.5 text-xs font-bold text-[#0B192C]"
                    >
                      <FileVideo className="w-4 h-4 text-[#0D6E6E]" aria-hidden="true" />
                      Video Dosyası Seç
                    </label>
                    <input
                      id="up-vid"
                      type="file"
                      accept="video/*"
                      onChange={onSelectVideo}
                      className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-[#0D6E6E] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white cursor-pointer"
                    />
                    {editingGuide.videoUrl && (
                      <div className="flex items-center justify-between text-xs text-[#065F46] font-semibold pt-1">
                        <span>✓ Video eklendi</span>
                        <button
                          type="button"
                          onClick={() => setEditingGuide({ ...editingGuide, videoUrl: '' })}
                          className="text-[#B91C1C] hover:underline cursor-pointer"
                        >
                          Kaldır
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                    <label
                      htmlFor="up-aud"
                      className="flex items-center gap-1.5 text-xs font-bold text-[#0B192C]"
                    >
                      <FileAudio className="w-4 h-4 text-[#0D6E6E]" aria-hidden="true" />
                      Ses Kaydı Seç (İsteğe Bağlı)
                    </label>
                    <input
                      id="up-aud"
                      type="file"
                      accept="audio/*"
                      onChange={onSelectAudio}
                      className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-[#0B192C] file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white cursor-pointer"
                    />
                    <p className="text-[11px] text-slate-500">
                      Ses dosyası yüklemezseniz aşağıdaki metin otomatik sesli okunur.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                    <label
                      htmlFor="up-img"
                      className="flex items-center gap-1.5 text-xs font-bold text-[#0B192C]"
                    >
                      <ImageIcon className="w-4 h-4 text-[#0D6E6E]" aria-hidden="true" />
                      Kapak Fotoğrafı Seç
                    </label>
                    <input
                      id="up-img"
                      type="file"
                      accept="image/*"
                      onChange={onSelectImage}
                      className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-[#0B192C] cursor-pointer"
                    />
                    <select
                      aria-label="Hazır hastane görseli seç"
                      value={
                        STOCK_HOSPITAL_IMAGES.some((s) => s.url === editingGuide.imageUrl)
                          ? editingGuide.imageUrl
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) {
                          setEditingGuide({ ...editingGuide, imageUrl: e.target.value });
                        }
                      }}
                      className="w-full h-8 rounded-lg border border-slate-200 px-2 text-xs bg-white"
                    >
                      <option value="">Veya hazır görsel seçin...</option>
                      {STOCK_HOSPITAL_IMAGES.map((img) => (
                        <option key={img.url} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {uploadStatus && (
                  <p className="text-xs font-bold text-[#0D6E6E]">{uploadStatus}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="f-sum" className="block text-xs font-bold text-[#0B192C]">
                  Kısa Açıklama *
                </label>
                <textarea
                  id="f-sum"
                  rows={2}
                  required
                  placeholder="Hastanın ekranda ilk göreceği kısa özet açıklama..."
                  value={editingGuide.summary}
                  onChange={(e) =>
                    setEditingGuide({ ...editingGuide, summary: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="f-blind-dir" className="flex items-center gap-1.5 text-xs font-bold text-[#0D6E6E]">
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  Görme Engelli Yön Tarifi — Saat Yönü ve Adım Sayısı (İsteğe Bağlı)
                </label>
                <input
                  id="f-blind-dir"
                  type="text"
                  placeholder="Örn: Giriş kapısından saat 12 yönünde düz 10 adım ilerleyiniz, karşınızda Kayıt Bankosu yer alır."
                  value={editingGuide.blindDirection || ''}
                  onChange={(e) =>
                    setEditingGuide({ ...editingGuide, blindDirection: e.target.value })
                  }
                  className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                />
                <p className="text-[11px] text-slate-500">
                  Görme engelli hastalar için sesli anlatımda ilk sırada okunur.
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="f-script" className="block text-xs font-bold text-[#0B192C]">
                  Sesli Okunacak Anlatım Metni *
                </label>
                <textarea
                  id="f-script"
                  rows={4}
                  required
                  placeholder="Görme engelli hastalar ve sesli dinleme butonu için okunacak detaylı anlatım..."
                  value={editingGuide.audioScript}
                  onChange={(e) =>
                    setEditingGuide({ ...editingGuide, audioScript: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="f-steps" className="block text-xs font-bold text-[#0B192C]">
                    Adım Adım Yapılacaklar (Her satıra 1 madde yazın) *
                  </label>
                  <textarea
                    id="f-steps"
                    rows={4}
                    required
                    placeholder={'Kimliğinizi hazırlayınız.\nSıra ekranını takip ediniz.'}
                    value={stepsText}
                    onChange={(e) => setStepsText(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="f-never" className="block text-xs font-bold text-[#B91C1C]">
                    Önemli Uyarı / Yapılmaması Gerekenler (İsteğe bağlı)
                  </label>
                  <textarea
                    id="f-never"
                    rows={4}
                    placeholder="Örn: Doktor onayı olmadan su içmeyiniz."
                    value={neverText}
                    onChange={(e) => setNeverText(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setEditingGuide(null);
                    setSection('list');
                  }}
                  className="h-11 rounded-xl border border-slate-300 px-5 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={isUploading}
                  className="h-11 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] disabled:opacity-50 px-6 text-sm font-bold text-white cursor-pointer"
                >
                  {isUploading ? 'Dosya Yükleniyor...' : 'Kaydet ve Yayınla'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW: CATEGORY MANAGEMENT */}
        {section === 'categories' && (
          <div className="space-y-6 max-w-3xl">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B192C]">
                Kategoriler
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Hasta ekranındaki başlık gruplarını (örn. &ldquo;Acil Servis Süreci&rdquo;) buradan
                ekleyebilir, yeniden adlandırabilir ve sıralayabilirsiniz.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCategoryError('');
                const title = newCategoryTitle.trim();
                if (!title) return;
                const exists = categories.some(
                  (c) => c.title.toLocaleLowerCase('tr-TR') === title.toLocaleLowerCase('tr-TR')
                );
                if (exists) {
                  setCategoryError('Bu isimde bir kategori zaten var.');
                  return;
                }
                addCategory(title);
                setNewCategoryTitle('');
                showToast(`"${title}" kategorisi eklendi.`);
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row gap-3"
            >
              <label htmlFor="new-cat" className="sr-only">
                Yeni kategori adı
              </label>
              <input
                id="new-cat"
                type="text"
                required
                maxLength={80}
                value={newCategoryTitle}
                onChange={(e) => setNewCategoryTitle(e.target.value)}
                placeholder="Yeni kategori adı (Örn: Çocuk Acil Servisi)"
                className="flex-1 h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
              />
              <button
                type="submit"
                className="h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] px-5 text-sm font-bold text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Kategori Ekle
              </button>
            </form>

            {categoryError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-bold text-[#B91C1C]"
              >
                {categoryError}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-200">
              {categories.map((c, idx) => {
                const count = guides.filter((g) => g.category === c.key).length;
                const isEditing = editingCatKey === c.key;
                return (
                  <div
                    key={c.key}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="flex flex-col">
                        <button
                          type="button"
                          aria-label={`${c.title} kategorisini yukarı taşı`}
                          disabled={idx === 0}
                          onClick={() => moveCategory(c.key, -1)}
                          className="h-6 w-7 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`${c.title} kategorisini aşağı taşı`}
                          disabled={idx === categories.length - 1}
                          onClick={() => moveCategory(c.key, 1)}
                          className="h-6 w-7 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          maxLength={80}
                          aria-label="Kategori adı"
                          value={editingCatTitle}
                          onChange={(e) => setEditingCatTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              renameCategory(c.key, editingCatTitle);
                              setEditingCatKey(null);
                            } else if (e.key === 'Escape') {
                              setEditingCatKey(null);
                            }
                          }}
                          className="flex-1 min-w-0 h-10 rounded-xl border border-[#0D6E6E] px-3 text-sm"
                        />
                      ) : (
                        <div className="min-w-0">
                          <div className="font-display text-base font-bold text-[#0B192C] truncate">
                            {c.title}
                          </div>
                          <div className="text-xs text-slate-500">{count} içerik</div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isEditing ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              renameCategory(c.key, editingCatTitle);
                              setEditingCatKey(null);
                              showToast('Kategori adı güncellendi.');
                            }}
                            className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] px-3.5 text-xs font-bold text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            Kaydet
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatKey(null)}
                            className="h-9 rounded-lg border border-slate-300 px-3 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            Vazgeç
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryFilter(c.key);
                              setSection('list');
                            }}
                            className="h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 text-xs font-bold text-[#0B192C] cursor-pointer"
                          >
                            İçerikleri Gör
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryError('');
                              setEditingCatKey(c.key);
                              setEditingCatTitle(c.title);
                            }}
                            className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#0D6E6E] hover:bg-[#0F8A8A] px-3 text-xs font-bold text-white cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            Yeniden Adlandır
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryError('');
                              if (count > 0) {
                                setCategoryError(
                                  `"${c.title}" kategorisinde ${count} içerik var. Silmeden önce bu içerikleri başka bir kategoriye taşıyın.`
                                );
                                return;
                              }
                              if (!deleteCategory(c.key)) {
                                setCategoryError('En az bir kategori bulunmalıdır.');
                                return;
                              }
                              showToast(`"${c.title}" kategorisi silindi.`);
                            }}
                            className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-3 text-xs font-bold text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Sil
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VIEW 3: URGENT HOSPITAL ANNOUNCEMENTS */}
        {section === 'alerts' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B192C]">
                Önemli Acil Uyarılar ve Duyurular
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Hastaların QR okuttuğunda ekranın en üstünde göreceği ve sesli dinleyeceği önemli uyarıları buradan yönetin.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                ref={alertFormRef}
                onSubmit={handlePublishAlert}
                className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
              >
                <h2 className="font-display text-lg font-bold text-[#0B192C]">
                  Yeni Uyarı Ekle
                </h2>

                <div className="acilora-field space-y-1">
                  <label htmlFor="al-title" className="block text-xs font-bold text-[#0B192C]">
                    Uyarı Başlığı
                  </label>
                  <span id="al-title-hint" className="block text-xs text-slate-500">
                    Örn: ÖNEMLİ DUYURU veya YOĞUNLUK BİLGİSİ
                  </span>
                  <input
                    id="al-title"
                    type="text"
                    required
                    minLength={3}
                    value={alertTitle}
                    onChange={(e) => setAlertTitle(e.target.value)}
                    aria-describedby="al-title-hint"
                    data-error="al-title-err"
                    placeholder="Örn: KIRMIZI ALAN ÖNCELİK UYARISI"
                    className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                  />
                  <div id="al-title-err" className="field-error-msg text-xs text-[#B91C1C] pt-1">
                    Lütfen uyarı başlığını yazınız.
                  </div>
                </div>

                <div className="acilora-field space-y-1">
                  <label htmlFor="al-msg" className="block text-xs font-bold text-[#0B192C]">
                    Uyarı Mesajı
                  </label>
                  <span id="al-msg-hint" className="block text-xs text-slate-500">
                    Hastalara gösterilecek açık ve net mesaj
                  </span>
                  <textarea
                    id="al-msg"
                    rows={3}
                    required
                    minLength={8}
                    value={alertMessage}
                    onChange={(e) => setAlertMessage(e.target.value)}
                    aria-describedby="al-msg-hint"
                    data-error="al-msg-err"
                    placeholder="Uyarı metnini yazınız..."
                    className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
                  />
                  <div id="al-msg-err" className="field-error-msg text-xs text-[#B91C1C] pt-1">
                    Lütfen uyarı mesajını yazınız.
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="al-sev" className="block text-xs font-bold text-[#0B192C]">
                      Uyarı Türü
                    </label>
                    <select
                      id="al-sev"
                      value={alertSeverity}
                      onChange={(e) =>
                        setAlertSeverity(e.target.value as 'critical' | 'warning' | 'info')
                      }
                      className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                    >
                      <option value="critical">Acil Kırmızı Uyarı</option>
                      <option value="warning">Sarı Dikkat Uyarısı</option>
                      <option value="info">Genel Bilgilendirme</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="al-target" className="block text-xs font-bold text-[#0B192C]">
                      Nerede Görünsün?
                    </label>
                    <select
                      id="al-target"
                      value={alertTarget}
                      onChange={(e) => setAlertTarget(e.target.value)}
                      className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm bg-white"
                    >
                      <option value="all">Tüm Ekranlarda</option>
                      {guides.map((g) => (
                        <option key={g.id} value={g.slug}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-[#B91C1C] hover:bg-red-800 px-5 text-sm font-bold text-white cursor-pointer"
                >
                  Uyarıyı Yayınla
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {alerts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                    Henüz eklenmiş bir uyarı bulunmuyor.
                  </div>
                ) : (
                  alerts.map((al) => (
                    <div
                      key={al.id}
                      className={cn(
                        'rounded-2xl border bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4',
                        al.active ? 'border-slate-200' : 'border-slate-200 opacity-60'
                      )}
                    >
                      <div className="space-y-1 min-w-0">
                        <span
                          className={cn(
                            'inline-block rounded-md px-2.5 py-0.5 text-xs font-bold text-white',
                            al.severity === 'critical'
                              ? 'bg-[#B91C1C]'
                              : al.severity === 'warning'
                              ? 'bg-[#92400E]'
                              : 'bg-[#0B192C]'
                          )}
                        >
                          {al.title}
                        </span>
                        <p className="text-sm text-slate-700 leading-relaxed">{al.message}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleAlertActive(al.id)}
                          className={cn(
                            'h-9 rounded-lg px-3.5 text-xs font-bold cursor-pointer',
                            al.active
                              ? 'bg-emerald-100 text-[#065F46]'
                              : 'bg-slate-100 text-slate-600'
                          )}
                        >
                          {al.active ? 'Yayında' : 'Durduruldu'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAlert(al.id)}
                          className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 px-3 text-xs font-bold text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Sil
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: PRINTABLE QR & NFC TAGS GALLERY */}
        {section === 'qrcodes' && (() => {
          const homeUrl = `${window.location.origin}/`;
          const homeNfcUrl = `${window.location.origin}/?oto=1`;
          return (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#0B192C]">
                    Ana Sayfa &amp; Bölüm QR Kodları / NFC Etiketleri
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Ana sayfa QR kodu tüm videoların listesini açar; NFC etiket linki (?oto=1) ise görme engelliler için otomatik sesli anlatım ve sesli komutu başlatır.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-11 inline-flex items-center gap-2 rounded-xl bg-[#0B192C] px-5 text-sm font-bold text-white cursor-pointer"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  Tümünü Yazdır
                </button>
              </div>

              {/* FEATURED HOMEPAGE QR & NFC PLACARD */}
              <div className="rounded-2xl border-2 border-[#0D6E6E] bg-[#0B192C] text-white p-5 sm:p-6 flex flex-col md:flex-row items-center gap-6 break-inside-avoid">
                <div className="rounded-2xl bg-white p-3 shrink-0 shadow-sm">
                  <QrPreviewBox
                    targetUrl={homeUrl}
                    size={156}
                    alt="Acilora Ana Sayfa QR Kodu"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-3 w-full text-center md:text-left">
                  <div className="space-y-1">
                    <span className="inline-block rounded-md bg-[#0D6E6E] px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider text-white">
                      ANA SAYFA • GENEL GİRİŞ
                    </span>
                    <h2 className="font-display text-xl font-extrabold text-white">
                      Acilora Ana Sayfa (Tüm Rehberler ve Videolar)
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      Acil servis girişi, bekleme salonu ve danışma bankosuna asılan QR kod doğrudan ana sayfayı açar; NFC etiketi telefonu dokunduran hastalarda otomatik sesli yönlendirmeyi başlatır.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                    <div className="rounded-xl border border-white/15 bg-white/6 px-3 py-2">
                      <div className="text-[11px] font-bold text-[#5EEAD4]">Ana Sayfa QR Linki</div>
                      <div className="font-mono text-xs text-white break-all mt-0.5">{homeUrl}</div>
                    </div>
                    <div className="rounded-xl border border-white/15 bg-white/6 px-3 py-2">
                      <div className="text-[11px] font-bold text-[#5EEAD4]">
                        Ana Sayfa NFC Linki (Otomatik Sesli)
                      </div>
                      <div className="font-mono text-xs text-white break-all mt-0.5">{homeNfcUrl}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1 print:hidden">
                    <button
                      type="button"
                      onClick={openHomeQrModal}
                      className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] px-4 text-xs font-bold text-white cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      Ana Sayfa QR &amp; NFC Tabela Hazırla
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(homeUrl);
                        showToast('Ana sayfa bağlantısı kopyalandı.');
                      }}
                      className="h-10 inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/18 px-3.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#5EEAD4]" aria-hidden="true" />
                      Ana Sayfa Linkini Kopyala
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(homeNfcUrl);
                        showToast('Ana sayfa NFC otomatik ses bağlantısı kopyalandı.');
                      }}
                      className="h-10 inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/18 px-3.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#5EEAD4]" aria-hidden="true" />
                      NFC Linkini Kopyala (?oto=1)
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        navigator.clipboard?.writeText(homeNfcUrl).catch(() => {});
                        showToast('NFC etiketini telefonun arkasına yaklaştırın...');
                        const res = await writeUrlToNfcTag(homeNfcUrl);
                        showToast(res.message);
                      }}
                      className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-white text-[#0B192C] hover:bg-slate-100 px-3.5 text-xs font-extrabold cursor-pointer"
                    >
                      <Smartphone className="w-3.5 h-3.5 text-[#0D6E6E]" aria-hidden="true" />
                      NFC Çipe Yaz
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {guides.map((g) => {
                  const nfcUrl = `${window.location.origin}/rehber/${g.slug}?oto=1`;
                  return (
                    <div
                      key={g.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col items-center text-center justify-between gap-4 break-inside-avoid"
                    >
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-[#0D6E6E]">
                          {g.locationLabel}
                        </span>
                        <h2 className="font-display text-base font-extrabold text-[#0B192C]">
                          {g.title}
                        </h2>
                      </div>

                      <QrPreviewBox slug={g.slug} size={148} alt={`${g.title} QR Kodu`} />

                      <div className="w-full space-y-2 print:hidden">
                        <button
                          type="button"
                          onClick={() => openGuideQrModal(g)}
                          className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] text-xs font-bold text-white cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          QR &amp; NFC Tabela Hazırla
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(nfcUrl);
                            showToast(`NFC otomatik ses bağlantısı kopyalandı: ${g.title}`);
                          }}
                          className="w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-[#0B192C] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5 text-[#0D6E6E]" aria-hidden="true" />
                          NFC Etiket Linkini Kopyala
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* VIEW 4B: ANONYMOUS KVKK-SAFE USAGE ANALYTICS */}
        {section === 'analytics' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#0B192C]">
                  Anonim QR / NFC &amp; Video Kullanım İstatistikleri
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  KVKK gereği hiçbir IP adresi, kimlik veya kişisel veri tutulmaz; yalnızca toplam açılma sayaçları gösterilir.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadAnalytics}
                  disabled={analyticsBusy}
                  className="h-10 inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 text-xs font-bold text-[#0B192C] cursor-pointer"
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', analyticsBusy && 'animate-spin')} aria-hidden="true" />
                  Yenile
                </button>
                <button
                  type="button"
                  onClick={resetAnalytics}
                  disabled={analyticsBusy}
                  className="h-10 inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 px-4 text-xs font-bold text-[#B91C1C] cursor-pointer"
                >
                  Sayaçları Sıfırla
                </button>
              </div>
            </div>

            {analyticsData ? (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="text-xs font-bold text-slate-500">Video / Rehber Açılışı</div>
                    <div className="font-display text-3xl font-extrabold text-[#0D6E6E] mt-1">
                      {analyticsData.totals.guideViews}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="text-xs font-bold text-slate-500">Ana Sayfa Ziyareti</div>
                    <div className="font-display text-3xl font-extrabold text-[#0B192C] mt-1">
                      {analyticsData.totals.homeViews}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="text-xs font-bold text-slate-500">NFC / Otomatik Ses (?oto=1)</div>
                    <div className="font-display text-3xl font-extrabold text-[#0B192C] mt-1">
                      {analyticsData.totals.nfcScans}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="text-xs font-bold text-slate-500">Sesli Komut Kullanımı</div>
                    <div className="font-display text-3xl font-extrabold text-[#0B192C] mt-1">
                      {analyticsData.totals.voiceCommands}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                    <h2 className="font-display text-lg font-bold text-[#0B192C]">
                      En Çok Açılan Konular (İlk 10)
                    </h2>
                    {Object.keys(analyticsData.bySlug).length === 0 ? (
                      <p className="text-sm text-slate-500">Henüz kayıtlı konu açılışı bulunmuyor.</p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {Object.entries(analyticsData.bySlug)
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 10)
                          .map(([slug, count]) => {
                            const g = guides.find((x) => x.slug === slug);
                            return (
                              <div key={slug} className="py-2.5 flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-[#0B192C] truncate">
                                    {g ? g.title : slug}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-400 truncate">
                                    /rehber/{slug}
                                  </div>
                                </div>
                                <span className="shrink-0 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-extrabold text-[#0D6E6E]">
                                  {count}
                                </span>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-6">
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                      <h2 className="font-display text-lg font-bold text-[#0B192C]">Dil Dağılımı</h2>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                          <div className="text-xs font-bold text-slate-500">Türkçe (TR)</div>
                          <div className="font-display text-xl font-extrabold text-[#0B192C] mt-1">
                            {analyticsData.byLang.tr || 0}
                          </div>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                          <div className="text-xs font-bold text-slate-500">English (EN)</div>
                          <div className="font-display text-xl font-extrabold text-[#0B192C] mt-1">
                            {analyticsData.byLang.en || 0}
                          </div>
                        </div>
                        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                          <div className="text-xs font-bold text-slate-500">العربية (AR)</div>
                          <div className="font-display text-xl font-extrabold text-[#0B192C] mt-1">
                            {analyticsData.byLang.ar || 0}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                      <h2 className="font-display text-lg font-bold text-[#0B192C]">
                        Son 7 Günlük İşlem Toplamı
                      </h2>
                      {Object.keys(analyticsData.byDay).length === 0 ? (
                        <p className="text-sm text-slate-500">Henüz günlük kayıt bulunmuyor.</p>
                      ) : (
                        <div className="space-y-2">
                          {Object.entries(analyticsData.byDay)
                            .sort((a, b) => b[0].localeCompare(a[0]))
                            .slice(0, 7)
                            .map(([day, count]) => (
                              <div key={day} className="flex items-center justify-between text-xs">
                                <span className="font-mono text-slate-600">{day}</span>
                                <span className="font-bold text-[#0B192C]">{count} etkileşim</span>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                İstatistikler yükleniyor...
              </div>
            )}
          </div>
        )}

        {/* VIEW 5: CORPORATE ACCOUNT & PASSWORD SECURITY */}
        {section === 'security' && (
          <div className="max-w-2xl space-y-5">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B192C]">
                Yönetici Hesap, Yedekleme ve Bakım
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Kurumsal parolanızı güncelleyebilir, içerik yedeği alabilir ve kullanılmayan medya dosyalarını temizleyebilirsiniz.
              </p>
            </div>

            {adminUser.usingDefaultPassword && (
              <div
                role="alert"
                className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-950"
              >
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong>Güvenlik Önerisi:</strong> Sistem şu an fabrika çıkışı varsayılan parolayla çalışıyor. Aşağıdaki formdan yeni, güçlü bir kurumsal parola belirlemeniz önerilir.
                </div>
              </div>
            )}

            <form
              onSubmit={handleChangePassword}
              className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-[#0B192C]">
                Kurumsal Giriş Bilgileri
              </h2>
              <div className="space-y-1.5">
                <label htmlFor="sec-email" className="block text-xs font-bold text-[#0B192C]">
                  Kurumsal Yönetici E-Posta Adresi
                </label>
                <input
                  id="sec-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sec-cur" className="block text-xs font-bold text-[#0B192C]">
                  Mevcut Parola
                </label>
                <input
                  id="sec-cur"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="sec-new" className="block text-xs font-bold text-[#0B192C]">
                  Yeni Parola (En az 8 karakter)
                </label>
                <input
                  id="sec-new"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm"
                />
              </div>

              {pwdMessage && (
                <div
                  role="alert"
                  className={cn(
                    'rounded-xl px-4 py-3 text-xs font-bold',
                    pwdMessage.ok
                      ? 'bg-emerald-50 border border-emerald-200 text-[#065F46]'
                      : 'bg-red-50 border border-red-200 text-[#B91C1C]'
                  )}
                >
                  {pwdMessage.text}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="h-11 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] px-6 text-sm font-bold text-white cursor-pointer"
                >
                  Giriş Bilgilerini Güncelle
                </button>
              </div>
            </form>

            {/* DATA BACKUP & RESTORE CARD */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B192C]">
                  Veri Yedekleme ve Geri Yükleme
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Tüm rehber başlıklarını, kategorileri ve acil uyarıları tek tıkla JSON yedeği olarak indirebilir veya yedekten geri yükleyebilirsiniz.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleBackupDownload}
                  className="h-10 inline-flex items-center gap-2 rounded-xl bg-[#0B192C] hover:bg-slate-800 px-4 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  JSON Yedeği İndir
                </button>
                <label className="h-10 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 px-4 text-xs font-bold text-[#0B192C] cursor-pointer">
                  <Upload className="w-4 h-4 text-[#0D6E6E]" aria-hidden="true" />
                  <span>Yedekten Geri Yükle (.json)</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleRestoreJson}
                    className="sr-only"
                  />
                </label>
              </div>
              {backupMessage && (
                <div
                  role="status"
                  className={cn(
                    'rounded-xl px-4 py-2.5 text-xs font-bold',
                    backupMessage.ok
                      ? 'bg-emerald-50 border border-emerald-200 text-[#065F46]'
                      : 'bg-red-50 border border-red-200 text-[#B91C1C]'
                  )}
                >
                  {backupMessage.text}
                </div>
              )}
            </div>

            {/* ORPHAN MEDIA CLEANUP CARD */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0B192C]">
                  Depolama Bakımı (Artık Medya Temizliği)
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Silinen veya videosu değiştirilen içeriklerden sunucuda kalan sahipsiz medya dosyalarını temizler.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleOrphanMediaCleanup}
                  disabled={cleanupBusy}
                  className="h-10 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 text-xs font-bold text-[#0B192C] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                  {cleanupBusy ? 'Temizleniyor...' : 'Kullanılmayan Medyayı Temizle'}
                </button>
              </div>
              {cleanupMessage && (
                <div
                  role="status"
                  className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#0B192C]"
                >
                  {cleanupMessage}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* DELETE CONFIRMATION MODAL */}
      <AccessibleModalDialog
        open={Boolean(guideToDelete)}
        onClose={() => setGuideToDelete(null)}
        title="İçeriği Silmek İstediğinize Emin Misiniz?"
        subtitle="Bu işlem seçilen başlığı, açıklamayı ve bağlı QR sayfasını kaldırır."
        maxWidthClass="max-w-md"
      >
        {guideToDelete && (
          <div className="space-y-5">
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-red-950">
                <strong>{guideToDelete.title}</strong> başlıklı içerik kalıcı olarak silinecek.
              </div>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setGuideToDelete(null)}
                className="h-10 rounded-xl border border-slate-300 px-4 text-xs font-bold text-slate-700 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="h-10 rounded-xl bg-[#B91C1C] hover:bg-red-800 px-5 text-xs font-bold text-white cursor-pointer"
              >
                Evet, İçeriği Sil
              </button>
            </div>
          </div>
        )}
      </AccessibleModalDialog>

      {/* QR & NFC TACTILE PLACARD MODAL */}
      <AccessibleModalDialog
        open={Boolean(qrModalTarget)}
        onClose={() => setQrModalTarget(null)}
        title={qrModalTarget ? qrModalTarget.title : 'QR & NFC Etiket'}
        subtitle="Gören hastalar için yüksek kontrastlı QR, görme engelli hastalar için kamerasız NFC dokunma alanı."
      >
        {qrModalTarget && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 print:hidden">
              <span className="text-xs font-bold text-slate-600">Tabela Görünümü:</span>
              <button
                type="button"
                onClick={() => setTactilePlacardMode((v) => !v)}
                className={cn(
                  'h-9 rounded-lg px-3 text-xs font-bold cursor-pointer',
                  tactilePlacardMode
                    ? 'bg-[#0B192C] text-white'
                    : 'bg-slate-100 text-slate-700'
                )}
              >
                {tactilePlacardMode
                  ? 'Engelsiz NFC + Yüksek Kontrast Çerçeve Açık'
                  : 'Standart QR Görünümü'}
              </button>
            </div>

            <div
              className={cn(
                'rounded-2xl bg-white p-6 text-center space-y-3',
                tactilePlacardMode
                  ? 'border-[6px] border-[#0B192C] ring-4 ring-[#0D6E6E]'
                  : 'border-2 border-[#0B192C]'
              )}
            >
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#0D6E6E]">
                {qrModalTarget.locationLabel}
              </div>
              <div className="font-display text-lg font-extrabold text-[#0B192C]">
                {qrModalTarget.title}
              </div>
              {highResQr && (
                <img
                  src={highResQr}
                  alt="Acilora yüksek çözünürlüklü baskı QR kodu"
                  aria-label={`${qrModalTarget.title} QR kodu`}
                  width={220}
                  height={220}
                  className="mx-auto w-[220px] h-[220px]"
                />
              )}
              {tactilePlacardMode && (
                <div className="rounded-xl bg-[#0B192C] text-white px-4 py-3 space-y-0.5">
                  <div className="font-mono text-xs font-extrabold text-[#5EEAD4]">
                    GÖRME ENGELLİ / NFC DOKUNMA NOKTASI
                  </div>
                  <p className="text-xs font-semibold">
                    Kamera açmadan sesli dinlemek için telefonunuzu bu etikete yaklaştırın
                  </p>
                </div>
              )}
              <p className="text-xs font-semibold text-slate-600">
                {qrModalTarget.isHome
                  ? 'Tüm acil servis ve ilk yardım videolarına ulaşmak için QR okutun veya telefonu NFC noktasına yaklaştırın'
                  : 'Kameranızla QR okutarak veya telefonu dokundurarak sesli rehberi açabilirsiniz'}
              </p>
            </div>

            {/* Standard QR URL */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 print:hidden">
              <div className="text-xs font-extrabold text-[#0B192C] flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-[#0D6E6E]" aria-hidden="true" />
                Standart QR / Sayfa Bağlantısı
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex-1 font-mono text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-700 break-all">
                  {qrModalTarget.directUrl}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(qrModalTarget.directUrl);
                    setNfcFeedback('Sayfa bağlantısı panoya kopyalandı.');
                  }}
                  className="h-9 shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 text-xs font-bold text-[#0B192C] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#0D6E6E]" aria-hidden="true" />
                  Kopyala
                </button>
              </div>
            </div>

            {/* NFC Tag Link & Direct Android Chrome NDEF Writer */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 print:hidden">
              <div className="text-xs font-extrabold text-[#0B192C] flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#0D6E6E]" aria-hidden="true" />
                Görme Engelli NFC Çip Bağlantısı (Otomatik Ses Başlatır)
              </div>
              <div className="font-mono text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-700 break-all">
                {qrModalTarget.nfcAutoUrl}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(qrModalTarget.nfcAutoUrl);
                    setNfcFeedback('NFC bağlantısı panoya kopyalandı.');
                  }}
                  className="h-9 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 text-xs font-bold text-[#0B192C] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#0D6E6E]" aria-hidden="true" />
                  NFC Linkini Kopyala
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    navigator.clipboard?.writeText(qrModalTarget.nfcAutoUrl).catch(() => {});
                    setNfcFeedback('NFC etiketi telefonun arkasına yaklaştırınız...');
                    const res = await writeUrlToNfcTag(qrModalTarget.nfcAutoUrl);
                    setNfcFeedback(res.message);
                  }}
                  className="h-9 inline-flex items-center gap-1.5 rounded-lg bg-[#0B192C] hover:bg-slate-800 px-3.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-[#5EEAD4]" aria-hidden="true" />
                  NFC Çipe Doğrudan Yaz
                </button>
              </div>
              {nfcFeedback && (
                <p className="text-xs font-semibold text-[#0D6E6E]">{nfcFeedback}</p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-10 inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-xs font-bold text-[#0B192C] cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                Tabelayı Yazdır
              </button>
              {highResQr && (
                <a
                  href={highResQr}
                  download={qrModalTarget.downloadFileName}
                  className="h-10 inline-flex items-center gap-1.5 rounded-xl bg-[#0D6E6E] px-4 text-xs font-bold text-white"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  QR Kodu İndir (PNG)
                </a>
              )}
            </div>
          </div>
        )}
      </AccessibleModalDialog>
    </div>
  );
};
