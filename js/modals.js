/* ===== VENTANAS: país/período, ficha, crear/editar, CSV ===== */

/* ----- Editar país ----- */

/* v9.07: ubicación en el mapa por nombre (o código). Se guarda como códigos ISO en country.mapCodes */
const MAP_ALIASES = { 'ceilan': 'LK', 'ceylon': 'LK', 'siam': 'TH', 'persia': 'IR', 'zaire': 'CD', 'congo belga': 'CD', 'dahomey': 'BJ', 'alto volta': 'BF', 'abisinia': 'ET',
  'bechuanalandia': 'BW', 'tanganica': 'TZ', 'costa de oro': 'GH', 'costa del oro': 'GH', 'guinea espanola': 'GQ', 'sahara espanol': 'EH', 'rodesia': 'ZW', 'birmania': 'MM', 'myanmar': 'MM',
  'holanda': 'NL', 'paises bajos': 'NL', 'gran bretana': 'GB', 'inglaterra': 'GB', 'escocia': 'GB', 'gales': 'GB', 'estados unidos': 'US', 'eeuu': 'US', 'usa': 'US',
  'republica checa': 'CZ', 'chequia': 'CZ', 'costa de marfil': 'CI', 'swazilandia': 'SZ', 'esuatini': 'SZ', 'macedonia': 'MK', 'macedonia del norte': 'MK', 'turquia': 'TR',
  'timor oriental': 'TL', 'vaticano': 'VA', 'ciudad del vaticano': 'VA', 'corea del sur': 'KR', 'corea del norte': 'KP', 'rusia': 'RU', 'nuevas hebridas': 'VU', 'formosa': 'TW',
  'malaya': 'MY', 'cabo verde': 'CV', 'islas feroe': 'FO', 'kampuchea': 'KH', 'cote d ivoire': 'CI', 'republica del congo': 'CG', 'congo brazzaville': 'CG', 'congo kinshasa': 'CD' };
let _mapIndex = null;
function mapPlaceIndex() {
  if (_mapIndex) return _mapIndex;
  const idx = {}, list = [];
  let dnEs = null, dnEn = null;
  try { dnEs = new Intl.DisplayNames(['es'], { type: 'region' }); dnEn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
  Object.keys(ISO_A22NUM).forEach(a2 => {
    let es = ''; try { es = dnEs ? dnEs.of(a2) : ''; } catch (e) {}
    if (!es || es === a2) return;
    list.push({ a2, name: es });
    let en = ''; try { en = dnEn ? dnEn.of(a2) : ''; } catch (e) {}
    [es, en].forEach(n => { if (!n || n === a2) return; idx[flagNorm(n)] = a2; const m = n.match(/^(.*?)\s*\((.*?)\)/); if (m) { idx[flagNorm(m[1])] = a2; idx[flagNorm(m[2])] = a2; } });
  });
  Object.keys(MAP_ALIASES).forEach(k => { idx[flagNorm(k)] = MAP_ALIASES[k]; });
  list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return (_mapIndex = { idx, list });
}
function resolveMapPlace(tok) {
  const t = String(tok).trim(); if (!t) return '';
  if (/^[a-z]{2}$/i.test(t) && ISO_A22NUM[t.toUpperCase()]) return t.toUpperCase();
  const n = flagNorm(t), hit = mapPlaceIndex().idx[n];
  if (hit) return hit;
  const f = typeof flagLookup === 'function' ? flagLookup(t) : null;
  if (f && f.code) { const a = f.code.slice(0, 2).toUpperCase(); if (ISO_A22NUM[a]) return a; }
  return '';
}
function mapPlaceName(a2) { const e = mapPlaceIndex().list.find(x => x.a2 === a2); return e ? e.name : a2; }
function parseMapPlaces(str) {
  const v = String(str || '').trim(); if (!v) return { items: [] };
  const toks = /[,;]/.test(v) ? v.split(/[,;]+/) : (v.split(/\s+/).every(w => /^[a-z]{2}$/i.test(w)) ? v.split(/\s+/) : [v]);
  return { items: toks.map(t => t.trim()).filter(Boolean).map(tok => ({ tok, a2: resolveMapPlace(tok) })) };
}
function fillMapPlaceList() {
  const dl = document.getElementById('map-place-list');
  if (dl && !dl.options.length) dl.innerHTML = mapPlaceIndex().list.map(e => `<option value="${esc(e.name)}"></option>`).join('');
}
function updateMapPreview() {
  const box = document.getElementById('map-place-preview'); if (!box) return;
  const r = parseMapPlaces(document.getElementById('input-edit-country-map').value);
  box.innerHTML = r.items.map(it => it.a2
    ? `<span style="display:inline-block;margin:2px 4px 0 0;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(127,127,127,.2)">✓ ${esc(mapPlaceName(it.a2))}</span>`
    : `<span style="display:inline-block;margin:2px 4px 0 0;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(229,72,77,.18);color:#e5484d">? ${esc(it.tok)}</span>`).join('');
}
function openEditCountryModal() {
  const country = countryById(currentCountryId);
  if (!country) return;
  document.getElementById('input-edit-country-name').value = country.name;
  fillZoneSelect(country.continent || '');
  document.getElementById('input-edit-country-flag').value = country.flag || '';
  fillMapPlaceList();
  document.getElementById('input-edit-country-map').value = String(country.mapCodes || '').split(',').filter(Boolean).map(a => mapPlaceName(a.toUpperCase())).join(', ');
  updateMapPreview();
  pendingFlagImage = undefined;
  updateFlagPreview();
  pendingCardPhoto = undefined;
  pendingPassport = undefined; loadPassEditor(country.passport || '');
  loadCardPhotoEditor(country.photo || '');
  updateCardPhotoPreview();
  updateCountryMoveUI();
  pendingPeriodNames = {};
  renderCountryPeriodsList();
  document.getElementById('edit-country-modal').classList.remove('hidden');
}

/* ----- v7.08: los períodos se editan desde "Editar país" (sustituye al botón de editar época del Álbum) ----- */
let pendingPeriodNames = {};   // id de período → nombre escrito y aún sin guardar
function setPendingPeriodName(pid, v) { pendingPeriodNames[pid] = v; }
function renderCountryPeriodsList() {
  const box = document.getElementById('edit-country-periods');
  if (!box) return;
  const list = periodsOfCountry(currentCountryId);
  if (!list.length) { box.innerHTML = `<p class="xe-note">Este país aún no tiene períodos.</p>`; return; }
  box.innerHTML = list.map((p, i) => {
    const pid = jsArg(p.id), empty = coinsOfPeriod(p.id).length === 0;
    const val = pendingPeriodNames[p.id] !== undefined ? pendingPeriodNames[p.id] : p.name;
    return `<div class="xe-prow">
      <span class="xe-pn">${String(i + 1).padStart(2, '0')}</span>
      <input type="text" class="xe-in xe-pin" value="${esc(val)}" oninput="setPendingPeriodName('${pid}', this.value)" aria-label="Nombre del período">
      <button type="button" class="xe-ico xe-ico-s" onclick="moveCountryPeriod('${pid}', -1)" ${i === 0 ? 'disabled' : ''} title="Subir período" aria-label="Subir período"><i class="fa-solid fa-arrow-up"></i></button>
      <button type="button" class="xe-ico xe-ico-s" onclick="moveCountryPeriod('${pid}', 1)" ${i === list.length - 1 ? 'disabled' : ''} title="Bajar período" aria-label="Bajar período"><i class="fa-solid fa-arrow-down"></i></button>
      <button type="button" class="xe-ico xe-ico-s" onclick="openMovePeriodCountry('${pid}')" title="Cambiar de país" aria-label="Cambiar este período de país"><i class="fa-solid fa-right-left"></i></button>
      <button type="button" class="xe-ico xe-ico-s" onclick="addCoinToPeriodFromCountryModal('${pid}')" title="Añadir moneda a este período" aria-label="Añadir moneda a este período"><i class="fa-solid fa-plus"></i></button>
      ${empty
        ? `<button type="button" class="xe-ico xe-ico-s xe-ico-del" onclick="deleteEmptyPeriodFromCountryModal('${pid}')" title="Eliminar período vacío" aria-label="Eliminar período vacío"><i class="fa-solid fa-trash"></i></button>`
        : `<span class="xe-ico-s xe-ph" aria-hidden="true"></span>`}
    </div>`;
  }).join('');
}
function moveCountryPeriod(periodId, direction) {
  movePeriod(periodId, direction);   // guarda y repinta
  renderCountryPeriodsList();
}
function addCoinToPeriodFromCountryModal(periodId) {
  if (!periodById(periodId)) return;
  openCreateModal(periodId);   // la ficha nueva se abre por encima; esta ventana queda debajo con sus cambios
}
/* ----- v8.46: cambiar un período (con sus monedas) a otro país, existente o nuevo ----- */
let movePeriodId = '';
function openMovePeriodCountry(pid) {
  const p = periodById(pid); if (!p) return;
  movePeriodId = pid;
  document.getElementById('move-period-name').textContent = p.name;
  document.getElementById('move-period-list').innerHTML = countries.filter(c => c.id !== p.countryId)
    .map(c => `<option value="${esc(prettyName(c.name))}"></option>`).join('');
  const inp = document.getElementById('move-period-input'); inp.value = '';
  document.getElementById('move-period-modal').classList.remove('hidden');
  setTimeout(() => inp.focus(), 50);
}
function closeMovePeriodCountry() { document.getElementById('move-period-modal').classList.add('hidden'); movePeriodId = ''; }
async function confirmMovePeriodCountry() {
  const p = periodById(movePeriodId); if (!p) { closeMovePeriodCountry(); return; }
  const name = document.getElementById('move-period-input').value.trim();
  if (!name) { alert('Escribe o elige el país de destino.'); return; }
  const from = countryById(p.countryId);
  const existing = findCountryByName(name);
  if (existing && existing.id === p.countryId) { alert('El período ya está en ese país.'); return; }
  const dest = existing || getOrCreateCountry(name);
  if (!existing && from && from.continent) dest.continent = from.continent;
  const twin = findPeriodByName(dest.id, p.name);
  const cs = coinsOfPeriod(p.id);
  if (twin && !confirm(`"${prettyName(dest.name)}" ya tiene un período "${p.name}". ¿Unir las monedas en ese período?`)) return;
  if (twin) {
    cs.forEach(c => { c.countryId = dest.id; c.periodId = twin.id; c.order = nextCoinOrder(twin.id); });
    if (Array.isArray(p.notes) && p.notes.length) twin.notes = [...(twin.notes || []), ...p.notes];   // v8.54: no perder las notas al unir
    periods = periods.filter(x => x.id !== p.id);
  } else {
    p.countryId = dest.id;
    p.order = periodsOfCountry(dest.id).filter(x => x.id !== p.id).reduce((mx, x) => Math.max(mx, x.order ?? 0), -1) + 1;
    cs.forEach(c => { c.countryId = dest.id; });
  }
  delete pendingPeriodNames[p.id];
  if (from && periodsOfCountry(from.id).length === 0) from.keep = true;
  if (albumPeriodId === p.id) albumPeriodId = '';
  closeMovePeriodCountry();
  try { if (cs.length) await putCoinsToDB(cs); } catch (e) { console.error(e); }
  await persistMeta();
  render();
  renderCountryPeriodsList();
}
function deleteEmptyPeriodFromCountryModal(periodId) {
  const p = periodById(periodId);
  if (!p) return;
  if (coinsOfPeriod(periodId).length > 0) { alert('Este período tiene monedas: solo se pueden eliminar períodos vacíos.'); return; }
  if (!confirm(`¿Eliminar el período "${p.name}"? Está vacío.`)) return;
  const owner = countryById(p.countryId);
  periods = periods.filter(x => x.id !== periodId);
  delete pendingPeriodNames[periodId];
  if (owner && periodsOfCountry(owner.id).length === 0) owner.keep = true;   // el país se conserva (se elimina desde esta misma ventana)
  if (albumPeriodId === periodId) albumPeriodId = '';
  persistMeta();
  render();
  renderCountryPeriodsList();
}
// Valida los nombres de período escritos (no vacíos ni repetidos) y los aplica; false si hay algún error
function applyPendingPeriodNames() {
  const list = periodsOfCountry(currentCountryId);
  const names = list.map(p => {
    const raw = pendingPeriodNames[p.id];
    return { p, name: raw === undefined ? p.name : String(raw).trim() };
  });
  if (names.some(x => !x.name)) { alert('Un período no puede quedarse sin nombre.'); return false; }
  const seen = new Set();
  for (const x of names) {
    const k = normName(x.name);
    if (seen.has(k)) { alert(`Hay dos períodos con el nombre «${x.name}» en este país.`); return false; }
    seen.add(k);
  }
  names.forEach(x => { if (x.name !== x.p.name) x.p.name = x.name; });
  pendingPeriodNames = {};
  return true;
}

/* ----- Tarjeta del país en Explorar: foto ----- */
let pendingPassport;                       // v9.18: imagen del pasaporte (undefined = sin cambios, '' = quitar, 'data:…' = nueva)
// Editor del pasaporte: recuadro vertical con proporción de pasaporte (0,705); se arrastra y se hace zoom, se recorta lo que se ve (sin márgenes)
const PASS_W = 705, PASS_H = 1000;
let passEdit = { img: null, zoom: 1, ox: .5, oy: .5, dirty: false }, passDragBound = false;
function passEditDraw(ctx, W, H) {
  const e = passEdit, img = e.img, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const sc = Math.max(W / iw, H / ih) * e.zoom, dw = iw * sc, dh = ih * sc;
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, (W - dw) * e.ox, (H - dh) * e.oy, dw, dh);
}
function updatePassEditor() {
  const box = document.getElementById('pass-image-preview'), cv = document.getElementById('pass-image-canvas'); if (!box || !cv) return;
  const has = !!passEdit.img;
  box.classList.toggle('xp-nophoto', !has);
  const em = document.getElementById('pass-image-empty'); if (em) em.style.display = has ? 'none' : '';
  const zr = document.getElementById('pass-image-zoomrow'); if (zr) zr.style.display = has ? '' : 'none';
  if (has) passEditDraw(cv.getContext('2d'), cv.width, cv.height);
  bindPassDrag();
}
function loadPassEditor(src) {
  passEdit = { img: null, zoom: 1, ox: .5, oy: .5, dirty: false };
  const z = document.getElementById('pass-image-zoom'); if (z) z.value = 1;
  updatePassEditor();
  if (!src) return;
  const img = new Image();
  img.onload = () => { if (passEdit.dirty || passEdit.img) return; passEdit.img = img; updatePassEditor(); };
  img.src = src;
}
function onPassImageSelected(input) {
  const file = input.files[0]; input.value = '';
  readImageAsDataURL(file, 1600, 0.9, url => {
    const img = new Image();
    img.onload = () => { passEdit = { img, zoom: 1, ox: .5, oy: .5, dirty: true }; const z = document.getElementById('pass-image-zoom'); if (z) z.value = 1; updatePassEditor(); };
    img.src = url;
  });
}
function onPassImageZoom(v) { if (!passEdit.img) return; passEdit.zoom = Math.max(1, parseFloat(v) || 1); passEdit.dirty = true; updatePassEditor(); }
function clearPassImage() { passEdit = { img: null, zoom: 1, ox: .5, oy: .5, dirty: false }; pendingPassport = ''; const z = document.getElementById('pass-image-zoom'); if (z) z.value = 1; updatePassEditor(); }
function finalizePassport() {
  const e = passEdit; if (!e.img || !e.dirty) return;
  const cv = document.createElement('canvas'); cv.width = PASS_W; cv.height = PASS_H;
  passEditDraw(cv.getContext('2d'), PASS_W, PASS_H);
  let url = cv.toDataURL('image/webp', 0.85); if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', 0.85);
  pendingPassport = url; e.dirty = false;
}
function bindPassDrag() {
  const box = document.getElementById('pass-image-preview'); if (!box || passDragBound) return; passDragBound = true;
  let last = null;
  box.addEventListener('pointerdown', ev => { if (!passEdit.img) return; last = { x: ev.clientX, y: ev.clientY }; box.setPointerCapture(ev.pointerId); box.style.cursor = 'grabbing'; });
  box.addEventListener('pointermove', ev => {
    if (!last || !passEdit.img) return;
    const r = box.getBoundingClientRect(), e = passEdit, img = e.img, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const sc = Math.max(r.width / iw, r.height / ih) * e.zoom, ovx = iw * sc - r.width, ovy = ih * sc - r.height;
    if (ovx > .5) e.ox = Math.min(1, Math.max(0, e.ox - (ev.clientX - last.x) / ovx));
    if (ovy > .5) e.oy = Math.min(1, Math.max(0, e.oy - (ev.clientY - last.y) / ovy));
    last = { x: ev.clientX, y: ev.clientY }; e.dirty = true; updatePassEditor();
  });
  const end = () => { last = null; box.style.cursor = ''; };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
}
let pendingCardPhoto;                       // undefined = sin cambios, '' = quitar, 'data:…' = nueva

