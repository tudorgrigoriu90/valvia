// An existing worker keeps receiving safety fixes. A new copy requires a separate,
// explicit download on Privacy & settings. No analytics choice is read here.
if ('serviceWorker' in navigator && document.documentElement.dataset.privateAtlasPreview !== 'true') {
  if (navigator.serviceWorker.controller || document.querySelector('[data-offline-enable]')) {
    void import('./offline-controls')
      .then(({ offlineControls }) => offlineControls())
      .catch(() => {
        const status = document.querySelector('[data-offline-status]');
        if (status) status.textContent = 'Offline settings are unavailable in this browser.';
      });
  }
}
export {};
