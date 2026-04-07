import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import useTheme from './hooks/useTheme';
import useLang from './hooks/useLang';

function PrivateRoute({ children }) {
  return localStorage.getItem('token') ? children : <Navigate to="/" replace />;
}

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const { lang, changeLang, t, LANGS } = useLang();

  const sharedProps = { theme, toggleTheme, lang, changeLang, t, LANGS };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoginPage {...sharedProps} />} />
        <Route path="/dashboard" element={
          <PrivateRoute>
            <DashboardPage {...sharedProps} />
          </PrivateRoute>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