// Lee una imagen, la reduce y la devuelve como data URL (WebP conserva la transparencia de las monedas recortadas)
function readImageAsDataURL(file, maxDim, quality, cb) {
  if (!file) return;
  if (!file.type.startsWith('image/')) { alert('Elige un archivo de imagen.'); return; }
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
      const k = Math.min(1, maxDim / Math.max(w0, h0));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w0 * k));
      canvas.height = Math.max(1, Math.round(h0 * k));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      let url = canvas.toDataURL('image/webp', quality);
      if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/png');   // navegadores sin WebP
      cb(url);
    };
    img.onerror = () => alert('No se pudo leer la imagen.');
    img.src = e.target.result;
  };
  reader.onerror = () => alert('No se pudo leer el archivo.');
  reader.readAsDataURL(file);
}

/* Encuadre de la foto: se arrastra y se hace zoom sobre un recuadro con las mismas proporciones que la foto de la tarjeta (212×164);
   al guardar se recorta exactamente lo que se ve, así no depende de cómo se ajuste la imagen en la tarjeta. */
const CARD_PHOTO_W = 636, CARD_PHOTO_H = 492;
let cardPhotoEdit = { img: null, zoom: 1, ox: 0.5, oy: 0.5, dirty: false };
let cardPhotoDragBound = false;

function cardPhotoDraw(ctx, W, H) {
  const e = cardPhotoEdit, img = e.img;
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const sc = Math.max(W / iw, H / ih) * e.zoom;
  const dw = iw * sc, dh = ih * sc;
  ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(img, (W - dw) * e.ox, (H - dh) * e.oy, dw, dh);
  return { dw, dh };
}

function updateCardPhotoPreview() {
  const box = document.getElementById('card-photo-preview');
  const cv = document.getElementById('card-photo-canvas');
  if (!box || !cv) return;
  const has = !!cardPhotoEdit.img;
  box.classList.toggle('xp-nophoto', !has);
  const empty = document.getElementById('card-photo-empty');
  if (empty) empty.style.display = has ? 'none' : '';
  const zr = document.getElementById('card-photo-zoomrow');
  if (zr) zr.style.display = has ? '' : 'none';
  if (has) cardPhotoDraw(cv.getContext('2d'), cv.width, cv.height);
  bindCardPhotoDrag();
}

function loadCardPhotoEditor(src) {
  cardPhotoEdit = { img: null, zoom: 1, ox: 0.5, oy: 0.5, dirty: false };
  const z = document.getElementById('card-photo-zoom'); if (z) z.value = 1;
  updateCardPhotoPreview();
  if (!src) return;
  const img = new Image();
  img.onload = () => { if (cardPhotoEdit.dirty || cardPhotoEdit.img) return; cardPhotoEdit.img = img; updateCardPhotoPreview(); };
  img.src = src;
}

function onCardPhotoSelected(input) {
  const file = input.files[0];
  input.value = '';
  readImageAsDataURL(file, 1600, 0.85, url => {
    const img = new Image();
    img.onload = () => {
      cardPhotoEdit = { img, zoom: 1, ox: 0.5, oy: 0.5, dirty: true };
      const z = document.getElementById('card-photo-zoom'); if (z) z.value = 1;
      updateCardPhotoPreview();
    };
    img.src = url;
  });
}

function onCardPhotoZoom(v) {
  if (!cardPhotoEdit.img) return;
  cardPhotoEdit.zoom = Math.max(1, parseFloat(v) || 1);
  cardPhotoEdit.dirty = true;
  updateCardPhotoPreview();
}

function clearCardPhoto() {
  cardPhotoEdit = { img: null, zoom: 1, ox: 0.5, oy: 0.5, dirty: false };
  pendingCardPhoto = '';
  const z = document.getElementById('card-photo-zoom'); if (z) z.value = 1;
  updateCardPhotoPreview();
}

// Al guardar: si se ha tocado el encuadre, se genera la imagen recortada
function finalizeCardPhoto() {
  const e = cardPhotoEdit;
  if (!e.img || !e.dirty) return;
  const cv = document.createElement('canvas'); cv.width = CARD_PHOTO_W; cv.height = CARD_PHOTO_H;
  cardPhotoDraw(cv.getContext('2d'), CARD_PHOTO_W, CARD_PHOTO_H);
  let url = cv.toDataURL('image/webp', 0.85);
  if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', 0.85);
  pendingCardPhoto = url;
  e.dirty = false;
}

function bindCardPhotoDrag() {
  const box = document.getElementById('card-photo-preview');
  if (!box || cardPhotoDragBound) return;
  cardPhotoDragBound = true;
  let last = null;
  box.addEventListener('pointerdown', ev => { if (!cardPhotoEdit.img) return; last = { x: ev.clientX, y: ev.clientY }; box.setPointerCapture(ev.pointerId); box.style.cursor = 'grabbing'; });
  box.addEventListener('pointermove', ev => {
    if (!last || !cardPhotoEdit.img) return;
    const r = box.getBoundingClientRect(), e = cardPhotoEdit, img = e.img;
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const sc = Math.max(r.width / iw, r.height / ih) * e.zoom;
    const ovx = iw * sc - r.width, ovy = ih * sc - r.height;   // sobrante en píxeles de pantalla
    if (ovx > 0.5) e.ox = Math.min(1, Math.max(0, e.ox - (ev.clientX - last.x) / ovx));
    if (ovy > 0.5) e.oy = Math.min(1, Math.max(0, e.oy - (ev.clientY - last.y) / ovy));
    last = { x: ev.clientX, y: ev.clientY };
    e.dirty = true;
    updateCardPhotoPreview();
  });
  const end = () => { last = null; box.style.cursor = ''; };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
}

function closeEditCountryModal() {
  document.getElementById('edit-country-modal').classList.add('hidden');
}

