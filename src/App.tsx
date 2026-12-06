import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AciloraProvider } from '@/store/aciloraStore';
import { VoiceAssistantProvider } from '@/context/VoiceAssistantContext';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { AppShell } from '@/components/layout/AppShell';
import { HomePage } from '@/pages/HomePage';

const StationGuidePage = lazy(() =>
  import('@/pages/StationGuidePage').then((m) => ({ default: m.StationGuidePage }))
);
const AdminPanelPage = lazy(() =>
  import('@/pages/AdminPanelPage').then((m) => ({ default: m.AdminPanelPage }))
);
const KvkkPage = lazy(() =>
  import('@/pages/LegalPages').then((m) => ({ default: m.KvkkPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('@/pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const CookiePolicyPage = lazy(() =>
  import('@/pages/LegalPages').then((m) => ({ default: m.CookiePolicyPage }))
);
const NotFoundPage = lazy(() =>
  import('@/pages/LegalPages').then((m) => ({ default: m.NotFoundPage }))
);

function LegacyStationRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/rehber/${slug || 'acil-giris'}`} replace />;
}

export function App() {
  return (
    <ErrorBoundary>
      <AciloraProvider>
        <BrowserRouter>
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl px-4 py-12 text-sm font-semibold text-slate-600">
              Yükleniyor...
            </div>
          }
        >
          <Routes>
            {/* Standalone Admin Panel on separate URL (No patient header/footer) */}
            <Route path="/yonetim-paneli" element={<AdminPanelPage />} />
            <Route path="/admin" element={<Navigate to="/yonetim-paneli" replace />} />

            {/* Patient Mobile-First QR App Routes */}
            <Route
              path="*"
              element={
                <VoiceAssistantProvider>
                  <AppShell>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/rehber/:slug" element={<StationGuidePage />} />
                      <Route path="/istasyon/:slug" element={<LegacyStationRedirect />} />
                      <Route path="/ilk-yardim" element={<Navigate to="/?kategori=ilk-yardim" replace />} />
                      <Route path="/kvkk" element={<KvkkPage />} />
                      <Route path="/gizlilik-politikasi" element={<PrivacyPolicyPage />} />
                      <Route path="/cerez-politikasi" element={<CookiePolicyPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </AppShell>
                </VoiceAssistantProvider>
              }
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AciloraProvider>
    </ErrorBoundary>
  );
}

export default App;
