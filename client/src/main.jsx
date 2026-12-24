import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'react-hot-toast';
import { MotionConfig } from 'motion/react';
import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import InactivityTimer from './components/InactivityTimer';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              duration: 3500,
              style: { background: 'var(--ink)', color: 'var(--on-ink)', borderRadius: '6px', fontWeight: 550, maxWidth: '460px' },
              success: { iconTheme: { primary: 'var(--green)', secondary: 'var(--sheet)' } },
              error: { iconTheme: { primary: 'var(--plum)', secondary: 'var(--sheet)' } },
            }}
          />
          <InactivityTimer />
          <App />
        </AuthProvider>
      </MotionConfig>
    </ThemeProvider>
  </StrictMode>,
);
