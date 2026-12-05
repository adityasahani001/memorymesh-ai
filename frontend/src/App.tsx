import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AuthPage } from "./pages/AuthPage";
import { ChatPage } from "./pages/ChatPage";
import { ConflictCenterPage } from "./pages/ConflictCenterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EvaluationPage } from "./pages/EvaluationPage";
import { GuidePage } from "./pages/GuidePage";
import { MemoryExplorerPage } from "./pages/MemoryExplorerPage";
import { MemoryGraphPage } from "./pages/MemoryGraphPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SourceExplorerPage } from "./pages/SourceExplorerPage";
import { TimelinePage } from "./pages/TimelinePage";

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Initializing MemoryMesh...
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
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
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
