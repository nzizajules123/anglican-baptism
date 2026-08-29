// Safe window.fetch getter/setter shim for strict iframe environments
if (typeof window !== 'undefined') {
  try {
    let _fetch = window.fetch;
    try {
      Object.defineProperty(window, 'fetch', {
        get: () => _fetch,
        set: (fn) => {
          _fetch = fn;
        },
        configurable: true,
        enumerable: true,
      });
    } catch {
      const proto = Object.getPrototypeOf(window);
      if (proto) {
        Object.defineProperty(proto, 'fetch', {
          get: () => _fetch,
          set: (fn) => {
            _fetch = fn;
          },
          configurable: true,
          enumerable: true,
        });
      }
    }
  } catch {}
}

import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
