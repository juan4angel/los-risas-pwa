document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('continue');
  if (!button) return;
  button.addEventListener('click', () => {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = 'Entrando…';
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.continueToLogin === 'function') {
        window.AndroidBridge.continueToLogin();
        return;
      }
    } catch (error) {
      console.error('No se pudo usar el puente Android:', error);
    }
    window.location.assign('/login.html');
  });
});