function saveEditedCountryName() {
  const country = countryById(currentCountryId);
  const newName = document.getElementById('input-edit-country-name').value.trim();
  if (!country || !newName) { closeEditCountryModal(); return; }

  const clash = countries.find(c => c.id !== country.id && normName(c.name) === normName(newName));
  if (clash) { alert('Ya existe un país con este nombre.'); return; }

  const flagVal = document.getElementById('input-edit-country-flag').value.trim().toLowerCase();
  if (flagVal && !FLAG_CODE_RE.test(flagVal)) { alert('Código de bandera no válido. Usa el código ISO de 2 letras (es, fr, de…) o déjalo vacío para que sea automática.'); return; }
  const mp = parseMapPlaces(document.getElementById('input-edit-country-map').value);
  const badPl = mp.items.filter(it => !it.a2);
  if (badPl.length) { alert('Ubicación en el mapa: no reconozco «' + badPl.map(it => it.tok).join('», «') + '». Prueba con el nombre actual del país (p. ej. Sri Lanka) o con su código de 2 letras; o déjalo vacío para que sea automática.'); return; }
  const mapVal = [...new Set(mp.items.map(it => it.a2.toLowerCase()))];
  if (!applyPendingPeriodNames()) return;   // v7.08: nombres de período editados en esta ventana
  if (flagVal) country.flag = flagVal; else delete country.flag;
  if (mapVal.length) country.mapCodes = mapVal.join(','); else delete country.mapCodes;
  if (pendingFlagImage !== undefined) {
    if (pendingFlagImage) country.flagImage = pendingFlagImage; else delete country.flagImage;
    pendingFlagImage = undefined;
  }

  finalizePassport();
  if (pendingPassport !== undefined) { if (pendingPassport) country.passport = pendingPassport; else delete country.passport; pendingPassport = undefined; }
  finalizeCardPhoto();
  if (pendingCardPhoto !== undefined) {
    if (pendingCardPhoto) country.photo = pendingCardPhoto; else delete country.photo;
    pendingCardPhoto = undefined;
  }

  country.name = newName;
  const cont = document.getElementById('input-edit-country-continent').value;
  if (cont) country.continent = cont; else delete country.continent;
  persistMeta();
  closeEditCountryModal();
  render();
}

// Opción "Añadir período" dentro del menú Editar país (la ventana del país queda debajo con sus cambios sin guardar)
function addPeriodFromCountryModal() {
  if (!countryById(currentCountryId)) return;
  openAddPeriodModal(currentCountryId);
}

/* ----- Eliminar un país por completo (con doble confirmación) ----- */
async function deleteCurrentCountry() {
  const country = countryById(currentCountryId);
  if (!country) return;
  const ps = periodsOfCountry(country.id), cs = coinsOfCountry(country.id);
  const nombre = prettyName(country.name);
  const resumen = `${ps.length} ${ps.length === 1 ? 'período' : 'períodos'} y ${cs.length} ${cs.length === 1 ? 'moneda' : 'monedas'}`;
  if (!confirm(`¿Eliminar por completo "${nombre}"?\n\nSe borrarán ${resumen} (con sus imágenes). Esta acción no se puede deshacer.\n\nSi lo necesitas, exporta antes una copia de seguridad.`)) return;
  if (!confirm(`Segunda confirmación: "${nombre}" y todo su contenido se eliminarán definitivamente.\n\n¿Seguro que quieres continuar?`)) return;

  const id = country.id;
  const coinIds = cs.map(c => c.id);
  coins = coins.filter(c => c.countryId !== id);
  coinIds.forEach(cid => { forgetImageUrl(imgKey(cid, 'front')); forgetImageUrl(imgKey(cid, 'back')); });
  await Promise.all(coinIds.map(cid => deleteCoinFromDB(cid)));
  periods = periods.filter(p => p.countryId !== id);
  countries = countries.filter(c => c.id !== id);
  await persistMeta();
  delete indiceCollapsedCountries[id];
  currentCountryId = null;
  albumPeriodId = ''; albumGroup = '';
  activeCoinId = null;
  movingCoinId = null;
  closeEditCountryModal();
  render();
}

/* ----- Editar período ----- */
function openEditPeriodModal(periodId) {
  const p = periodById(periodId);
  if (!p) return;
  pendingNewPeriodCountry = '';
  document.getElementById('edit-period-title').innerText = 'Editar Período';
  document.getElementById('edit-period-move-box').classList.remove('hidden');
  // Solo se puede eliminar un período que no tenga monedas
  const del = document.getElementById('btn-period-delete');
  del.classList.toggle('hidden', coinsOfPeriod(p.id).length > 0);
  del.classList.toggle('flex', coinsOfPeriod(p.id).length === 0);
  document.getElementById('input-edit-period-old').value = p.id;
  document.getElementById('input-edit-period-name').value = p.name;
  document.getElementById('input-edit-period-years').value = p.years || '';
  updatePeriodMoveUI(p.id);
  const add = document.getElementById('btn-period-addcoin');
  add.classList.remove('hidden'); add.classList.add('flex');
  document.getElementById('edit-period-modal').classList.remove('hidden');
}

/* ----- Añadir período a un país (puede quedarse vacío, como marcador de posición) ----- */
let pendingNewPeriodCountry = '';
function openAddPeriodModal(countryId) {
  if (!countryById(countryId)) return;
  pendingNewPeriodCountry = countryId;
  document.getElementById('input-edit-period-old').value = '';
  document.getElementById('input-edit-period-name').value = '';
  document.getElementById('input-edit-period-years').value = '';
  document.getElementById('edit-period-title').innerText = 'Nuevo Período';
  document.getElementById('edit-period-move-box').classList.add('hidden');
  const del = document.getElementById('btn-period-delete');
  del.classList.add('hidden'); del.classList.remove('flex');
  const add = document.getElementById('btn-period-addcoin');
  add.classList.add('hidden'); add.classList.remove('flex');
  document.getElementById('edit-period-modal').classList.remove('hidden');
  setTimeout(() => { const i = document.getElementById('input-edit-period-name'); if (i) i.focus(); }, 50);
}

/* v8.38: notas de período (ver renderNoteCard en views-album.js) */
/* v8.42: la nota es una lista de bloques en orden: CONCEPTO ({title, text}) o IMAGEN de detalle ({image}). En la ficha, la imagen ocupa su propio hueco
   de lado a lado, como una burbuja más. Las flechas de cada bloque lo suben/bajan. */
function noteBlockHead(d, label) {
  const h = document.createElement('div'); h.className = 'xe-row xn-bhead'; h.style.gap = '6px';
  h.innerHTML = `${label}<button type="button" class="xe-ico xe-ico-s xn-up" title="Subir" aria-label="Subir"><i class="fa-solid fa-arrow-up"></i></button><button type="button" class="xe-ico xe-ico-s xn-down" title="Bajar" aria-label="Bajar"><i class="fa-solid fa-arrow-down"></i></button><button type="button" class="xe-ico xe-ico-s xn-del" title="Quitar" aria-label="Quitar"><i class="fa-solid fa-trash"></i></button>`;
  h.querySelector('.xn-up').onclick = () => { const p = d.previousElementSibling; if (p) d.parentNode.insertBefore(d, p); };
  h.querySelector('.xn-down').onclick = () => { const n = d.nextElementSibling; if (n) d.parentNode.insertBefore(n, d); };
  h.querySelector('.xn-del').onclick = () => {
    if (document.querySelectorAll('#note-sections .xn-sec').length > 1) d.remove();
    else if (d._kind === 'concept') { d.querySelector('.xn-sec-title').value = ''; }
    else if (d._kind === 'text') { d.querySelector('.xn-sec-body').value = ''; }
    else d.remove();
  };
  return h;
}
function noteSectionBlock(sec) {
  const d = document.createElement('div'); d.className = 'xn-sec';
  if (sec && sec.image) {
    d._kind = 'image'; d._image = sec.image;
    d.appendChild(noteBlockHead(d, '<span class="xn-blabel"><i class="fa-solid fa-image"></i> Imagen de detalle</span>'));
    d._pos = Number.isFinite(sec.pos) ? sec.pos : 50;
    const im = document.createElement('img'); im.className = 'xn-prev'; im.src = sec.image; im.alt = '';
    d.appendChild(im);
    return d;
  }
  if (sec && typeof sec.body === 'string') {   // v9.43: bloque de TEXTO (burbuja blanca, texto largo)
    d._kind = 'text';
    d.appendChild(noteBlockHead(d, '<span class="xn-blabel"><i class="fa-solid fa-align-left"></i> Texto</span>'));
    const tb = document.createElement('textarea'); tb.className = 'xe-in xn-sec-body'; tb.rows = 4; tb.maxLength = 1200;
    tb.placeholder = 'Texto largo (no es un título). Las líneas que empiecen por * o - salen como lista';
    tb.style.cssText = 'resize:vertical;line-height:1.35;margin-top:6px'; tb.value = sec.body;
    d.appendChild(tb);
    return d;
  }
  d._kind = 'concept'; d._imgs = Array.isArray(sec.images) ? sec.images.slice() : [];   // imágenes antiguas (8.41) dentro del concepto: se conservan
  d._text = sec.text || '';   // v9.43: el contexto ya no se edita, pero el de conceptos antiguos se conserva tal cual
  d.appendChild(noteBlockHead(d, '<input type="text" class="xe-in xe-strong xn-sec-title" maxlength="60" placeholder="Concepto (ej.: Corona de tres puntas)">'));
  d.querySelector('.xn-sec-title').value = sec.title || '';
  return d;
}
// Reduce la imagen a 640 px de ancho máximo (WebP) para que ocupe poco dentro de los datos de la nube
function noteImageFromFile(file, cb) {
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const MAX = 640, w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
      const k = Math.min(1, MAX / Math.max(w0, h0));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w0 * k)); cv.height = Math.max(1, Math.round(h0 * k));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      let url = cv.toDataURL('image/webp', 0.78);
      if (!url.startsWith('data:image/webp')) url = cv.toDataURL('image/jpeg', 0.8);
      cb(url);
    };
    img.onerror = () => alert('No se pudo leer la imagen.');
    img.src = e.target.result;
  };
  reader.onerror = () => alert('No se pudo leer el archivo.');
  reader.readAsDataURL(file);
}
function addNoteSection(sec) {
  const box = document.getElementById('note-sections');
  const el = noteSectionBlock(sec || {});
  box.appendChild(el);
  if (!sec) { const i = el.querySelector('.xn-sec-title'); if (i) i.focus(); el.scrollIntoView({ block: 'nearest' }); }
}
function addNoteText() {
  const el = noteSectionBlock({ body: '' });
  document.getElementById('note-sections').appendChild(el);
  const t = el.querySelector('.xn-sec-body'); if (t) t.focus();
  el.scrollIntoView({ block: 'nearest' });
}
function addNoteImage(input) {
  const f = input.files[0]; input.value = '';
  if (!f) return;
  if (!f.type.startsWith('image/')) { alert('Elige un archivo de imagen.'); return; }
  noteImageFromFile(f, url => {
    const el = noteSectionBlock({ image: url });
    document.getElementById('note-sections').appendChild(el);
    el.scrollIntoView({ block: 'nearest' });
  });
}
function openNoteModal(periodId, noteId) {
  const p = periodById(periodId); if (!p) return;
  const n = noteId ? (p.notes || []).find(x => x.id === noteId) : null;
  document.getElementById('note-period-id').value = periodId;
  document.getElementById('note-id').value = n ? n.id : '';
  const box = document.getElementById('note-sections'); box.innerHTML = '';
  const secs = n ? noteSections(n) : [];
  (secs.length ? secs : [{ title: '', text: '' }]).forEach(s => addNoteSection((s.image || typeof s.body === 'string') ? s : Object.assign({ title: '', text: '' }, s)));
  document.getElementById('note-modal-title').textContent = n ? 'Editar nota' : 'Nueva nota';
  document.getElementById('note-delete').classList.toggle('hidden', !n);
  document.getElementById('note-modal').classList.remove('hidden');
  setTimeout(() => { const i = box.querySelector('.xn-sec-title'); if (i) i.focus(); }, 50);
}
function closeNoteModal() { document.getElementById('note-modal').classList.add('hidden'); }
function saveNoteFromModal() {
  const p = periodById(document.getElementById('note-period-id').value); if (!p) return;
  const sections = [...document.querySelectorAll('#note-sections .xn-sec')].map(d => {
    if (d._kind === 'image') return { image: d._image, pos: d._pos };
    if (d._kind === 'text') return { body: d.querySelector('.xn-sec-body').value.replace(/\s+$/, '') };
    const s = { title: d.querySelector('.xn-sec-title').value.trim(), text: d._text || '' };
    if (d._imgs && d._imgs.length) s.images = d._imgs;
    return s;
  }).filter(s => typeof s.body === 'string' ? s.body.trim() : (s.image || s.title || (s.text && s.text.trim()) || (s.images && s.images.length)));
  if (sections.some(s => !s.image && typeof s.body !== 'string' && !s.title)) { alert('Cada concepto necesita su texto en la burbuja.'); return; }
  if (!sections.length) { alert('Escribe al menos un concepto o un texto.'); return; }
  if (!Array.isArray(p.notes)) p.notes = [];
  const id = document.getElementById('note-id').value;
  const n = id ? p.notes.find(x => x.id === id) : null;
  if (n) { n.sections = sections; delete n.title; delete n.text; }
  else p.notes.push({ id: newId(), sections });
  persistMeta();
  closeNoteModal();
  renderSections();
}
function deleteNoteFromModal() {
  const p = periodById(document.getElementById('note-period-id').value); if (!p) return;
  const id = document.getElementById('note-id').value; if (!id) return;
  if (!confirm('¿Eliminar esta nota?')) return;
  p.notes = (p.notes || []).filter(x => x.id !== id);
  if (!p.notes.length) delete p.notes;
  persistMeta();
  closeNoteModal();
  renderSections();
}

