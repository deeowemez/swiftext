import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, RequireAuth } from "./auth/AuthProvider";
import HomePage from "./pages/HomePage";
import FilesPage from "./pages/FilesPage";
import LegalPage from "./pages/LegalPage";

// The editor pulls in pdf.js, Quill and drag-and-drop, so it loads only when opened.
const EditPage = lazy(() => import("./pages/EditPage"));

const Loading = () => (
  <div className="flex min-h-screen items-center justify-center font-sserif text-gray-500">
    Loading…
  </div>
);

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/files"
            element={
              <RequireAuth>
                <FilesPage />
              </RequireAuth>
            }
          />
          <Route
            path="/edit/:fileId"
            element={
              <RequireAuth>
                <Suspense fallback={<Loading />}>
                  <EditPage />
                </Suspense>
              </RequireAuth>
            }
          />
          <Route path="/privacy" element={<LegalPage kind="privacy" />} />
          <Route path="/terms" element={<LegalPage kind="terms" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
