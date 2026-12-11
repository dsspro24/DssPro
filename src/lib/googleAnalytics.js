const sensitiveQueryParameter = /(?:token|code|password|auth|secret|email|pin)/i;

export function sanitizeAnalyticsUrl(value, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    for (const key of [...url.searchParams.keys()]) {
      if (sensitiveQueryParameter.test(key)) url.searchParams.delete(key);
    }
    url.hash = '';
    return url.href;
  } catch {
    return '';
  }
}

export function initializeGoogleAnalyticsPageTracking() {
  if (!window.__dssProGa4MeasurementId || typeof window.gtag !== 'function') return undefined;

  let lastPageLocation = '';
  let timeoutId;
  const getPageLocation = () => sanitizeAnalyticsUrl(window.location.href, window.location.origin);
  const schedulePageView = () => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => {
      const pageLocation = getPageLocation();
      if (!pageLocation || pageLocation === lastPageLocation) return;
      lastPageLocation = pageLocation;
      const pageUrl = new URL(pageLocation);
      const pageReferrer = document.referrer
        ? sanitizeAnalyticsUrl(document.referrer, window.location.origin)
        : '';
      const parameters = {
        page_title: document.title,
        page_location: pageLocation,
        page_path: `${pageUrl.pathname}${pageUrl.search}`,
      };
      if (pageReferrer) parameters.page_referrer = pageReferrer;
      window.gtag('event', 'page_view', parameters);
    }, 0);
  };

  const wrappedMethods = ['pushState', 'replaceState'].map((method) => {
    const original = window.history[method];
    const wrapped = function wrappedHistoryMethod(...args) {
      const previousLocation = getPageLocation();
      const result = original.apply(this, args);
      if (getPageLocation() !== previousLocation) schedulePageView();
      return result;
    };
    window.history[method] = wrapped;
    return { method, original, wrapped };
  });
  window.addEventListener('popstate', schedulePageView);
  schedulePageView();

  return () => {
    window.clearTimeout(timeoutId);
    window.removeEventListener('popstate', schedulePageView);
    for (const { method, original, wrapped } of wrappedMethods) {
      if (window.history[method] === wrapped) window.history[method] = original;
    }
  };
}
