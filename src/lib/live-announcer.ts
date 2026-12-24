/**
 * Announces polite status updates via the single page-level visually-hidden
 * live region (`#sr-live-region` mounted in BaseLayout.astro), avoiding nested
 * `role="status"` elements inside interactive buttons.
 */
export function announceStatus(message: string): void {
  if (typeof document === 'undefined' || !message) return;
  const region = document.getElementById('sr-live-region');
  if (!region) return;
  region.textContent = '';
  window.requestAnimationFrame(() => {
    region.textContent = message;
  });
}
