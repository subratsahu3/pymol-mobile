import './styles/main.css';
import { mountApp } from './ui/app.ts';

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  mountApp(root);
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
