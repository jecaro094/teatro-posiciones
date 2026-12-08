// Interfaz de administración: pestañas Plano · Elenco · Obra y sus hojas de edición.
// No guarda estado de datos: lo pide y lo modifica a través de `app` (ver initEditor en app.js).
import { ordered, inScene, actName, sceneName, actLabel, sceneLabel, isAutoTitle, posIndex, posLabel, newSceneId, freeSpot } from './model.js';

const $ = id => document.getElementById(id);
let app;
let tab = 'plan';
let sorting = false; // pestaña Obra en modo «Reordenar»

export const currentTab = () => tab;

// Crea un elemento. Las props que empiezan por «on» son manejadores; el resto, propiedades o atributos.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.filter(c => c !== null && c !== undefined && c !== false));
  return el;
}
const btn = (content, onclick, props = {}) => h('button', { type: 'button', onclick, ...props }, ...[].concat(content));
const badge = c => h('span', { className: 'num' + (c.type === 'addams' ? ' type-addams' : '') }, String(c.number));

export function initEditor(api) {
  app = api;
  for (const b of $('admin-tabs').children) b.addEventListener('click', () => setTab(b.dataset.tab));
  $('pos-dup').addEventListener('click', () => addPosition(app.scene(), true));
  $('pos-new').addEventListener('click', () => addPosition(app.scene(), false));
  $('pos-edit').addEventListener('click', () => positionSheet(app.scene()));
}

export function setTab(name) {
  tab = name;
  sorting = false;
  app.render();
  window.scrollTo(0, 0);
}

