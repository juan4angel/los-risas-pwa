export function classifyMemory(text = '') {
  const value = String(text).toLocaleLowerCase('es');
  if (/navidad|nochebuena|reyes|árbol de navidad/.test(value)) return 'navidad';
  if (/cumple|tarta|feliz cumpleaños/.test(value)) return 'cumpleaños';
  if (/colegio|escuela|graduación|clase/.test(value)) return 'colegio';
  if (/vacaciones|playa|viaje|hotel|verano/.test(value)) return 'vacaciones';
  return 'familia';
}
