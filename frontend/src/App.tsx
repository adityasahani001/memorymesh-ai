import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthPage } from "./pages/AuthPage";
import { ChatPage } from "./pages/ChatPage";
import { ConflictCenterPage } from "./pages/ConflictCenterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { GuidePage } from "./pages/GuidePage";
import { MemoryExplorerPage } from "./pages/MemoryExplorerPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SourceExplorerPage } from "./pages/SourceExplorerPage";
import { TimelinePage } from "./pages/TimelinePage";

// Lazy-load heavy visualization & benchmark views for faster initial load
const MemoryGraphPage = lazy(() => import("./pages/MemoryGraphPage"));
const EvaluationPage = lazy(() => import("./pages/EvaluationPage"));

const RouteFallback: React.FC = () => (
  <div className="rounded-2xl border border-[var(--mm-border)] bg-[var(--mm-surface)] p-8 text-center text-xs text-[var(--mm-text-muted)]">
    Loading module...
  </div>
);

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--mm-bg)] text-sm font-medium text-[var(--mm-text-muted)]">
        Initializing MemoryMesh...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/memories" element={<MemoryExplorerPage />} />
          <Route path="/conflicts" element={<ConflictCenterPage />} />
          <Route path="/graph" element={<MemoryGraphPage />} />
          <Route path="/timeline" element={<TimelinePage />} />
          <Route path="/sources" element={<SourceExplorerPage />} />
          <Route path="/evaluation" element={<EvaluationPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
