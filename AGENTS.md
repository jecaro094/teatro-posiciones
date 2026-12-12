# Teatro Posiciones — guía para agentes

## Qué es
Web móvil sencilla para gestionar posiciones de un elenco de teatro amateur (<15 personas, <15 escenas).
Cada persona tiene un número asignado; cada escena tiene un plano de escenario con los números colocados.

## Reglas de producto
- **Elenco (solo lectura):** con el enlace elige escena y ve el plano. Toca un círculo → nombre.
- **Admin (único que edita):** gestiona elenco (número/nombre), escenas (crear/renombrar/reordenar/borrar) y arrastra círculos.
- Plano: rectángulo con fondo arriba y público abajo, círculos numerados, posiciones en % (x,y).
- Opcional: notas por escena, exportar a imagen/PDF.

## Stack
HTML + CSS + JS (módulos ES) sin dependencias ni build. Mobile-first, botones ≥44px, modo claro/oscuro con variables CSS.

## Estructura
- `index.html` — página única de la app
- `ayuda.html`, `ayuda-admin.html` — ayuda del elenco y del admin (HTML estático; `css/ayuda.css`, capturas en `img/ayuda/`). El botón «?» abre una u otra según el modo
- `css/styles.css` — estilos y tokens de tema
- `js/app.js` — arranque; `stage.js` — plano; `admin.js` — acceso admin (tokens); `editor.js` — interfaz admin; `model.js` — consultas sobre actos/escenas/posiciones; `storage.js` — capa de datos
- `data/sample.json` — datos de ejemplo (elenco + escenas + posiciones)
- `docs/` — notas de diseño

## Decisiones y límites
- Despliegue: **GitHub Pages** (web estática) + **Supabase** (datos). Ver `docs/despliegue.md`.
- `storage.js` es la única capa de persistencia (Supabase por RPC con token; sin `SUPABASE_URL`, `localStorage`/`sample.json`).
- La seguridad de edición se valida en el servidor: funciones SQL `SECURITY DEFINER` que comprueban el sha256 del token
  (`docs/supabase.sql`). Las tablas no son accesibles directamente. Acceso por enlace: `?v=` (elenco, lectura) y `?k=` (admin).
- Nunca commitear tokens en claro ni claves `secret`/`service_role`. `js/config.js` solo lleva URL y clave publishable.
- El elenco se actualiza solo (polling de `get_version` cada 20 s); el admin no, para no pisar ediciones.
- Mantenerlo simple: no añadir frameworks sin necesidad.

## Interfaz
- Tema Addams (gótico elegante), claro y oscuro vía variables CSS. Plano: cortinas (fondo), tablado y foso de butacas (público).
- Navegación: barra fija inferior (‹ · «Acto · Escena / Posición n/m» · ›); tocar el centro abre la hoja «Ir a…» (toda la obra por acto/escena). Deslizar sobre el plano también cambia de posición.
- Elenco: «¿Quién eres?» se pregunta una vez (`teatro:asked`), resalta tu círculo y tu fila. Botón Nombres/Números (`teatro:names`). La lista del elenco (solo lectura) muestra solo a quien está en la posición, en dos columnas (tu fila arriba), con «Fuera de esta posición (n)» plegado; tocar una fila localiza su círculo. El admin usa su propia interfaz (ver abajo).
- Zoom del plano (×1–×4): pellizco/arrastre en táctil, Ctrl/⌘+rueda en ratón, botones + − y «Ajustar» (encuadra los círculos de la posición). Solo se amplía el fondo (`.bg`); los círculos mantienen su tamaño: `left = --tx + --x·--k` en CSS (`stage.js`). Al cambiar de posición vuelve a 1×, salvo en el elenco si hay círculos que se solapan: entonces entra ya encuadrado (`isCrowded` + `fitView`, vista «auto»: no bloquea el scroll ni el deslizar). Con zoom manual se desactiva el deslizar entre posiciones. Plano 1:1 en móvil vertical.
- Los círculos son `<button>` de 44 px. Cortinas de carga solo la primera vez por sesión.
- Admin (móvil primero), tres pestañas fijas arriba:
  - **Plano:** círculos arrastrables (imán al eje central; flechas del teclado mueven 1 %, Mayús 5 %), «Duplicar», «+ Vacía», «Título y notas», banquillo de chips para meter/sacar gente (entra donde estaba en la posición anterior o en un hueco libre) y «Simetrizar».
  - **Elenco:** una fila por persona; la ficha se edita en una hoja con «Guardar».
  - **Obra:** índice actos → escenas → posiciones; hojas para editar cada uno, «Reordenar» (↑↓ dentro de su escena/acto), crear acto/escena/posición y copias JSON.
- Admin: indicador de guardado con reintento (escrituras serializadas), borrar/mover con «Deshacer» en vez de `confirm()`, errores en toast o dentro de la hoja (no `alert`).

## Pendiente (TODO)
Exportar a imagen, dos columnas en escritorio, prueba manual en móvil real (los cambios de UX se probaron solo en Chrome de escritorio/headless).

## Tipos de círculo
Cada persona del elenco tiene `type`: `ancentros` (amarillo, por defecto si falta) o `addams` (morado). Se edita en modo admin desde la lista del elenco. Colores en `css/styles.css` (`--ancentros-*`, `--addams-*`).
