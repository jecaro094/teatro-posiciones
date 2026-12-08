// Consultas sobre los datos de la obra (sin DOM), comunes al elenco y al admin.
// Cada entrada de data.scenes es una «posición»; se agrupan por act + scene.

// Todas las posiciones en orden (acto, escena y orden dentro de la escena).
export const ordered = data => [...data.scenes].sort((a, b) => a.act - b.act || a.scene - b.scene);
export const inScene = (data, act, scene) => data.scenes.filter(s => s.act === act && s.scene === scene);

// Nombres opcionales: se guardan en cada entrada (actName / sceneName) y valen para todas las del mismo acto / acto+escena.
export const actName = (data, a) => (data.scenes.find(s => s.act === a && s.actName) || {}).actName || '';
export const sceneName = (data, a, n) => (data.scenes.find(s => s.act === a && s.scene === n && s.sceneName) || {}).sceneName || '';
export const label = (base, name) => name ? `${base} · ${name}` : base;
export const actLabel = (data, a) => label(`Acto ${a}`, actName(data, a));
export const sceneLabel = (data, a, n) => label(`Escena ${n}`, sceneName(data, a, n));

// Un título «Posición N» es el automático: el número que se muestra es el orden real dentro de la escena.
export const isAutoTitle = title => /^posici[oó]n \d+$/i.test(title);
export const posIndex = (data, s) => inScene(data, s.act, s.scene).indexOf(s) + 1;
export function posLabel(data, s) {
  const base = `Posición ${posIndex(data, s)}`;
  return isAutoTitle(s.title) ? base : `${base}: ${s.title}`;
}

export function newSceneId(data) {
  let id;
  do { id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  while (data.scenes.some(s => s.id === id));
  return id;
}

// Hueco libre para quien entra en una posición: su sitio preferido o, si está ocupado, de delante hacia atrás desde el centro.
export function freeSpot(positions, preferred) {
  const free = p => positions.every(o => Math.hypot(o.x - p.x, o.y - p.y) >= 11);
  if (preferred && free(preferred)) return { x: preferred.x, y: preferred.y };
  for (const y of [80, 66, 52, 38, 24]) for (const x of [50, 38, 62, 26, 74, 14, 86]) if (free({ x, y })) return { x, y };
  return { x: 50, y: 50 };
}
