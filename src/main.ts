import './styles/main.css';
import { mountApp } from './ui/app.ts';

function showFatalFallback(message: string): void {
  const toast = document.querySelector<HTMLElement>('#toast');
  if (toast) {
    toast.textContent = message;
    toast.className = 'toast show error';
  }
}

window.addEventListener('error', (event) => {
  showFatalFallback(event.message || 'Recovered from unexpected UI error.');
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? 'Async error');
  showFatalFallback(reason);
});

const root = document.querySelector<HTMLElement>('#app');
if (root) {
  mountApp(root);
}

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