// Opción "Añadir moneda" dentro del menú Editar período
function addCoinFromPeriodModal() {
  const id = document.getElementById('input-edit-period-old').value;
  if (!periodById(id)) return;
  closeEditPeriodModal();
  openCreateModal(id);
}

// Elimina el período abierto en la ventana, solo si no tiene monedas
function deleteEmptyPeriodFromModal() {
  const id = document.getElementById('input-edit-period-old').value;
  const p = periodById(id);
  if (!p) return;
  if (coinsOfPeriod(id).length > 0) { alert('Este período tiene monedas: solo se pueden eliminar períodos vacíos.'); return; }
  if (!confirm(`¿Eliminar el período "${p.name}"? Está vacío.`)) return;
  const owner = countryById(p.countryId);
  periods = periods.filter(x => x.id !== id);
  // Si era el último período del país, el país se conserva (se elimina desde su ventana de edición)
  if (owner && periodsOfCountry(owner.id).length === 0) owner.keep = true;
  if (albumPeriodId === id) albumPeriodId = '';
  persistMeta();
  closeEditPeriodModal();
  render();
}

// Subir / bajar el período dentro de su país (desde la ventana de edición)
function updatePeriodMoveUI(periodId) {
  const p = periodById(periodId);
  const list = p ? periodsOfCountry(p.countryId) : [];
  const idx = list.findIndex(x => x.id === periodId);
  document.getElementById('btn-period-up').disabled = idx <= 0;
  document.getElementById('btn-period-down').disabled = idx < 0 || idx >= list.length - 1;
  document.getElementById('edit-period-pos').innerText = idx >= 0 ? `Posición ${idx + 1} de ${list.length}` : '';
}

function movePeriodFromModal(direction) {
  const id = document.getElementById('input-edit-period-old').value;
  const p = periodById(id);
  if (!p) return;
  currentCountryId = p.countryId;
  movePeriod(id, direction);
  updatePeriodMoveUI(id);
}

function closeEditPeriodModal() {
  pendingNewPeriodCountry = '';
  document.getElementById('edit-period-modal').classList.add('hidden');
}

function saveEditedPeriodName() {
  const oldId = document.getElementById('input-edit-period-old').value;
  const newName = document.getElementById('input-edit-period-name').value.trim();
  const yearsRaw = document.getElementById('input-edit-period-years').value.trim();
  const years = normPeriodYears(yearsRaw);
  if (yearsRaw && !years) { alert('Los años deben llevar al menos un año de 4 cifras (por ejemplo 1965-1990 o 1999-ACT).'); return; }

  // Modo "nuevo período"
  if (!oldId && pendingNewPeriodCountry) {
    const countryId = pendingNewPeriodCountry;
    if (!countryById(countryId) || !newName) { closeEditPeriodModal(); return; }
    if (findPeriodByName(countryId, newName)) { alert('Ya existe un período con este nombre en este país.'); return; }
    const np = getOrCreatePeriod(countryId, newName);
    np.keep = true;   // creado a mano: se conserva aunque no tenga monedas
    if (years) np.years = years;
    indiceCollapsedCountries[countryId] = false;   // en el Índice, el país se abre para que se vea el nuevo período
    persistMeta();
    closeEditPeriodModal();
    render();
    if (!document.getElementById('edit-country-modal').classList.contains('hidden')) renderCountryPeriodsList();   // lista de «Editar país»
    return;
  }

  const p = periodById(oldId);
  if (!p || !newName) { closeEditPeriodModal(); return; }

  const clash = periods.find(x => x.id !== p.id && x.countryId === p.countryId && normName(x.name) === normName(newName));
  if (clash) { alert('Ya existe un período con este nombre en este país.'); return; }

  p.name = newName;
  if (years) p.years = years; else delete p.years;
  persistMeta();
  closeEditPeriodModal();
  render();
}

/* ----- Ficha de la moneda ----- */
function coinCountryName(coin) { const c = countryById(coin.countryId); return c ? c.name : ''; }
function coinPeriodName(coin) { const p = periodById(coin.periodId); return p ? p.name.trim() : 'General'; }

function setMaterialBox(coin) {
  // La ceca/variante siempre es libre; el valor de las de plata va en su propia etiqueta, junto a la rareza
  const matValue = document.getElementById('modal-grid-material');
  matValue.innerText = (coin.cecaMaterial && coin.cecaMaterial.trim() !== '') ? coin.cecaMaterial : '—';
  setSilverChip(coin, isSilverCoin(coin) ? (computeCoinSilverValue(coin) || '0,00 €') : '');
}
function setSilverChip(coin, text) {
  const chip = document.getElementById('modal-silver-chip');
  if (!chip) return;
  if (coin && isSilverCoin(coin) && text) { chip.innerText = text; chip.classList.remove('hidden'); }
  else chip.classList.add('hidden');
}

/* Ordenador: amplía la ficha con transform:scale (v5.07). Antes se usaba `zoom` + width:calc(100%/z): los Chrome/Edge recientes lo interpretan
   distinto y la ficha quedaba estrecha, con los textos cortados. Ahora la ficha mide siempre 30rem de ancho y se escala desde el centro;
   el factor depende solo del tamaño de la ventana (no del contenido), así que todas las fichas tienen el mismo ancho. Si el contenido es
   más alto de lo que cabe, la ficha se desplaza por dentro. En móvil (<700 px) no se toca. */
function sheetScaleFor(natural, baseW, maxZ) {
  const byW = (window.innerWidth - 32) / baseW;                     // cabe en ancho (overlay con 16 px de margen)
  const byH = (window.innerHeight * 0.94) / Math.max(640, Math.min(natural || 640, 780));   // alto de referencia estable
  return Math.max(1, Math.min(maxZ, byW, byH));
}
function applySheetScale(sheet, z, vhMax, vhMin) {
  sheet.style.transformOrigin = 'center center';
  sheet.style.transform = z > 1.001 ? `scale(${z})` : '';
  sheet.style.maxHeight = vhMax ? `calc(${vhMax}vh / ${z})` : '';
  sheet.style.minHeight = vhMin ? `min(640px, calc(${vhMin}vh / ${z}))` : '';
}
function fitCoinSheet() {
  const sheet = document.querySelector('#coin-modal .xf-sheet');
  if (!sheet || document.getElementById('coin-modal').classList.contains('hidden')) return;
  sheet.style.width = '';
  if (window.innerWidth < 700) { sheet.style.transform = ''; sheet.style.maxHeight = ''; sheet.style.minHeight = ''; return; }
  sheet.style.transform = ''; sheet.style.maxHeight = 'none'; sheet.style.minHeight = '0';
  const natural = sheet.scrollHeight || 640;
  applySheetScale(sheet, sheetScaleFor(natural, 480, 1.8), 96, 88);
}
// Ficha de variantes: mismo escalado (1,5× en ventanas medias, 1,8× en grandes)
function fitVariantsSheet() {
  const ov = document.getElementById('variants-modal'), sheet = ov && ov.querySelector('.xv-sheet');
  if (!sheet || ov.classList.contains('hidden')) return;
  if (window.innerWidth < 700) { sheet.style.transform = ''; sheet.style.maxHeight = ''; return; }
  const z = Math.max(1, Math.min(window.innerWidth >= 1100 ? 1.8 : 1.5, (window.innerWidth - 32) / 480, (window.innerHeight * 0.94) / 560));
  applySheetScale(sheet, z, 94, 0);
}
window.addEventListener('resize', fitVariantsSheet);
window.addEventListener('resize', fitCoinSheet);

let forceItemEditor = false;   // true: se muestra la fila de edición aunque la moneda aún no tenga ejemplares
function openCoinModal(id) {
  formatMenuIdx = -1;
  forceItemEditor = false;
  activeCoinId = id;
  const coin = coins.find(c => c.id === id);
  if (!coin) return;

  // Ficha sin fotos ni enlaces: no hay nada que ver, se abre directamente "Editar ficha"
  if (!coin.hasFront && !coin.hasBack && !linkSet(coin.numistaUrl) && !linkSet(coin.ucoinUrl)) {
    openAdvancedEditFromModal();
    return;
  }

  const periodName = coinPeriodName(coin);
  const displayRange = formatYearRange(coin.range);
  const country = countryById(coin.countryId);

  document.getElementById('modal-title').innerText = coin.denom;
  document.getElementById('modal-country').innerText = coinCountryName(coin);
  document.getElementById('modal-grid-period').innerText = periodName;
  document.getElementById('modal-grid-range').innerText = displayRange;
  document.getElementById('modal-grid-km').innerText = coin.km || 'KM# -';
  document.getElementById('modal-flag').style.background = country ? flagLayers(country) : '';
  setMaterialBox(coin);
  renderModalCecas(coin);

  // La rareza solo se muestra aquí; se cambia desde "Editar ficha"
  const chip = document.getElementById('modal-rarity-chip');
  if (coin.rarity) {
    const r = String(coin.rarity).toUpperCase();
    chip.innerText = r === 'PLATA' ? 'AG' : r;   // AG = plata (como en las fichas del álbum)
    chip.style.cssText = getRarityStyle(coin.rarity);
    chip.classList.remove('hidden');
  } else {
    chip.classList.add('hidden');
  }

  const typeChip = document.getElementById('modal-type-chip');
  const type = coinType(coin);
  typeChip.innerText = type.toUpperCase();
  typeChip.style.cssText = `background:${COIN_TYPE_COLORS[type] || COIN_TYPE_COLORS[DEFAULT_COIN_TYPE]};`;
  typeChip.classList.remove('hidden');

  document.getElementById('modal-btn-numista').classList.toggle('xp-lk-off', !linkSet(coin.numistaUrl));
  document.getElementById('modal-btn-ucoin').classList.toggle('xp-lk-off', !linkSet(coin.ucoinUrl));

  document.getElementById('silver-weight-input').value = coin.silverWeight || '';
  document.getElementById('silver-purity-input').value = coin.silverPurity || '900';

  renderCoinItems();
  toggleSilverValuation(coin.rarity);
  if (window.NumistaValor) { NumistaValor.close(); NumistaValor.renderModal(coin); NumistaValor.load(); }

  // Las dos caras a la vez (sin girar)
  const mat = (coin.cecaMaterial || '').toLowerCase();
  let baseStyleClass = 'coin-base-style';
  if (mat.includes('oro')) baseStyleClass = 'coin-oro-style';
  if (mat.includes('cobre') || mat.includes('bronce')) baseStyleClass = 'coin-cobre-style';
  const fallback = `<span class="xm-fallback">${esc(coin.denom)}</span>`;
  [['modal-coin-front', coin.hasFront, 'front'], ['modal-coin-back', coin.hasBack, 'back']].forEach(([elId, has, side]) => {
    const el = document.getElementById(elId);
    el.className = `xf-coin ${has ? 'has-img' : baseStyleClass}`;
    el.innerHTML = has ? imgTag(coin.id, side) : fallback;
    hydrateImages(el);
  });

  document.getElementById('coin-modal').classList.remove('hidden');
  const sheet = document.querySelector('#coin-modal .xf-sheet'); if (sheet) sheet.scrollTop = 0;
  if (typeof queueFitText === 'function') queueFitText();
  fitCoinSheet(); setTimeout(fitCoinSheet, 300);
}

