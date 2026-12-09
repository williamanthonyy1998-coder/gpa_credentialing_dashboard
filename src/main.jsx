import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import AppRoutes from './routes/AppRoutes';
import { initScrollReveal } from './utils/scrollReveal';
import './styles.css';
import './styles/dark-theme.css';
import './styles/credentialing-refinement.css';

// Apply the saved theme before React paints to avoid a light-theme flash.
try {
  document.documentElement.dataset.theme = localStorage.getItem('gpa_credentialing_theme') || 'dark';
} catch {
  document.documentElement.dataset.theme = 'dark';
}

initScrollReveal();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </React.StrictMode>
);
