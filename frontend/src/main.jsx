import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { StyleProvider } from '@ant-design/cssinjs';
import { App as AntApp, ConfigProvider } from 'antd';
import esES from 'antd/locale/es_ES';
import dayjs from 'dayjs';
import 'dayjs/locale/es';

import './index.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthProvider.jsx';

dayjs.locale('es');

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('No se pudo registrar el service worker de Barber POS:', error);
    });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* StyleProvider con "layer" mete los estilos de antd en @layer antd (ver index.css).
        Debe envolver al ConfigProvider. */}
    <StyleProvider layer>
      <ConfigProvider
        locale={esES}
        theme={{
          token: {
            colorPrimary: '#0f766e',
            colorInfo: '#0f766e',
            colorSuccess: '#15803d',
            colorWarning: '#b7791f',
            colorError: '#be3b36',
            colorBgLayout: '#f4f6f8',
            colorBgContainer: '#ffffff',
            colorText: '#17212b',
            colorTextSecondary: '#687684',
            colorBorderSecondary: '#e4e9ee',
            borderRadius: 12,
            borderRadiusLG: 18,
            controlHeight: 42,
            fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            boxShadowSecondary: '0 18px 50px rgba(15, 23, 42, 0.12)',
          },
          components: {
            Button: {
              borderRadius: 10,
              fontWeight: 600,
              colorPrimary: '#0f766e',
              colorPrimaryHover: '#0d625d',
              colorPrimaryActive: '#115e59',
            },
            Card: { borderRadiusLG: 18 },
            Input: { activeShadow: '0 0 0 3px rgba(20, 184, 166, 0.14)' },
            Menu: { itemBorderRadius: 12 },
            Table: { headerBg: '#f4f8f7', headerColor: '#526966', rowHoverBg: '#f5faf9' },
            Tabs: { itemSelectedColor: '#0f766e', inkBarColor: '#0f766e' },
          },
        }}
      >
        {/* <AntApp> permite usar message/modal/notification respetando el tema: App.useApp() */}
        <AntApp>
          <BrowserRouter>
            <AuthProvider>
              <App />
            </AuthProvider>
          </BrowserRouter>
        </AntApp>
      </ConfigProvider>
    </StyleProvider>
  </StrictMode>
);