function closeModal() {
  flushItemSave();   // v8.54: si se cierra antes de los 400 ms, se guarda ya lo escrito
  document.getElementById('coin-modal').classList.add('hidden');
}

function toggleSilverValuation(rarity) {
  const container = document.getElementById('silver-valuation-container');
  if (rarity && rarity.toUpperCase() === 'PLATA') {
    container.classList.remove('hidden');
    calculateSilverValue(false);
  } else {
    container.classList.add('hidden');
  }
  fitCoinSheet();
}

let silverSaveTimer = null;
function calculateSilverValue(persist = true) {
  if (!activeCoinId) return;
  const weightInput = document.getElementById('silver-weight-input').value;
  const purityInput = document.getElementById('silver-purity-input').value;
  const weight = parseFloat(weightInput) || 0;
  let purity = parseFloat(purityInput) || 0;
  if (purity > 0 && purity <= 1) purity *= 1000;

  let formatted = '0,00 €';
  if (weight > 0 && purity > 0) {
    formatted = `${(weight * (purity / 1000) * currentSilverPricePerGram).toFixed(2).replace('.', ',')} €`;
  }
  document.getElementById('silver-calculated-value').innerText = formatted;

  const coin = coins.find(c => c.id === activeCoinId);
  if (coin && persist === true) {
    coin.silverWeight = weightInput;
    coin.silverPurity = purityInput;
    clearTimeout(silverSaveTimer);
    silverSaveTimer = setTimeout(() => { if (coins.includes(coin)) saveCoins(coin); }, 400);
    setSilverChip(coin, formatted);
  }
}

// Solo se abren enlaces http(s) (una copia de seguridad ajena podría traer "javascript:…")
function openCoinLink(raw, site) {
  const u = String(raw || '').trim();
  if (!u || u === '-') { alert(`Sin enlace de ${site} registrado para esta moneda.`); return; }
  let parsed = null;
  try { parsed = new URL(u); } catch (e) {}
  if (!parsed || !/^https?:$/.test(parsed.protocol)) { alert(`El enlace de ${site} no es válido (debe empezar por https://).`); return; }
  window.open(parsed.href, '_blank', 'noopener');
}
function openNumistaLink() { const c = coins.find(x => x.id === activeCoinId); openCoinLink(c && c.numistaUrl, 'Numista'); }
function openUcoinLink() { const c = coins.find(x => x.id === activeCoinId); openCoinLink(c && c.ucoinUrl, 'Ucoin'); }

/* ----- Ejemplares (año · conservación · notas) ----- */
function newCoinItem() { return { year: '', grade: '', format: DEFAULT_ITEM_FORMAT, notes: '' }; }

function coinItems(coin) {
  if (!Array.isArray(coin.items) || coin.items.length === 0) coin.items = [newCoinItem()];
  return coin.items;
}

/* Selector de formato: muestra solo el icono actual; al pulsar se despliegan todos en vertical */
let formatMenuIdx = -1;
function formatPickerHtml(i, it) {
  const cur = ITEM_FORMATS.some(f => f.id === it.format) ? it.format : DEFAULT_ITEM_FORMAT;
  const isDefault = cur === DEFAULT_ITEM_FORMAT;
  const btn = `<button type="button" onclick="event.stopPropagation(); toggleFormatMenu(${i})" aria-haspopup="true" aria-label="Formato" title="Formato" class="xf-fbtn ${isDefault ? '' : 'xf-on'}">${itemFormatIcon(cur, 18)}</button>`;
  if (formatMenuIdx !== i) return `<div class="xf-fwrap">${btn}</div>`;
  const opts = ITEM_FORMATS.map(f => { const on = f.id === cur; return `<button type="button" role="menuitemradio" aria-checked="${on}" aria-label="${f.label}" title="${f.label}" onclick="event.stopPropagation(); onItemFormat(${i}, '${f.id}')" class="xf-fopt ${on ? 'xf-on' : ''}">${itemFormatIcon(f.id, 18)}</button>`; }).join('');
  return `<div class="xf-fwrap"><div class="xf-fmenu" role="menu">${opts}</div></div>`;
}
function toggleFormatMenu(i) {
  formatMenuIdx = (formatMenuIdx === i) ? -1 : i;
  renderCoinItems();
}
window.addEventListener('click', () => { if (formatMenuIdx !== -1) { formatMenuIdx = -1; renderCoinItems(); } });

function itemIsBlank(it) { return !(it && (String(it.year || '').trim() || it.grade || String(it.notes || '').trim() || (it.format && it.format !== DEFAULT_ITEM_FORMAT))); }

/* v9.35: el año del ejemplar es un desplegable con los años del rango de la ficha (si la ficha no tiene años, se sigue escribiendo a mano) */
function itemYearField(i, it, range, ph) {
  if (!range || range.max < range.min || range.max - range.min > 400) return `<input type="number" inputmode="numeric" value="${esc(it.year)}" placeholder="${esc(ph)}" oninput="onItemField(${i}, 'year', this.value)" class="xf-field xf-year">`;
  const cur = String(it.year || '').trim(); let o = `<option value="">Año</option>`, has = !cur;
  for (let y = range.min; y <= range.max; y++) { const sel = String(y) === cur; if (sel) has = true; o += `<option value="${y}"${sel ? ' selected' : ''}>${y}</option>`; }
  if (!has) o += `<option value="${esc(cur)}" selected>${esc(cur)}</option>`;   // año guardado que queda fuera del rango: no se pierde
  return `<select onchange="onItemField(${i}, 'year', this.value)" class="xf-field xf-year" aria-label="Año de la moneda">${o}</select>`;
}
function renderCoinItems() {
  const coin = coins.find(c => c.id === activeCoinId);
  const box = document.getElementById('coin-items-container');
  const card = document.getElementById('coin-items-box');
  if (!coin || !box) return;
  const items = coinItems(coin);
  // Sin ejemplares todavía: no se muestra ninguna fila hasta pulsar "+ MONEDA"
  const hide = items.length === 1 && itemIsBlank(items[0]) && !forceItemEditor;
  card.classList.toggle('hidden', hide);
  if (hide) { box.innerHTML = ''; fitCoinSheet(); return; }
  const range = parseYearRange(coin.range);
  const ph = range ? String(range.min) : 'Año';
  box.innerHTML = items.map((it, i) => `
    <div class="xf-row${coinCecas(coin).length ? ' xf-hasceca' : ''}">
      ${itemYearField(i, it, range, ph)}
      <select onchange="onItemGrade(${i}, this.value)" class="xf-field xf-grade">
        <option value="">—</option>
        ${GRADES.map(g => `<option value="${g}" ${g === it.grade ? 'selected' : ''}>${g}</option>`).join('')}
      </select>
      ${formatPickerHtml(i, it)}
      <input type="text" value="${esc(it.notes)}" placeholder="NOTAS" oninput="onItemField(${i}, 'notes', this.value)" class="xf-field xf-notes">
      ${coinCecas(coin).length ? `<select onchange="onItemField(${i}, 'ceca', this.value); renderModalCecas()" class="xf-field xf-ceca" aria-label="Ceca"><option value="">Ceca…</option>${coinCecas(coin).map(ce => `<option value="${esc(ce.n)}"${ce.n === it.ceca ? ' selected' : ''}>${esc(ce.n)}</option>`).join('')}${(it.ceca && !coinCecas(coin).some(ce => ce.n === it.ceca)) ? `<option value="${esc(it.ceca)}" selected>${esc(it.ceca)}</option>` : ''}</select>` : ''}
      <button type="button" onclick="removeCoinItem(${i})" class="xf-trash" title="Quitar esta moneda" aria-label="Quitar esta moneda"><i class="fa-solid fa-xmark"></i></button>
    </div>
  `).join('');
  renderModalCecas(coin);
  fitCoinSheet();
}

