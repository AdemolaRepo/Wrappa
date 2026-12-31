import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary';
import { FirebaseProvider } from './contexts/FirebaseContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { ThemeProvider } from './contexts/ThemeContext';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <FirebaseErrorBoundary>
    <ThemeProvider>
      <LanguageProvider>
        <FirebaseProvider>
          <App />
        </FirebaseProvider>
      </LanguageProvider>
    </ThemeProvider>
  </FirebaseErrorBoundary>,
);