export function renderEditor() {
  const admin = app.isAdmin();
  if (!admin) tab = 'plan';
  for (const t of ['plan', 'cast', 'play']) {
    document.body.classList.toggle(`tab-${t}`, admin && tab === t);
    $(`admin-${t}`).hidden = !admin || tab !== t;
  }
  $('admin-tabs').hidden = !admin;
  // En admin, «Nombres» comparte fila con el zoom para ahorrar altura
  const names = $('names-btn'), home = $(admin ? 'zoom-ctl' : 'plan-bar');
  if (names.parentElement !== home) { if (admin) home.prepend(names); else home.append(names); }
  for (const b of $('admin-tabs').children) {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  if (!admin) return;
  if (tab === 'plan') renderBench();
  if (tab === 'cast') renderCastTab();
  if (tab === 'play') renderPlayTab();
}

// ---- Pestaña Plano: banquillo (quién está y quién no en esta posición) ----
export function renderBench() {
  if (!app.isAdmin()) return;
  const scene = app.scene(), cast = app.data().cast;
  const here = new Set(scene.positions.map(p => p.number));
  const chip = (c, on) => btn([badge(c), h('span', {}, c.name), h('i', { 'aria-hidden': 'true' }, on ? '✕' : '+')],
    () => togglePresence(c), {
      className: `chip ${on ? 'on' : 'off'}`,
      'aria-label': on ? `Sacar a ${c.name} de esta posición` : `Meter a ${c.name} en esta posición`,
    });
  const group = (title, on) => {
    const people = cast.filter(c => here.has(c.number) === on);
    return people.length > 0 && h('div', {}, h('h3', {}, `${title} (${people.length})`),
      h('div', { className: 'chips' }, ...people.map(c => chip(c, on))));
  };
  $('bench').replaceChildren(...[group('Fuera · toca para meter', false), group('En escena · toca para sacar', true)].filter(Boolean));
  if (!cast.length) $('bench').append(h('p', { className: 'hint' }, 'Aún no hay nadie en el elenco. Añade personas en la pestaña «Elenco».'));
}

function togglePresence(person) {
  const data = app.data(), scene = app.scene();
  const i = scene.positions.findIndex(p => p.number === person.number);
  if (i >= 0) {
    app.withUndo(`${person.name} sale de esta posición`, () => { app.scene().positions.splice(i, 1); });
    return;
  }
  // Si estaba en la posición anterior de la escena, entra en el mismo sitio
  const siblings = inScene(data, scene.act, scene.scene);
  const prev = siblings[siblings.indexOf(scene) - 1]?.positions.find(p => p.number === person.number);
  scene.positions.push({ number: person.number, ...freeSpot(scene.positions, prev) });
  app.commit();
  app.highlight(person.number);
}

// ---- Pestaña Elenco ----
function renderCastTab() {
  const data = app.data();
  const rows = data.cast.map(c => {
    const n = data.scenes.filter(s => s.positions.some(p => p.number === c.number)).length;
    const sub = [c.role, n === 1 ? '1 posición' : `${n} posiciones`].filter(Boolean).join(' · ');
    return h('li', {}, btn([badge(c), h('span', { className: 'who' }, h('b', {}, c.name || 'Sin nombre'), h('small', {}, sub)),
      h('i', { 'aria-hidden': 'true' }, '›')], () => personSheet(c), { className: 'card' }));
  });
  $('admin-cast').replaceChildren(
    btn('+ Añadir persona', () => personSheet(null), { className: 'wide' }),
    h('ul', { className: 'cards' }, ...rows),
  );
}

// ---- Hoja de edición genérica ----
function openSheet(title, fields, { onSave, extra = [] }) {
  const dialog = $('edit-sheet'), form = $('edit-form');
  const error = h('p', { className: 'error', role: 'alert' });
  $('edit-h').textContent = title;
  form.replaceChildren(...fields, error,
    h('button', { type: 'submit', className: 'primary' }, 'Guardar'),
    extra.length ? h('div', { className: 'row' }, ...extra) : '');
  form.onsubmit = e => {
    e.preventDefault();
    const msg = onSave();
    if (msg) { error.textContent = msg; return; }
    dialog.close();
  };
  if (!dialog.open) dialog.showModal();
  form.scrollTop = 0;
}
const closeSheet = () => $('edit-sheet').close();
const field = (text, input) => h('label', {}, text, input);
const textInput = (value, props = {}) => h('input', { type: 'text', value, autocomplete: 'off', ...props });
const numberInput = value => h('input', { type: 'number', min: '1', inputMode: 'numeric', value: String(value), required: true });

function personSheet(person) {
  const data = app.data();
  const next = Math.max(0, ...data.cast.map(c => c.number).filter(Number.isInteger)) + 1;
  const name = textInput(person?.name ?? '', { maxLength: 40, required: true, placeholder: 'Nombre de la persona' });
  const role = textInput(person?.role ?? '', { maxLength: 40, placeholder: 'opcional' });
  const code = textInput(String(person?.number ?? next), { maxLength: 3, required: true });
  const current = person?.type === 'addams' ? 'addams' : 'ancentros';
  const types = [['ancentros', 'Ancentros'], ['addams', 'Addams']].map(([value, text]) =>
    h('label', { className: `type ${value}` }, h('input', { type: 'radio', name: 'type', value, checked: value === current }), text));

  const onSave = () => {
    const raw = code.value.trim();
    const number = /^\d+$/.test(raw) ? +raw : raw;
    if (!name.value.trim()) return 'Falta el nombre.';
    if (number === '' || number === 0) return 'El código no puede estar vacío ni ser 0.';
    const other = data.cast.find(c => c !== person && c.number === number);
    if (other) return `El código ${number} ya lo tiene ${other.name}.`;
    const values = { number, name: name.value.trim(), role: role.value.trim(), type: types.find(t => t.firstChild.checked).firstChild.value };
    if (!person) data.cast.push(values);
    else {
      if (person.number !== number) {
        for (const sc of data.scenes) for (const p of sc.positions) if (p.number === person.number) p.number = number;
        app.forgetSymmetry();
      }
      Object.assign(person, values);
    }
    app.commit();
  };
  const remove = person && btn('Eliminar del elenco', () => {
    closeSheet();
    app.forgetSymmetry();
    app.withUndo(`${person.name || 'Persona'} (${person.number}) eliminada del elenco`, () => {
      data.cast = data.cast.filter(c => c !== person);
      for (const sc of data.scenes) sc.positions = sc.positions.filter(p => p.number !== person.number);
    });
  }, { className: 'danger' });

  openSheet(person ? 'Editar persona' : 'Nueva persona', [
    field('Nombre', name),
    field('Personaje', role),
    field('Código en el círculo (máx. 3)', code),
    h('fieldset', {}, h('legend', {}, 'Tipo'), ...types),
  ], { onSave, extra: remove ? [remove] : [] });
}

// ---- Posiciones, escenas y actos ----
// Nueva posición justo detrás de `after` (vacía o copiando círculos y notas).
function addPosition(after, copy) {
  const data = app.data();
  const scene = {
    id: newSceneId(data), act: after.act, scene: after.scene,
    actName: actName(data, after.act), sceneName: sceneName(data, after.act, after.scene),
    title: `Posición ${inScene(data, after.act, after.scene).length + 1}`,
    notes: copy ? after.notes || '' : '',
    positions: copy ? structuredClone(after.positions) : [],
  };
  data.scenes.splice(data.scenes.indexOf(after) + 1, 0, scene);
  goTo(scene, copy ? 'Posición duplicada: mueve lo que cambie' : 'Posición vacía creada: mete gente desde abajo');
}

// Primera posición de una escena nueva (en un acto existente o nuevo).
function addScene(act) {
  const data = app.data();
  const nums = data.scenes.filter(s => s.act === act).map(s => s.scene);
  const scene = { id: newSceneId(data), act, scene: Math.max(0, ...nums) + 1, actName: actName(data, act), sceneName: '',
    title: 'Posición 1', notes: '', positions: [] };
  data.scenes.push(scene);
  goTo(scene, `Creada: Acto ${act} · Escena ${scene.scene}`);
}

function goTo(scene, message) {
  app.select(scene.id);
  tab = 'plan';
  sorting = false;
  app.commit();
  window.scrollTo(0, 0);
  if (message) app.toast(message);
}

function positionSheet(s) {
  const data = app.data();
  const n = posIndex(data, s);
  const title = textInput(isAutoTitle(s.title) ? '' : s.title, { maxLength: 80, placeholder: `Posición ${n}` });
  const notes = h('textarea', { rows: 3, maxLength: 1000, value: s.notes || '' });
  const places = [...new Map(ordered(data).map(x => [`${x.act}.${x.scene}`, x])).values()];
  const place = h('select', {}, ...places.map(x => h('option', {
    value: `${x.act}.${x.scene}`, selected: x.act === s.act && x.scene === s.scene,
  }, `${actLabel(data, x.act)} · ${sceneLabel(data, x.act, x.scene)}`)));

  const onSave = () => {
    const [act, scene] = place.value.split('.').map(Number);
    s.notes = notes.value.trim();
    s.title = title.value.trim() || `Posición ${n}`;
    if (act !== s.act || scene !== s.scene) {
      // Toma los nombres del destino y queda al final de esa escena
      const names = { actName: actName(data, act), sceneName: sceneName(data, act, scene) };
      data.scenes.splice(data.scenes.indexOf(s), 1);
      Object.assign(s, { act, scene, ...names });
      if (!title.value.trim()) s.title = `Posición ${inScene(data, act, scene).length + 1}`;
      data.scenes.push(s);
    }
    app.commit();
  };
  const del = btn('Borrar posición', () => {
    closeSheet();
    app.withUndo(`${posLabel(data, s)} borrada`, () => removeScenes([s]));
  }, { className: 'danger', disabled: data.scenes.length <= 1 });

  openSheet(`Posición ${n}`, [field('Título', title), field('Notas', notes), field('Escena a la que pertenece', place)],
    { onSave, extra: [btn('Duplicar', () => { closeSheet(); addPosition(s, true); }), del] });
}

// Borra entradas y, si estaba entre ellas la actual, selecciona la que queda en su lugar.
function removeScenes(list) {
  const data = app.data();
  const order = ordered(data);
  const cur = app.scene();
  data.scenes = data.scenes.filter(s => !list.includes(s));
  if (list.includes(cur)) {
    const rest = order.filter(s => !list.includes(s));
    app.select((rest.find(s => order.indexOf(s) > order.indexOf(cur)) || rest[rest.length - 1]).id);
  }
}

function sceneSheet(act, num) {
  const data = app.data();
  const entries = inScene(data, act, num);
  const name = textInput(sceneName(data, act, num), { maxLength: 60, placeholder: 'opcional' });
  const actIn = numberInput(act), numIn = numberInput(num);
  const onSave = () => {
    const a = parseInt(actIn.value, 10), n = parseInt(numIn.value, 10);
    if (!(a >= 1 && n >= 1)) return 'Acto y escena deben ser enteros positivos.';
    const moved = a !== act || n !== num;
    if (moved && inScene(data, a, n).length) return `Ya existe la escena ${n} del acto ${a}.`;
    const names = { actName: a === act ? actName(data, act) : actName(data, a), sceneName: name.value.trim() };
    for (const s of entries) Object.assign(s, { act: a, scene: n, ...names });
    app.commit();
  };
  const del = btn('Borrar escena', () => {
    closeSheet();
    app.withUndo(`Escena ${num} borrada (${entries.length} pos.)`, () => removeScenes(entries));
  }, { className: 'danger', disabled: data.scenes.length <= entries.length });
  openSheet(`Acto ${act} · Escena ${num}`, [
    field('Nombre de la escena', name),
    h('div', { className: 'nums' }, field('Acto', actIn), field('Escena', numIn)),
  ], { onSave, extra: [del] });
}

function actSheet(act) {
  const data = app.data();
  const name = textInput(actName(data, act), { maxLength: 60, placeholder: 'opcional' });
  openSheet(`Acto ${act}`, [field('Nombre del acto', name)], {
    onSave: () => {
      for (const s of data.scenes) if (s.act === act) s.actName = name.value.trim();
      app.commit();
    },
  });
}

// Reordenar: intercambia dos posiciones de la misma escena, o los números de dos escenas del mismo acto.
function swapPositions(a, b) {
  app.withUndo('Posición movida', () => {
    const list = app.data().scenes, i = list.indexOf(a), j = list.indexOf(b);
    [list[i], list[j]] = [list[j], list[i]];
  });
}
function swapScenes(act, a, b) {
  app.withUndo('Escena movida', () => {
    const data = app.data(), first = inScene(data, act, a), second = inScene(data, act, b);
    for (const s of first) s.scene = b;
    for (const s of second) s.scene = a;
  });
}

// ---- Pestaña Obra: índice de actos, escenas y posiciones ----
function renderPlayTab() {
  const data = app.data(), cur = app.scene();
  const arrows = (list, i, swap, what) => [
    btn('↑', () => swap(list[i], list[i - 1]), { className: 'icon', disabled: i === 0, 'aria-label': `Subir ${what}` }),
    btn('↓', () => swap(list[i], list[i + 1]), { className: 'icon', disabled: i === list.length - 1, 'aria-label': `Bajar ${what}` }),
  ];
  const acts = [...new Set(ordered(data).map(s => s.act))];
  const blocks = acts.map(act => {
    const nums = [...new Set(ordered(data).filter(s => s.act === act).map(s => s.scene))];
    const scenes = nums.map((num, i) => {
      const entries = inScene(data, act, num);
      const head = h('header', {}, h('h4', {}, sceneLabel(data, act, num)),
        ...(sorting ? arrows(nums, i, (a, b) => swapScenes(act, a, b), `escena ${num}`)
          : [btn('✎', () => sceneSheet(act, num), { className: 'icon', 'aria-label': `Editar escena ${num} del acto ${act}` })]));
      const rows = entries.map((s, j) => h('li', { className: s === cur ? 'cur' : '' },
        btn(posLabel(data, s), () => goTo(s), { className: 'go' }),
        h('small', {}, `${s.positions.length} en escena`),
        ...(sorting ? arrows(entries, j, swapPositions, `posición ${j + 1}`)
          : [btn('⋯', () => positionSheet(s), { className: 'icon', 'aria-label': `Opciones de la posición ${j + 1}` })])));
      return h('div', { className: 'scn' }, head, h('ul', {}, ...rows),
        !sorting && btn('+ Posición', () => addPosition(entries[entries.length - 1], false), { className: 'add' }));
    });
    return h('section', { className: 'act' },
      h('header', {}, h('h3', {}, actLabel(data, act)),
        !sorting && btn('✎', () => actSheet(act), { className: 'icon', 'aria-label': `Editar acto ${act}` })),
      ...scenes,
      !sorting && btn(`+ Escena en el acto ${act}`, () => addScene(act), { className: 'wide' }));
  });
  $('admin-play').replaceChildren(
    btn(sorting ? '✓ Listo' : '⇅ Reordenar', () => { sorting = !sorting; renderPlayTab(); }, { className: 'sort', 'aria-pressed': String(sorting) }),
    ...blocks,
    ...(sorting ? [] : [
      btn('+ Acto nuevo', () => addScene(Math.max(...acts) + 1), { className: 'wide' }),
      h('div', { className: 'backup' }, h('h3', {}, 'Copia de seguridad'),
        h('div', { className: 'row' }, btn('Descargar copia', app.downloadBackup), btn('Restaurar copia', () => $('backup-file').click()))),
    ]),
  );
}