/* v9.49: burbujas de cecas bajo la fila de bandera · ceca · tipo: encendida = conseguida, apagada = falta */
function renderModalCecas(coin) {
  coin = coin || coins.find(c => c.id === activeCoinId);
  const box = document.getElementById('modal-cecas'); if (!box) return;
  const list = coinCecas(coin);
  if (!list.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  const own = cecaOwnedSet(coin), asIcon = coin.cecaMode !== 'text';
  box.innerHTML = list.map(ce => `<span class="xf-cb ${own.has(ce.n) ? 'on' : 'off'}" title="${own.has(ce.n) ? 'Conseguida' : 'Falta'}">${asIcon ? cecaIconHtml(ce) : ''}${esc(ce.n)}</span>`).join('');
  box.classList.remove('hidden');
}
function defaultCecaFor(coin) {
  const own = cecaOwnedSet(coin), f = coinCecas(coin).find(ce => !own.has(ce.n));
  return f ? f.n : '';
}

let itemSaveTimer = null;
function flushItemSave() {
  if (!itemSaveTimer) return;
  clearTimeout(itemSaveTimer); itemSaveTimer = 0;
  const coin = coins.find(c => c.id === activeCoinId);
  if (coin) saveCoins(coin);
}
function onItemField(i, field, value) {
  const coin = coins.find(c => c.id === activeCoinId);
  if (!coin) return;
  coinItems(coin)[i][field] = value;
  clearTimeout(itemSaveTimer);
  itemSaveTimer = setTimeout(() => { itemSaveTimer = 0; if (coins.includes(coin)) saveCoins(coin); }, 400);
}

function onItemGrade(i, grade) {
  const coin = coins.find(c => c.id === activeCoinId);
  if (!coin) return;
  const it = coinItems(coin)[i];
  it.grade = grade;
  if (grade && !it.at) it.at = Date.now();   // v9.02: fecha en que se consigue (para «últimas incorporaciones»)
  if (grade && !it.year) {
    const r = parseYearRange(coin.range);
    if (r) it.year = String(r.min);
  }
  clearTimeout(itemSaveTimer);
  renderCoinItems();
  saveCoins(coin);
}

function onItemFormat(i, format) {
  const coin = coins.find(c => c.id === activeCoinId);
  if (!coin) return;
  coinItems(coin)[i].format = format;
  formatMenuIdx = -1;
  clearTimeout(itemSaveTimer);
  renderCoinItems();
  saveCoins(coin);
}

function addCoinItem() {
  const coin = coins.find(c => c.id === activeCoinId);
  if (!coin) return;
  const items = coinItems(coin);
  // Si aún no hay ejemplares, la fila en blanco existente se muestra; si no, se añade una nueva
  if (items.length === 1 && itemIsBlank(items[0]) && !forceItemEditor) { forceItemEditor = true; if (coinCecas(coin).length && !items[0].ceca) items[0].ceca = defaultCecaFor(coin); }
  else { const ni = newCoinItem(); if (coinCecas(coin).length) ni.ceca = defaultCecaFor(coin); items.push(ni); }
  renderCoinItems();
  const last = document.getElementById('coin-items-container').lastElementChild;
  if (last) last.querySelector('input').focus();
}

function removeCoinItem(i) {
  const coin = coins.find(c => c.id === activeCoinId);
  if (!coin) return;
  const items = coinItems(coin);
  const it = items[i];
  if (!itemIsBlank(it) && !confirm('¿Quitar esta moneda?')) return;
  if (items.length === 1) { items[0] = newCoinItem(); forceItemEditor = false; }   // la última vuelve a "sin ejemplares"
  else items.splice(i, 1);
  clearTimeout(itemSaveTimer);
  renderCoinItems();
  saveCoins(coin);
}

async function deleteCurrentCoin(fromEdit) {
  const id = fromEdit ? document.getElementById('edit-coin-id').value : activeCoinId;
  if (!id) return;
  const cc = coins.find(c => c.id === id);
  if (!confirm(fromEdit && cc ? `¿Eliminar "${cc.denom || 'esta moneda'}" ${cc.km || ''} de la colección?` : '¿Eliminar de la colección?')) return;
  clearTimeout(silverSaveTimer);
  clearTimeout(itemSaveTimer);
  coins = coins.filter(c => c.id !== id);
  forgetImageUrl(imgKey(id, 'front')); forgetImageUrl(imgKey(id, 'back'));
  await deleteCoinFromDB(id);
  if (pruneEmpty()) await persistMeta();
  activeCoinId = null;
  if (fromEdit) closeCreateModal();
  closeModal();
  render();
}

/* ----- Crear / editar ficha ----- */
/* v8.54: sugerencias de país y período al escribir en la hoja de ficha (se puede escribir uno nuevo igualmente) */
function refreshCountrySuggestions() {
  const dl = document.getElementById('dl-countries'); if (!dl) return;
  dl.innerHTML = countries.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'es')).map(c => `<option value="${esc(c.name)}"></option>`).join('');
}
function refreshPeriodSuggestions() {
  const dl = document.getElementById('dl-periods'); if (!dl) return;
  const c = findCountryByName(document.getElementById('new-country').value);
  dl.innerHTML = c ? periodsOfCountry(c.id).map(p => `<option value="${esc(p.name)}"></option>`).join('') : '';
}
/* Nombre parecido a uno existente (p. ej. «Arabia Saudita» vs «Arabia Saudi»): se pregunta antes de crear un duplicado */
function similarExisting(name, list) {
  const n = normName(name); if (!n) return null;
  return list.find(x => { const m = normName(x.name); if (m === n) return false; if (Math.min(m.length, n.length) >= 4 && (m.startsWith(n) || n.startsWith(m))) return true;
    if (Math.abs(m.length - n.length) > 2) return false; let i = 0, d = 0; const L = Math.max(m.length, n.length); for (i = 0; i < L; i++) if (m[i] !== n[i]) d++; return d <= 2 && L >= 5; }) || null;
}
function openCreateModal(periodId) {
  document.getElementById('edit-coin-id').value = '';
  document.getElementById('edit-coin-move-box').classList.add('hidden');
  document.getElementById('btn-delete-edit-coin').classList.add('hidden');
  document.getElementById('create-modal-title').innerText = 'Añadir Hueco al Álbum';
  document.getElementById('create-form').reset();
  cecaEditLoad(null);
  document.getElementById('new-img-front').value = ''; document.getElementById('new-img-front').dataset.orig = '';
  document.getElementById('new-img-back').value = ''; document.getElementById('new-img-back').dataset.orig = '';
  document.getElementById('label-file-front').innerText = 'JPG, PNG, WEBP';
  document.getElementById('label-file-back').innerText = 'JPG, PNG, WEBP';
  const country = countryById(currentCountryId);
  document.getElementById('new-country').value = country ? country.name : '';
  refreshCountrySuggestions(); refreshPeriodSuggestions();
  const preset = (typeof periodId === 'string') ? periodById(periodId) : null;   // desde el + de un período
  if (preset) {
    const owner = countryById(preset.countryId);
    if (owner) document.getElementById('new-country').value = owner.name;
    document.getElementById('new-period').value = preset.name;
  }
  document.getElementById('new-km').value = 'KM#';   // v7.13: ya sale escrito (se puede borrar para poner N#, Y#…)
  resetLinkFields();
  document.getElementById('create-modal').classList.remove('hidden');
}

/* v7.13: campo KM# sin espacios y enlaces solo de Numista / Ucoin */
function cleanKmValue(v) { return String(v || '').replace(/\s+/g, ''); }
function cleanKmField(el) {
  const pos = el.selectionStart, before = el.value.slice(0, pos).replace(/\s+/g, '').length;
  const v = cleanKmValue(el.value);
  if (v !== el.value) { el.value = v; try { el.setSelectionRange(before, before); } catch (e) {} }
}
function checkLinkField(el, okFn) {
  const bad = el.value.trim() !== '' && !okFn(el.value);
  el.style.boxShadow = bad ? 'inset 0 0 0 2px #d92d20' : '';
  return !bad;
}
/* v9.47: botón «pegar»: sustituye el contenido del campo por lo que haya en el portapapeles y lo valida */
async function pasteLinkInto(id) {
  const el = document.getElementById(id); if (!el) return;
  try {
    const t = ((await navigator.clipboard.readText()) || '').trim();
    if (!t) { alert('No hay nada copiado.'); return; }
    el.value = t; el.dispatchEvent(new Event('input', { bubbles: true }));
  } catch (e) { alert('No se pudo leer lo copiado. Permite el acceso al portapapeles o pega manualmente (mantén pulsado el campo).'); }
}
/* ----- v9.49: editor de cecas dentro de «Editar ficha» ----- */
let cecaEditList = [];   // [{ n, i, o }]  o = nombre original (para renombrar sin perder los ejemplares)
let cecaPickIdx = -1;
function cecaEditLoad(coin) {
  const list = coinCecas(coin);
  cecaEditList = list.map(ce => ({ n: ce.n, i: ce.i || '', d: ce.d || '', o: ce.n }));
  cecaPickIdx = -1;
  document.getElementById('new-ceca-on').checked = list.length > 0;
  document.getElementById('new-ceca-mode').value = (coin && coin.cecaMode === 'text') ? 'text' : 'icon';
  cecaEditToggle();
}
function cecaEditToggle() {
  const on = document.getElementById('new-ceca-on').checked;
  document.getElementById('ceca-edit-body').classList.toggle('hidden', !on);
  if (on && !cecaEditList.length) cecaEditList.push({ n: '', i: '', d: '', o: '' });
  cecaEditRender();
}
function cecaEditAdd() { cecaEditList.push({ n: '', i: '', d: '', o: '' }); cecaEditRender(); const r = document.querySelectorAll('#ceca-edit-rows input[type=text]'); if (r.length) r[r.length - 1].focus(); }
function cecaEditDel(k) { cecaEditList.splice(k, 1); cecaPickIdx = -1; cecaEditRender(); }
function cecaEditName(k, v) { cecaEditList[k].n = v; }
function cecaEditPick(k) { cecaPickIdx = cecaPickIdx === k ? -1 : k; cecaEditRender(); }
function cecaEditSetIcon(k, ic, d) { cecaEditList[k].i = ic; cecaEditList[k].d = d || ''; cecaPickIdx = -1; cecaEditRender(); }
/* v9.51: iconos propios. Se sube una imagen (SVG/PNG/JPG/WEBP) y se convierte a silueta (máscara) de 96 px; queda guardada en la ficha y en una biblioteca de este dispositivo para reutilizarla */
const CECA_LIB_KEY = 'plaza_ceca_icons';
function cecaLibGet() { try { const a = JSON.parse(localStorage.getItem(CECA_LIB_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function cecaLibAdd(d) { try { const a = cecaLibGet().filter(x => x !== d); a.unshift(d); localStorage.setItem(CECA_LIB_KEY, JSON.stringify(a.slice(0, 40))); } catch (e) {} }
function cecaLibDel(idx) { try { const a = cecaLibGet(); a.splice(idx, 1); localStorage.setItem(CECA_LIB_KEY, JSON.stringify(a)); } catch (e) {} cecaEditRender(); }
function cecaLibUse(k, idx) { const d = cecaLibGet()[idx]; if (d) cecaEditSetIcon(k, 'img', d); }
function cecaImageToMask(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const S = 96, cv = document.createElement('canvas'); cv.width = cv.height = S;
        const g = cv.getContext('2d', { willReadFrequently: true });
        const iw = img.naturalWidth || img.width || S, ih = img.naturalHeight || img.height || S, sc = Math.min(S / iw, S / ih);
        g.drawImage(img, (S - iw * sc) / 2, (S - ih * sc) / 2, iw * sc, ih * sc);
        const id = g.getImageData(0, 0, S, S), px = id.data;
        let transparent = 0; for (let i = 3; i < px.length; i += 4) if (px[i] < 250) transparent++;
        const useAlpha = transparent > S * S * 0.03;   // con fondo transparente manda el alfa; si no, lo oscuro es la figura y lo claro el fondo
        for (let i = 0; i < px.length; i += 4) {
          let a;
          if (useAlpha) a = px[i + 3];
          else { const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; a = lum > 200 ? 0 : lum < 150 ? 255 : Math.round((200 - lum) / 50 * 255); }
          px[i] = px[i + 1] = px[i + 2] = 0; px[i + 3] = a;
        }
        g.putImageData(id, 0, 0);
        URL.revokeObjectURL(url); resolve(cv.toDataURL('image/png'));
      } catch (e) { reject(e); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('imagen no válida')); };
    img.src = url;
  });
}
async function cecaEditUpload(k, input) {
  const f = input.files && input.files[0]; input.value = '';
  if (!f) return;
  try { const d = await cecaImageToMask(f); cecaLibAdd(d); cecaEditSetIcon(k, 'img', d); }
  catch (e) { alert('No se pudo leer esa imagen. Prueba con un SVG o PNG.'); }
}
function cecaEditRender() {
  const box = document.getElementById('ceca-edit-rows'); if (!box) return;
  const icon = document.getElementById('new-ceca-mode').value !== 'text';
  box.innerHTML = cecaEditList.map((ce, k) => `
    <div class="xe-row" style="flex-wrap:nowrap;margin-bottom:4px">
      ${icon ? `<button type="button" class="xe-ico" style="flex:none" title="Elegir icono" onclick="cecaEditPick(${k})">${ce.i ? cecaGlyph(ce.i, '', ce.d) : '<i class="fa-regular fa-circle"></i>'}</button>` : ''}
      <input type="text" class="xe-in" style="flex:1;min-width:0" maxlength="24" placeholder="Nombre de la ceca (ej: Lechuza)" value="${esc(ce.n)}" oninput="cecaEditName(${k}, this.value)">
      <button type="button" class="xe-ico xe-ico-s" style="flex:none" title="Quitar" onclick="cecaEditDel(${k})"><i class="fa-solid fa-xmark"></i></button>
    </div>
    ${(icon && cecaPickIdx === k) ? `<div class="xe-cpick">${CECA_ICONS.map(ic => `<button type="button" class="${ce.i === ic ? 'on' : ''}" onclick="cecaEditSetIcon(${k}, '${ic}')" title="${ic}">${cecaGlyph(ic)}</button>`).join('')}<button type="button" onclick="cecaEditSetIcon(${k}, '')" title="Sin icono"><i class="fa-solid fa-ban"></i></button><label class="xe-cup" title="Subir un icono propio (SVG, PNG…)"><i class="fa-solid fa-upload"></i> Subir icono<input type="file" accept="image/*" hidden onchange="cecaEditUpload(${k}, this)"></label>${cecaLibGet().length ? `<div class="xe-clib">${cecaLibGet().map((d, j) => `<span class="xe-clib-i"><button type="button" onclick="cecaLibUse(${k}, ${j})" title="Mis iconos">${cecaGlyph('img', '', d)}</button><b onclick="cecaLibDel(${j})" title="Quitar de mis iconos">×</b></span>`).join('')}</div>` : ''}</div>` : ''}`).join('');
}
function cecaEditCollect() {
  if (!document.getElementById('new-ceca-on').checked) return [];
  const seen = new Set(), out = [];
  cecaEditList.forEach(ce => { const n = String(ce.n || '').trim(); if (!n || seen.has(n.toLowerCase())) return; seen.add(n.toLowerCase()); out.push(ce.i === 'img' && ce.d ? { n, i: 'img', d: ce.d } : { n, i: ce.i === 'img' ? '' : (ce.i || '') }); });
  return out;
}
// Al renombrar/quitar una ceca, los ejemplares que la tenían la siguen (renombrada) o la pierden (quitada)
function cecaRemapItems(coin) {
  const map = {}; cecaEditList.forEach(ce => { if (ce.o) map[ce.o] = String(ce.n || '').trim(); });
  const valid = new Set(coinCecas(coin).map(ce => ce.n));
  (Array.isArray(coin.items) ? coin.items : []).forEach(it => {
    if (!it || !it.ceca) return;
    const nn = (it.ceca in map) ? map[it.ceca] : it.ceca;
    if (valid.has(nn)) it.ceca = nn; else delete it.ceca;
  });
}
function resetLinkFields() { ['new-numista-url', 'new-ucoin-url'].forEach(id => { const e = document.getElementById(id); if (e) e.style.boxShadow = ''; }); }

