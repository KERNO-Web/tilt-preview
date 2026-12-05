/* Пресеты читаемых точек. tile = плитка 400×260, hero = хиро 900×600.
   Кадр: fx/fy — центр в долях исходника, zoom — приближение относительно «cover» (< 1 — шире исходника, только для PNG с прозрачностью).
   Общий рецепт: фигура отдельно от фона (силуэт / вырез / альфа) + свой тон внутри фигуры + одна деталь в акцент. */
const BASE = {
  gamma: 1, contrast: 0.4, blur: 0.5, local: 0.5, edge: 0.3, cut: 0.1,
  shape: 'circle', grid: 'square', size: 1, fade: 0.04, fadeL: 0, bg: 0, key: 'auto', accentKey: '', accentTol: 0.2,
  soft: 0.1, inner: 'invert',
};
window.PRESETS = {
  cs2: Object.assign({}, BASE, {
    name: 'CS2', src: 'cs2', was: 'assets/t-cs2.png',
    // силуэт по тёмному на оранжевом фоне, внутри крупные точки на бликах, очки — акцент
    mode: 'silhouette', tone: 'dark', th: 0.55, shade: 0.6, inner: 'invert',
    levels: 4, minDot: 0.3, bg: 0.4, accentKey: 'ff3c00', accentTol: 0.25,
    pitchTile: 7, pitchHero: 10,
    tile: { fx: 0.75, fy: 0.45, zoom: 1.35 },
    // в хиро клеток больше: плавные размеры и сильнее локальный контраст, чтобы проявилась экипировка
    hero: { fx: 0.76, fy: 0.5, zoom: 1.05, levels: 0, minDot: 0.1, edge: 0.4, local: 1.2, shade: 0.8, blur: 0.3 },
  }),
  jugg: Object.assign({}, BASE, {
    name: 'Dota 2', src: 'jugg', was: 'assets/t-dota.png',
    // рендер героя с прозрачностью: силуэт по альфе, герой целиком справа
    mode: 'alpha', tone: 'dark', th: 0.5, shade: 0.7, inner: 'invert',
    levels: 4, minDot: 0.3,
    pitchTile: 7, pitchHero: 10,
    tile: { fx: 0.3, fy: 0.42, zoom: 0.8 },
    hero: { fx: 0.3, fy: 0.5, zoom: 0.68, levels: 0, minDot: 0.1, local: 1.2, shade: 0.8, blur: 0.3, edge: 0.4 },
  }),
  jinx: Object.assign({}, BASE, {
    name: 'LoL · Джинкс', src: 'jinxcut', was: 'assets/t-lol.png',
    // сплэш без фона (rembg локально), силуэт по альфе, причёска в акцент
    mode: 'alpha', tone: 'dark', th: 0.5, shade: 0.8, inner: 'invert',
    levels: 0, minDot: 0.12, edge: 0.6, accentKey: '3aa0e0', accentTol: 0.22,
    pitchTile: 6, pitchHero: 9,
    tile: { fx: 0.66, fy: 0.36, zoom: 1.35 }, hero: { fx: 0.62, fy: 0.42, zoom: 1.4 },
  }),
  yasuo: Object.assign({}, BASE, {
    name: 'LoL · Ясуо', src: 'yasuocut', was: 'assets/t-lol.png',
    mode: 'alpha', tone: 'dark', th: 0.5, shade: 0.75, inner: 'invert',
    levels: 0, minDot: 0.12, edge: 0.5,
    pitchTile: 6, pitchHero: 9,
    tile: { fx: 0.8, fy: 0.6, zoom: 1.3 }, hero: { fx: 0.78, fy: 0.55, zoom: 1.05 },
  }),
  garen: Object.assign({}, BASE, {
    name: 'LoL · Гарен', src: 'garencut', was: 'assets/t-lol.png',
    mode: 'alpha', tone: 'dark', th: 0.5, shade: 0.7, inner: 'invert',
    levels: 0, minDot: 0.12, edge: 0.5,
    pitchTile: 6, pitchHero: 9,
    tile: { fx: 0.45, fy: 0.35, zoom: 1.6 }, hero: { fx: 0.45, fy: 0.4, zoom: 1.2 },
  }),
  dotaKey: Object.assign({}, BASE, {
    name: 'Dota 2 · ключ-арт (плохой исходник)', src: 'dota', was: 'assets/t-dota.png',
    mode: 'cutout', tone: 'dark', th: 0.35, shade: 0.7, inner: 'invert', levels: 4, minDot: 0.3, bg: 0.3,
    pitchTile: 7, pitchHero: 10,
    tile: { fx: 0.55, fy: 0.5, zoom: 2 }, hero: { fx: 0.5, fy: 0.5, zoom: 1.2 },
  }),
  ahri: Object.assign({}, BASE, {
    name: 'LoL · Ари (как было)', src: 'ahri', was: 'assets/t-lol.png',
    mode: 'light', tone: 'light', th: 0.5, shade: 0.5, inner: 'same',
    contrast: 0, blur: 0, local: 0, edge: 0, levels: 0, cut: 0.05, minDot: 0, fade: 0,
    pitchTile: 5, pitchHero: 7,
    tile: { fx: 0.55, fy: 0.45, zoom: 1.3 }, hero: { fx: 0.55, fy: 0.5, zoom: 1 },
  }),
};
