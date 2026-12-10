import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AuthModal from './components/AuthModal';
import CustomAlert from './components/CustomAlert';
import IconSprite from './components/IconSprite';
import Navbar from './components/Navbar';
import AnalyzePage from './pages/AnalyzePage';
import DetailedReportPage from './pages/DetailedReportPage';
import HomePage from './pages/HomePage';
import ProfilePage from './pages/ProfilePage';
import { clearToken, fetchUserProfile, getToken } from './utils/auth';

export default function App() {
  const [activeSection, setActiveSection] = useState('home');
  const [user, setUser] = useState(null);
  const [authModal, setAuthModal] = useState({ isOpen: false, panel: 'login' });
  const [alert, setAlert] = useState(null);

  const showAlert = useCallback((message, type = 'info') => {
    setAlert({ message, type });
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const profile = await fetchUserProfile();
      setUser(profile);
    } catch (err) {
      if (err.status === 401) {
        setUser(null);
        showAlert(err.message, 'warning');
      } else {
        console.error('Navbar update error:', err);
      }
    }
  }, [showAlert]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const handleOpenAuth = useCallback((panel = 'login') => {
    setAuthModal({ isOpen: true, panel });
  }, []);

  const handleCloseAuth = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleLogout = useCallback(() => {
    clearToken();
    setUser(null);
    showAlert('You have been logged out.', 'info');
  }, [showAlert]);

  return (
    <>
      <IconSprite />
      <Navbar
        activeSection={activeSection}
        user={user}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      <Routes>
        <Route
          path="/"
          element={
            <HomePage
              onActiveSectionChange={setActiveSection}
              onOpenAuth={handleOpenAuth}
              showAlert={showAlert}
            />
          }
        />
        <Route
          path="/analyze"
          element={<AnalyzePage showAlert={showAlert} onOpenAuth={handleOpenAuth} />}
        />
        <Route
          path="/profile"
          element={<ProfilePage user={user} onOpenAuth={handleOpenAuth} showAlert={showAlert} />}
        />
        <Route
          path="/history"
          element={<ProfilePage user={user} onOpenAuth={handleOpenAuth} showAlert={showAlert} />}
        />
        <Route path="/report" element={<DetailedReportPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <AuthModal
        isOpen={authModal.isOpen}
        panel={authModal.panel}
        onSwitchPanel={(panel) => setAuthModal({ isOpen: true, panel })}
        onClose={handleCloseAuth}
        onLoginSuccess={refreshProfile}
        showAlert={showAlert}
      />

      <CustomAlert alert={alert} onClose={() => setAlert(null)} />
    </>
  );
}