async function openAdvancedEditFromModal() {
  closeModal();
  const coin = coins.find(c => c.id === activeCoinId);
  if (!coin) return;

  document.getElementById('edit-coin-id').value = coin.id;
  document.getElementById('edit-coin-move-box').classList.remove('hidden');
  document.getElementById('btn-delete-edit-coin').classList.remove('hidden');
  updateCoinMoveUI(coin.id);
  document.getElementById('create-modal-title').innerText = 'Editar Hueco';
  document.getElementById('new-country').value = coinCountryName(coin);
  document.getElementById('new-period').value = coinPeriodName(coin);
  document.getElementById('new-denom').value = coin.denom;
  document.getElementById('new-ceca-material').value = coin.cecaMaterial || '';
  cecaEditLoad(coin);
  document.getElementById('new-km').value = cleanKmValue(coin.km) || 'KM#';
  resetLinkFields();
  document.getElementById('new-rarity').value = coin.rarity || 'C';
  document.getElementById('new-range').value = coin.range || '';
  document.getElementById('new-type').value = coinType(coin);
  document.getElementById('new-numista-url').value = coin.numistaUrl || '';
  document.getElementById('new-ucoin-url').value = coin.ucoinUrl || '';

  for (const [side, hid, lab] of [['front', 'new-img-front', 'label-file-front'], ['back', 'new-img-back', 'label-file-back']]) {
    document.getElementById(hid).value = '';
    document.getElementById(lab).innerText = 'JPG, PNG, WEBP';
    const blob = coin[side === 'front' ? 'hasFront' : 'hasBack'] ? await dbGetImage(imgKey(coin.id, side)) : null;
    if (blob) {
      document.getElementById(hid).value = await blobToDataURL(blob);
      document.getElementById(lab).innerText = 'Imagen actual (toca para cambiarla)';
    }
    document.getElementById(hid).dataset.orig = document.getElementById(hid).value;   // v8.54: para no resubir fotos que no se han tocado
  }
  refreshCountrySuggestions(); refreshPeriodSuggestions();
  document.getElementById('create-modal').classList.remove('hidden');
}

/* Mover la moneda dentro de su período (desde la edición avanzada de la ficha) */
function updateCoinMoveUI(coinId) {
  const coin = coins.find(c => c.id === coinId);
  const list = coin ? coinsOfPeriod(coin.periodId).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : [];
  const i = list.findIndex(c => c.id === coinId);
  const l = document.getElementById('btn-coin-left'), r = document.getElementById('btn-coin-right');
  if (l) l.disabled = i <= 0;
  if (r) r.disabled = i < 0 || i >= list.length - 1;
  const t = document.getElementById('edit-coin-pos');
  if (t) t.textContent = i >= 0 ? `Posición ${i + 1} de ${list.length}` : '';
}
function moveCoinFromEdit(direction) {
  const id = document.getElementById('edit-coin-id').value;
  if (!id) return;
  moveCoin(id, direction);
  updateCoinMoveUI(id);
}

function closeCreateModal() {
  document.getElementById('create-modal').classList.add('hidden');
}

/* ----- Procesado de imágenes subidas ----- */
let pendingImageJobs = 0;

function removeWhiteBackground(ctx, w, h, tol) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const lim = 255 - tol;
  const isWhite = (i) => d[i + 3] > 250 && d[i] >= lim && d[i + 1] >= lim && d[i + 2] >= lim;

  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
  if (!corners.every(isWhite)) return false;

  const visited = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p] || !isWhite(p * 4)) return;
    visited[p] = 1;
    stack.push(p);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const p = stack.pop();
    const x = p % w, y = (p - x) / w;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  for (let p = 0; p < visited.length; p++) if (visited[p]) d[p * 4 + 3] = 0;
  ctx.putImageData(imgData, 0, 0);
  return true;
}

function trimTransparent(canvas) {
  const w = canvas.width, h = canvas.height;
  const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return canvas;
  const pad = 2;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  if (cw === w && ch === h) return canvas;
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  out.getContext('2d').drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
  return out;
}

function clearCoinImage(targetInputId, labelId, fileInputId) {
  document.getElementById(targetInputId).value = '';
  document.getElementById(fileInputId).value = '';
  const label = document.getElementById(labelId);
  if (label) label.innerText = 'JPG, PNG, WEBP';
}

function handleFileSelect(event, targetInputId, labelId) {
  const file = event.target.files[0];
  if (!file) return;
  processImageSource(file, file.name, targetInputId, labelId);
}

// Convierte un File/Blob en la imagen procesada (redimensionada, sin fondo blanco, recortada)
function processImageSource(blob, displayName, targetInputId, labelId) {
  const label = labelId ? document.getElementById(labelId) : null;
  if (label) label.innerText = 'Procesando...';
  pendingImageJobs++;
  let finished = false;
  const done = () => { if (!finished) { finished = true; pendingImageJobs = Math.max(0, pendingImageJobs - 1); } };

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      let canvas = document.createElement('canvas');
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;
      if (w > h) { if (w > IMG_MAX_DIM) { h *= IMG_MAX_DIM / w; w = IMG_MAX_DIM; } }
      else { if (h > IMG_MAX_DIM) { w *= IMG_MAX_DIM / h; h = IMG_MAX_DIM; } }
      w = Math.max(1, Math.round(w));
      h = Math.max(1, Math.round(h));
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      try {
        if (WHITE_BG_TOLERANCE > 0) removeWhiteBackground(ctx, w, h, WHITE_BG_TOLERANCE);
        canvas = trimTransparent(canvas);
      } catch (err) {}
      document.getElementById(targetInputId).value = canvas.toDataURL('image/webp', IMG_QUALITY);
      if (label) label.innerText = `Cargado: ${displayName || 'imagen'}`;
      done();
    };
    img.onerror = function() {
      if (label) label.innerText = 'No se pudo leer la imagen';
      done();
    };
    img.src = e.target.result;
  };
  reader.onerror = function() {
    if (label) label.innerText = 'Error al leer el archivo';
    done();
  };
  reader.readAsDataURL(blob);
}

// Descarga una imagen desde una URL (arrastrada desde una web) y la procesa
async function loadImageFromUrl(url, targetInputId, labelId) {
  const label = labelId ? document.getElementById(labelId) : null;
  if (label) label.innerText = 'Descargando imagen...';
  try {
    let blob;
    if (/^data:/i.test(url)) {
      blob = dataURLToBlob(url);
    } else {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      blob = await res.blob();
    }
    if (!blob.type.startsWith('image/')) throw new Error('No es una imagen');
    let name = 'imagen web';
    try { name = decodeURIComponent(new URL(url).pathname.split('/').pop()) || name; } catch (e) {}
    processImageSource(blob, name, targetInputId, labelId);
  } catch (err) {
    if (label) label.innerText = 'Esa web no permite copiar la imagen';
    alert('No se pudo descargar la imagen desde esa web (la página bloquea el acceso).\n\nAlternativa: clic derecho sobre la imagen → "Copiar imagen", haz clic en este recuadro y pulsa Ctrl+V (o Cmd+V).');
  }
}

// Saca la imagen de un evento de arrastrar o pegar: archivo, URL o <img> incrustado
function extractImageFromTransfer(dt) {
  if (!dt) return null;
  for (const f of (dt.files || [])) if (f.type.startsWith('image/')) return { file: f };
  for (const it of (dt.items || [])) {
    if (it.kind === 'file' && it.type.startsWith('image/')) {
      const f = it.getAsFile();
      if (f) return { file: f };
    }
  }
  const html = dt.getData('text/html');
  if (html) {
    const m = /<img[^>]+src\s*=\s*["']([^"']+)["']/i.exec(html);
    if (m) {
      const tmp = document.createElement('textarea');
      tmp.innerHTML = m[1];
      return { url: tmp.value };
    }
  }
  const uri = (dt.getData('text/uri-list') || dt.getData('text/plain') || '').split('\n').map(x => x.trim()).find(x => /^(https?:|data:image)/i.test(x));
  if (uri) return { url: uri };
  return null;
}

let lastImageZone = 'front';

