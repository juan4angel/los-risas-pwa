import { api, json, toast } from './api.js';

const button = document.querySelector('#enable-push');
const status = document.querySelector('#push-status');
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function show(message, state = '') {
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
}
function decodeKey(value) {
  const padded = value + '='.repeat((4 - value.length % 4) % 4);
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}
async function refreshState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    show('Este navegador no admite notificaciones Push.', 'unsupported');
    if (button) button.disabled = true;
    return;
  }
  if (isIOS && !isStandalone) {
    show('En iPhone: primero instala Los Risas desde Compartir → Añadir a pantalla de inicio.', 'install');
    return;
  }
  if (Notification.permission === 'denied') {
    show('Notificaciones bloqueadas. Actívalas en los ajustes del navegador o del móvil.', 'blocked');
    if (button) button.disabled = true;
    return;
  }
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription && Notification.permission === 'granted') {
      show('Notificaciones activadas en este dispositivo.', 'active');
      button.textContent = 'Notificaciones activadas';
      button.disabled = true;
    } else {
      show('Recibe avisos de nuevos mensajes aunque cierres Los Risas.', 'ready');
    }
  } catch {
    show('No se pudo comprobar el estado de las notificaciones.', 'error');
  }
}
button?.addEventListener('click', async () => {
  button.disabled = true;
  try {
    if (isIOS && !isStandalone) {
      show('Instala primero Los Risas en la pantalla de inicio del iPhone.', 'install');
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      show(permission === 'denied' ? 'Permiso bloqueado. Cámbialo en los ajustes del navegador.' : 'No se ha concedido el permiso.', 'blocked');
      return;
    }
    const registration = await navigator.serviceWorker.ready;
    const { publicKey } = await api('/push/vapid-public-key');
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeKey(publicKey)
    });
    await api('/push/subscribe', json('POST', { subscription: subscription.toJSON() }));
    show('¡Notificaciones activadas en este dispositivo!', 'active');
    button.textContent = 'Notificaciones activadas';
    toast('Los Risas te avisará cuando llegue un mensaje.');
  } catch (error) {
    show(error.message || 'No se pudieron activar las notificaciones.', 'error');
    button.disabled = false;
  }
});
refreshState();
