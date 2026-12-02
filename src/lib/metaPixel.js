export const META_PIXEL_ID = '1188206057227426';

function clearMetaPixelCookies() {
  for (const name of document.cookie.split(';').map((cookie) => cookie.split('=')[0].trim())) {
    if (!/^_fbp$|^_fbc$/i.test(name)) continue;
    document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax`;
    document.cookie = `${name}=; Max-Age=0; Path=/; Domain=.dsspro.lt; SameSite=Lax`;
  }
}

function initializeMetaPixel() {
  const fbq = (...args) => {
    if (fbq.callMethod) fbq.callMethod.apply(fbq, args);
    else fbq.queue.push(args);
  };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.append(script);
  window.__dssProMetaPixelLoaded = true;
}

export function updateMetaPixelConsent(marketingAllowed) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (!marketingAllowed) {
    if (window.__dssProMetaPixelConsent && typeof window.fbq === 'function') {
      window.fbq('consent', 'revoke');
    }
    window.__dssProMetaPixelConsent = false;
    clearMetaPixelCookies();
    return;
  }

  if (window.__dssProMetaPixelConsent) return;
  if (!window.__dssProMetaPixelLoaded) initializeMetaPixel();

  window.fbq('consent', 'grant');
  if (!window.__dssProMetaPixelInitialized) {
    window.fbq('init', META_PIXEL_ID);
    window.__dssProMetaPixelInitialized = true;
  }
  window.fbq('track', 'PageView');
  window.__dssProMetaPixelConsent = true;
}