function setupImageDropzones() {
  const zones = [
    { side: 'front', input: 'file-front', hidden: 'new-img-front', label: 'label-file-front' },
    { side: 'back', input: 'file-back', hidden: 'new-img-back', label: 'label-file-back' }
  ];
  const load = (z, found) => {
    if (found.file) processImageSource(found.file, found.file.name || 'imagen pegada', z.hidden, z.label);
    else loadImageFromUrl(found.url, z.hidden, z.label);
  };
  zones.forEach(z => {
    const box = document.getElementById(z.input).parentElement;
    box.tabIndex = 0;
    const mark = () => { lastImageZone = z.side; };
    box.addEventListener('mouseenter', mark);
    box.addEventListener('focus', mark);
    box.addEventListener('click', mark);
    // Fase de captura: se atiende antes que el input de archivo, que solo acepta archivos locales
    box.addEventListener('dragover', e => { e.preventDefault(); e.stopPropagation(); box.classList.add('border-amber-500'); }, true);
    box.addEventListener('dragleave', () => box.classList.remove('border-amber-500'), true);
    box.addEventListener('drop', e => {
      e.preventDefault(); e.stopPropagation();
      box.classList.remove('border-amber-500');
      lastImageZone = z.side;
      const found = extractImageFromTransfer(e.dataTransfer);
      if (found) load(z, found);
      else document.getElementById(z.label).innerText = 'No se detectó ninguna imagen';
    }, true);
  });
  // Pegar (Ctrl+V) con la ficha abierta
  document.addEventListener('paste', e => {
    const modal = document.getElementById('create-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && t.type !== 'file') return;
    const found = extractImageFromTransfer(e.clipboardData);
    if (!found) return;
    e.preventDefault();
    load(zones.find(z => z.side === lastImageZone) || zones[0], found);
  });
}

async function handleSaveCoin(e) {
  e.preventDefault();
  if (pendingImageJobs > 0) { alert('Procesando imagen, espera un instante.'); return; }

  const editId = document.getElementById('edit-coin-id').value;
  const countryName = document.getElementById('new-country').value.trim();
  const periodName = document.getElementById('new-period').value.trim() || 'General';
  if (!countryName) return;
  if (!findCountryByName(countryName)) {
    const sim = similarExisting(countryName, countries);
    if (sim && confirm(`"${countryName}" no existe, pero hay un país parecido: "${sim.name}".\n\nAceptar = usar "${sim.name}"\nCancelar = crear "${countryName}" como país nuevo`)) { document.getElementById('new-country').value = sim.name; return handleSaveCoin(e); }
  } else {
    const cc = findCountryByName(countryName), simP = !findPeriodByName(cc.id, periodName) ? similarExisting(periodName, periodsOfCountry(cc.id)) : null;
    if (simP && confirm(`"${periodName}" no existe en ${cc.name}, pero hay un período parecido: "${simP.name}".\n\nAceptar = usar "${simP.name}"\nCancelar = crear "${periodName}" como período nuevo`)) { document.getElementById('new-period').value = simP.name; return handleSaveCoin(e); }
  }
  const numVal = document.getElementById('new-numista-url').value.trim(), ucoVal = document.getElementById('new-ucoin-url').value.trim();
  if (numVal && !numistaUrlOk(numVal)) { checkLinkField(document.getElementById('new-numista-url'), numistaUrlOk); alert('El enlace de Numista tiene que ser de numista.com (por ejemplo https://en.numista.com/…).'); document.getElementById('new-numista-url').focus(); return; }
  if (ucoVal && !ucoinUrlOk(ucoVal)) { checkLinkField(document.getElementById('new-ucoin-url'), ucoinUrlOk); alert('El enlace de Ucoin tiene que ser de ucoin.net (por ejemplo https://en.ucoin.net/…).'); document.getElementById('new-ucoin-url').focus(); return; }
  let kmVal = cleanKmValue(document.getElementById('new-km').value);
  if (!/\d/.test(kmVal)) kmVal = '';   // solo el prefijo («KM#») = sin número
  const fields = {
    denom: document.getElementById('new-denom').value,
    cecaMaterial: document.getElementById('new-ceca-material').value,
    km: kmVal,
    rarity: document.getElementById('new-rarity').value,
    type: coinType({ type: document.getElementById('new-type').value }),
    range: document.getElementById('new-range').value || 'S/F',
    numistaUrl: numVal,
    ucoinUrl: ucoVal,
    cecas: cecaEditCollect(),
    cecaMode: document.getElementById('new-ceca-mode').value === 'text' ? 'text' : 'icon'
  };
  const imgFront = document.getElementById('new-img-front').value;
  const imgBack = document.getElementById('new-img-back').value;

  const country = getOrCreateCountry(countryName);
  // v8.25: al editar una ficha y pasarla a un período que no existe, el nuevo se crea justo debajo del período de origen
  const prevCoin = editId ? coins.find(c => c.id === editId) : null;
  const afterPeriodId = prevCoin && prevCoin.countryId === country.id ? prevCoin.periodId : '';
  const period = getOrCreatePeriod(country.id, periodName, afterPeriodId);

  let savedCoin = null;
  if (editId) {
    const coin = coins.find(c => c.id === editId);
    if (coin) {
      savedCoin = coin;
      if (coin.periodId !== period.id) coin.order = nextCoinOrder(period.id);
      coin.countryId = country.id;
      coin.periodId = period.id;
      Object.assign(coin, fields);
      cecaRemapItems(coin);
    }
  } else {
    savedCoin = {
      id: newId(), countryId: country.id, periodId: period.id, ...fields,
      acquired: false, year: '', grade: '', hasFront: false, hasBack: false,
      order: nextCoinOrder(period.id), silverWeight: '', silverPurity: '900'
    };
    coins.push(savedCoin);
  }

  if (savedCoin) {
    for (const [side, flag, val] of [['front', 'hasFront', imgFront], ['back', 'hasBack', imgBack]]) {
      const key = imgKey(savedCoin.id, side);
      try {
        const unchanged = val && val === (document.getElementById(side === 'front' ? 'new-img-front' : 'new-img-back').dataset.orig || '');
        if (val && val.startsWith('data:') && !unchanged) {
          await dbPutImage(key, dataURLToBlob(val));
          forgetImageUrl(key);
          savedCoin[flag] = true;
        } else if (!val && savedCoin[flag]) {
          await dbDeleteImage(key);
          forgetImageUrl(key);
          savedCoin[flag] = false;
        }
      } catch (err) { console.error('Error guardando imagen', err); alert('No se pudo guardar una de las imágenes.'); }
    }
  }

  pruneEmpty();
  await persistMeta();
  currentCountryId = country.id;
  if (albumPeriodId && savedCoin.periodId !== albumPeriodId) albumPeriodId = savedCoin.periodId || '';
  saveCoins(savedCoin);
  closeCreateModal();
}

/* ----- Importar CSV ----- */
function openImportModal() {
  document.getElementById('import-csv-data').value = '';
  document.getElementById('import-modal').classList.remove('hidden');
}

function closeImportModal() {
  document.getElementById('import-modal').classList.add('hidden');
}

function handleCSVFileSelect(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) { document.getElementById('import-csv-data').value = String(e.target.result || '').replace(/^\uFEFF/, ''); event.target.value = ''; };
  reader.readAsText(file, 'UTF-8');
}

function processCSVImport() {
  const raw = document.getElementById('import-csv-data').value.trim();
  if (!raw) return;

  const imported = [];
  let skipped = 0, invalid = 0;
  for (let line of raw.split(/\r?\n/)) {
    line = line.replace(/^﻿/, '').trim();
    const norm = line.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (!line || /^pais\s*[;,]/.test(norm)) continue;   // cabecera ("país;período;…"); no confundir con "Países Bajos"

    const delimiter = line.includes(';') ? ';' : ',';
    const parts = line.split(delimiter).map(p => p.trim());
    if (parts.length < 7 || !parts[0]) { invalid++; continue; }

    const country = getOrCreateCountry(parts[0]);
    const period = getOrCreatePeriod(country.id, parts[1] || 'General');
    const rarity = RARITIES.includes(parts[4].toUpperCase()) ? parts[4].toUpperCase() : 'C';
    const dup = coins.some(x => x.periodId === period.id && normName(x.denom) === normName(parts[2]) &&
      normName(x.km) === normName(cleanKmValue(parts[6])) && normName(x.range) === normName(parts[5]) && normName(x.cecaMaterial) === normName(parts[3]));
    if (dup) { skipped++; continue; }
    const coin = {
      id: newId(), countryId: country.id, periodId: period.id,
      denom: parts[2], cecaMaterial: parts[3], rarity, type: DEFAULT_COIN_TYPE, range: parts[5], km: cleanKmValue(parts[6]),
      numistaUrl: '', ucoinUrl: '', acquired: false, year: '', grade: '', hasFront: false, hasBack: false,
      order: nextCoinOrder(period.id), silverWeight: '', silverPurity: '900'
    };
    coins.push(coin);
    imported.push(coin);
    currentCountryId = country.id;
    albumPeriodId = ''; albumGroup = '';
  }

  if (imported.length > 0) {
    persistMeta();
    saveCoins(imported);
    closeImportModal();
    const notes = [];
    if (skipped > 0) notes.push(`${skipped} ya existían y se han omitido`);
    if (invalid > 0) notes.push(`${invalid} ${invalid === 1 ? 'línea no tenía' : 'líneas no tenían'} las 7 columnas y se ${invalid === 1 ? 'ha ignorado' : 'han ignorado'}`);
    if (notes.length) alert(`${imported.length} monedas añadidas. ${notes.join('. ')}.`);
  } else {
    if (pruneEmpty()) persistMeta();   // quita países/períodos creados al leer filas que se han omitido
    alert(skipped > 0 && invalid === 0 ? 'Todas las monedas del CSV ya estaban en tu colección.' : 'Formato CSV no válido: cada línea necesita 7 columnas (país;período;denominación;ceca;rareza;rango;KM#).');
  }
}


/* ----- v8.51: historial de cambios de los usuarios no admin (solo lo ve el administrador) ----- */
let histRows = [];
async function openHistorial() {
  const ov = document.getElementById('hist-modal'), box = document.getElementById('hist-list');
  ov.classList.remove('hidden'); box.innerHTML = '<p class="xe-note">Cargando…</p>';
  try { histRows = await PMSync.historial(300); }
  catch (e) { histRows = []; box.innerHTML = '<p class="xe-note">No se pudo leer el historial. ¿Has ejecutado supabase/historial.sql en Supabase?</p>'; return; }
  const sel = document.getElementById('hist-user'), cur = sel.value;
  const users = [...new Set(histRows.map(r => r.email).filter(Boolean))];
  sel.innerHTML = '<option value="">Todos los usuarios</option>' + users.map(u => `<option value="${esc(u)}"${u === cur ? ' selected' : ''}>${esc(u)}</option>`).join('');
  renderHistorial();
}
function renderHistorial() {
  const box = document.getElementById('hist-list'), u = document.getElementById('hist-user').value;
  const list = histRows.filter(r => !u || r.email === u);
  if (!list.length) { box.innerHTML = '<p class="xe-note">Aún no hay cambios de usuarios.</p>'; return; }
  box.innerHTML = list.map(r => {
    const d = r.detalle || {}, f = new Date(r.creado);
    const when = f.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' }) + ' ' + f.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const coin = [d.denom, d.km, d.rango].filter(Boolean).join(' · ');
    const where = [d.pais, d.periodo].filter(Boolean).join(' › ');
    return `<div class="hist-row"><div class="hist-top"><b>${esc((r.email || '').split('@')[0])}</b> <span class="hist-act hist-${r.accion === 'añadió' ? 'add' : r.accion === 'quitó' ? 'del' : 'mod'}">${esc(r.accion)}</span><span class="hist-when">${when}</span></div><div class="hist-coin">${esc(coin || 'Ficha')}</div>${where ? `<div class="hist-where">${esc(where)}</div>` : ''}</div>`;
  }).join('');
}
async function clearHistorial() {
  if (!confirm('¿Vaciar todo el historial?')) return;
  try { await PMSync.clearHistorial(); histRows = []; renderHistorial(); } catch (e) { alert('No se pudo vaciar: ' + (e.message || e)); }
}
function closeHistorial() { document.getElementById('hist-modal').classList.add('hidden'); }
