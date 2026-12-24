import './style.css';
import { startApp } from './shell/app';

// Game-like touch behavior: no long-press menu, no pinch zoom (iOS ignores the viewport tag).
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

const root = document.getElementById('app');
if (root) startApp(root);

// Browsers allow this only on https and localhost, so the Wi-Fi dev address stays online-only.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
    // The game still works online; "Tablet check" shows that offline is not ready.
  });
}
