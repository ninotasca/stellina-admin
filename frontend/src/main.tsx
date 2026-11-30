import React from 'react';
import ReactDOM from 'react-dom/client';
import '@ninotasca/web-platform/ui/styles.css';
import './index.css';
import './platform/ui/tailadmin.css';
import Application from './app/Application';
import { applyTheme, storedDarkTheme } from './platform/ui/theme';

applyTheme(storedDarkTheme());

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <Application />
  </React.StrictMode>
);
