import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { loadTheme, applyTheme } from './utils/theme';
import App from './App.jsx';

// Apply saved theme before first paint
applyTheme(loadTheme());

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
