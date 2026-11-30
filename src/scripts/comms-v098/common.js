export const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; }
  catch { return fallback; }
};
export const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
};
export const query = root => key => root.querySelector('[data-'+key+']');
export const pressed = (element, value) => element.setAttribute('aria-pressed', String(value));
export function make(tag, content, className) {
  const element = document.createElement(tag);
  if (content != null) element.textContent = content;
  if (className) element.className = className;
  return element;
}
export function calendarDay() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export function fingerprint(text, seed=2166136261) {
  for (let i=0;i<text.length;i++) seed=Math.imul(seed^text.charCodeAt(i),16777619);
  return seed>>>0;
}
