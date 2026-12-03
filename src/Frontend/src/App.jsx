import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { NotificationProvider } from "./context/NotificationContext";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthModal } from "./components/AuthModal";
import { CustomAlert } from "./components/CustomAlert";
import { Toast } from "./components/Toast";
import { HomePage } from "./pages/HomePage";
import { CheckAssignPage } from "./pages/CheckAssignPage";
import { ProfilePage } from "./pages/ProfilePage";
import { HistoryPage } from "./pages/HistoryPage";
import { DetailedReportPage } from "./pages/DetailedReportPage";

export function App() {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/check" element={<CheckAssignPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/report" element={<DetailedReportPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <AuthModal />
            <CustomAlert />
            <Toast />
          </BrowserRouter>
        </AuthProvider>
      </NotificationProvider>
    </ThemeProvider>
  );
}

export default App;
