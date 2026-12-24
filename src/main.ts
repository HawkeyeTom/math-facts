import './style.css';
import { startApp } from './shell/app';

// Game-like touch behavior: no long-press menu, no pinch zoom (iOS ignores the viewport tag).
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

const root = document.getElementById('app');
if (root) startApp(root);
