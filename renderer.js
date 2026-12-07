/* MIMI MAFIA — handcrafted, deterministic Canvas 2D mansion renderer.
 * No assets, timers, input handlers, game rules or network side effects.
 * The client owns the animation loop and calls draw(snapshot, { map }).
 */
(function (root) {
  'use strict';

  const PALETTE = ['#e8ac85', '#97b7bd', '#b398c4', '#d99b9e', '#d8bd74', '#8eae8c', '#b0a391', '#7b91bd', '#ca8c62', '#b6bb8a', '#ccb7ce', '#91bcb0'];
  const INK = '#192c2c';
  const CREAM = '#f4efdc';
  const BRASS = '#c7a264';
  const FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const ROOM_NAMES = { ballroom: '무도회장', library: '서재', lounge: '응접실', security: '경비실', electrical: '전기실', storage: '창고', greenhouse: '온실', infirmary: '의무실', garden: '정원', boiler: '보일러실', workshop: '작업실', yard: '마당' };
  const FLOOR_MAT = { library: 'wood', lounge: 'wood', master: 'wood', guestroom: 'wood', archive: 'wood', attic: 'plank', workshop: 'plank', storage: 'plank', ballroom: 'marble', gallery: 'marble', infirmary: 'clinic', boiler: 'metal', electrical: 'metal', security: 'slate' };
  const STONE = ['#d3c2a5', '#b6a184', '#e2d2b6', '#a78f76'];
  const PROP_TYPES = ['books', 'telescope', 'tea', 'safe', 'fuses', 'crates', 'plant', 'microscope', 'fountain', 'boiler', 'tools', 'gramophone', 'clock', 'typewriter', 'radio', 'gears', 'bottles', 'flowers', 'medical', 'statue', 'pump', 'sewing', 'chess', 'painting', 'scroll', 'globe', 'candles', 'keys', 'wires', 'jars', 'seedlings', 'scales', 'sundial', 'pipes', 'workbench', 'piano', 'music', 'ledger', 'camera', 'generator', 'luggage', 'butterfly', 'vials', 'birdbath', 'valve', 'jewels', 'mirror', 'phonograph'];
  const EMPTY_WORLD = { width: 2400, height: 1700, rooms: [], corridors: [], obstacles: [], stations: [], vents: [], spawn: { x: 1200, y: 850 }, meeting: { x: 1200, y: 850 } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const finite = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  const colorIndex = value => ((Math.trunc(finite(value, 0)) % PALETTE.length) + PALETTE.length) % PALETTE.length;
  const hash = (x, y, seed) => { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return (n ^ (n >>> 16)) >>> 0; };
  const rect = (c, x, y, w, h, color) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), Math.max(0, Math.round(w)), Math.max(0, Math.round(h))); };
  const ellipse = (c, x, y, rx, ry, color) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };
  function line(c, x1, y1, x2, y2, color, width) { c.strokeStyle = color; c.lineWidth = width || 2; c.beginPath(); c.moveTo(Math.round(x1), Math.round(y1)); c.lineTo(Math.round(x2), Math.round(y2)); c.stroke(); }
  function poly(c, points, color) { c.fillStyle = color; c.beginPath(); points.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); }
  function frame(c, x, y, w, h, fill, edge) { rect(c, x, y, w, h, edge || INK); rect(c, x + 2, y + 2, w - 4, h - 4, fill); }
  function text(c, value, x, y, size, color, align, weight) { c.font = `${weight || 600} ${size}px ${FONT}`; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillStyle = color || CREAM; c.fillText(String(value), x, y); }
  function makeCanvas(w, h) {
    let canvas;
    if (root.document && root.document.createElement) canvas = root.document.createElement('canvas');
    else if (typeof root.OffscreenCanvas === 'function') canvas = new root.OffscreenCanvas(w, h);
    if (canvas) { canvas.width = Math.max(1, Math.ceil(w)); canvas.height = Math.max(1, Math.ceil(h)); }
    return canvas;
  }
  function star(c, x, y, color, size) { const s = size || 2; rect(c, x - s, y, s * 3, s, color); rect(c, x, y - s, s, s * 3, color); }
  function plant(c, x, y, style) {
    const leafy = style % 2 === 0;
    rect(c, x - 9, y - 2, 18, 5, '#423a2e');
    poly(c, [[x - 9, y - 11], [x + 9, y - 11], [x + 6, y + 1], [x - 6, y + 1]], '#ae6c4e');
    rect(c, x - 10, y - 13, 20, 5, '#c38b64');
    rect(c, x - 1, y - 38, 3, 26, '#607b49');
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? -1 : 1, yy = y - 17 - i * 6;
      poly(c, [[x, yy + 3], [x + side * (leafy ? 15 : 10), yy - 3], [x + side * 10, yy - 9], [x + side * 3, yy - 6]], i % 2 ? '#486c51' : '#78915b');
      if (style % 3 === 1) { rect(c, x + side * 9 - 2, yy - 8, 5, 5, '#d3a1a1'); rect(c, x + side * 10, yy - 7, 2, 2, '#e9cf89'); }
    }
  }
  function candle(c, x, y, arms) {
    rect(c, x - 7, y - 2, 14, 3, '#584a35'); rect(c, x - 4, y - 5, 8, 3, BRASS); rect(c, x - 1, y - 17, 3, 12, BRASS);
    const spots = arms ? [-10, 0, 10] : [0];
    if (arms) { rect(c, x - 11, y - 14, 23, 3, BRASS); rect(c, x - 11, y - 18, 3, 5, BRASS); rect(c, x + 9, y - 18, 3, 5, BRASS); }
    spots.forEach(dx => { rect(c, x + dx - 2, y - 27, 5, 11, '#ece0b7'); rect(c, x + dx - 1, y - 34, 3, 6, '#f3bb62'); rect(c, x + dx, y - 32, 2, 3, '#fff5c6'); });
  }
  function book(c, x, y, w, h, col) { frame(c, x, y, w, h, col, '#3b3730'); rect(c, x + 2, y + 4, w - 4, 2, '#c6b58a'); if (h > 16) rect(c, x + 2, y + h - 6, w - 4, 2, '#c6b58a'); }
  function shelf(c, x, y, w, h, seed) {
    frame(c, x, y, w, h, '#4b3d31', '#283432'); rect(c, x + 3, y + 2, w - 6, 4, '#bb9361');
    for (let row = 0; row < Math.max(1, Math.floor(h / 26)); row++) {
      const yy = y + 7 + row * 26; let xx = x + 6, i = 0;
      while (xx < x + w - 9) { const n = hash(i++, row, seed); const bw = 5 + n % 5, bh = 14 + (n >>> 4) % 7; if (xx + bw > x + w - 5) break; book(c, xx, yy + 21 - bh, bw, bh, ['#8f5960', '#678477', '#bd9c68', '#6c7990', '#9d7a59'][n % 5]); xx += bw + 2; }
      rect(c, x + 3, yy + 21, w - 6, 4, '#9b7550'); rect(c, x + 3, yy + 25, w - 6, 2, '#392f29');
    }
    rect(c, x, y + h - 2, w, 5, '#372f29');
  }
  function table(c, x, y, w, h, style) {
    rect(c, x + 5, y + h - 4, w, 11, '#192c2b55');
    rect(c, x + 6, y + h - 1, 5, 9, '#463a30'); rect(c, x + w - 11, y + h - 1, 5, 9, '#463a30');
    frame(c, x, y, w, h, style === 'metal' ? '#7e9490' : '#9d7651', '#343b32');
    rect(c, x + 3, y + 3, w - 6, 3, style === 'metal' ? '#bfd0c2' : '#c19966');
    rect(c, x + 3, y + h - 5, w - 6, 3, style === 'metal' ? '#536c69' : '#6c4d38');
    if (w > 38) { rect(c, x + 6, y + h - 12, w - 12, 2, '#6c5947'); rect(c, x + w / 2 - 3, y + h - 10, 6, 2, BRASS); }
  }

  // Each index has a distinct prop silhouette; world.kind can override with a semantic match.
  function propType(station) {
    const kind = String(station.kind || '').toLowerCase();
    // World station kinds may describe a whole room rather than a particular prop.
    // Keep those rooms varied: five book tasks should not produce five cloned shelves.
    const generic = ['music', 'book', 'tea', 'security', 'electric', 'crate', 'plant', 'medical', 'garden', 'boiler', 'tool'];
    if (generic.includes(kind)) {
      // 방 성격에 맞는 물건만 쓰고, 정원용 물건(해시계, 새 물통 등)은 정원·마당 미션에만 놓아요.
      const pools = {
        music: ['gramophone', 'music', 'piano', 'phonograph', 'candles'], book: ['books', 'ledger', 'scroll', 'globe', 'telescope'],
        tea: ['tea', 'chess', 'candles', 'mirror', 'jewels'], security: ['safe', 'keys', 'camera', 'typewriter', 'radio'],
        electric: ['fuses', 'wires', 'generator', 'radio', 'fuses'], crate: ['crates', 'luggage', 'crates', 'jars', 'luggage'],
        plant: ['plant', 'flowers', 'seedlings', 'plant', 'flowers'], medical: ['medical', 'vials', 'jars', 'bottles', 'microscope'],
        garden: ['flowers', 'seedlings', 'birdbath', 'sundial', 'statue'], boiler: ['boiler', 'pipes', 'valve', 'pump', 'gears'],
        tool: ['tools', 'workbench', 'gears', 'sewing', 'tools']
      };
      const pool = pools[kind] || pools.crate;
      return pool[Math.floor(Math.abs(finite(station.id, 0)) / 11) % pool.length];
    }
    const aliases = [['telescope', /telescope|astronom|별|망원/], ['microscope', /microscop|현미/], ['gramophone', /gramophone|phonograph|축음/], ['safe', /safe|금고/], ['plant', /plant|water|식물|물주/], ['books', /book|shelf|책/], ['fuses', /fuse|breaker|퓨즈/], ['pipes', /pipe|배관/], ['clock', /clock|시계/], ['tea', /tea|찻/], ['piano', /piano|피아노/], ['radio', /radio|주파수/], ['medical', /medical|bandage|붕대/], ['wires', /wire|배선/], ['generator', /generator|발전/], ['boiler', /boiler|보일러/], ['painting', /painting|그림/], ['keys', /key|열쇠/], ['crates', /crate|상자/], ['flowers', /flower|꽃/]];
    const match = aliases.find(pair => pair[1].test(kind));
    return match ? match[0] : PROP_TYPES[((finite(station.id, 0) % 48) + 48) % 48];
  }
  function stationProp(c, s) {
    const x = Math.round(s.x), y = Math.round(s.y), id = finite(s.id, 0), type = propType(s);
    const isHeavy = ['safe', 'boiler', 'generator', 'pipes', 'fuses', 'piano', 'fountain', 'statue', 'birdbath', 'sundial', 'plant', 'flowers', 'seedlings'].includes(type);
    ellipse(c, x + 3, y + 6, 26, 8, '#112b2b44');
    if (!isHeavy) table(c, x - 26, y - 13, 52, 23, ['microscope', 'medical', 'vials', 'scales'].includes(type) ? 'metal' : 'wood');
    c.save(); c.translate(x, y - 10);
    switch (type) {
      case 'books': case 'ledger': case 'scroll': {
        book(c, -21, -17, 12, 19, '#99725e'); book(c, -6, -21, 13, 23, '#54796e');
        poly(c, [[-10, -8], [1, -11], [15, -7], [15, 5], [1, 1], [-10, 4]], '#e9dfbd'); line(c, 1, -9, 1, 1, '#b2a583');
        for (let i = 0; i < 3; i++) { line(c, 4, -5 + i * 3, 12, -3 + i * 3, '#a09a82', 1); }
        rect(c, 18, -16, 2, 15, BRASS); poly(c, [[18, -16], [24, -24], [22, -15]], '#c1c6b2'); break;
      }
      case 'telescope': {
        line(c, 0, -8, -15, 13, '#c9a262', 3); line(c, 0, -8, 14, 13, '#c9a262', 3); line(c, 0, -8, 0, 13, '#8f734b', 3);
        c.save(); c.translate(0, -21); c.rotate(-0.42); frame(c, -22, -6, 39, 12, '#aa915e'); rect(c, -24, -8, 7, 16, '#d9b578'); rect(c, -25, -5, 3, 10, '#96bdc1'); rect(c, 16, -4, 8, 8, '#324747'); rect(c, -13, -3, 19, 2, '#e0c78b'); c.restore(); break;
      }
      case 'tea': {
        ellipse(c, -3, -3, 18, 8, '#d9d9bc'); rect(c, -12, -20, 19, 16, '#d3a18d'); rect(c, -10, -23, 15, 4, '#edc6a9'); rect(c, -6, -27, 5, 4, BRASS); frame(c, 7, -18, 8, 10, '#c5ae86', '#dfbd9b'); poly(c, [[-12, -18], [-21, -22], [-18, -11], [-10, -8]], '#d3a18d');
        for (const xx of [-17, 16]) { ellipse(c, xx, 4, 7, 3, '#a4b6ac'); rect(c, xx - 4, -5, 8, 8, CREAM); rect(c, xx - 2, -5, 4, 2, '#876347'); } break;
      }
      case 'safe': {
        frame(c, -24, -37, 48, 43, '#506764'); frame(c, -19, -32, 38, 33, '#6d8177', '#adac86'); rect(c, -13, -26, 3, 23, '#384d4c'); ellipse(c, 4, -17, 9, 9, '#243a39'); ellipse(c, 4, -17, 6, 6, '#bba575'); rect(c, 3, -23, 2, 7, '#eee0a7'); rect(c, 15, -15, 3, 12, '#dab778'); rect(c, -20, 6, 8, 5, '#283a36'); rect(c, 12, 6, 8, 5, '#283a36'); break;
      }
      case 'microscope': {
        frame(c, -13, 0, 30, 7, '#657c77'); rect(c, 2, -26, 6, 27, '#96b3aa'); rect(c, -10, -12, 25, 4, '#243c3d'); c.save(); c.translate(0, -26); c.rotate(-0.4); frame(c, -7, -10, 13, 23, '#b7cec4'); rect(c, -9, -13, 17, 5, '#324747'); c.restore(); ellipse(c, 8, -13, 5, 5, BRASS); rect(c, -9, -9, 6, 2, '#d1e6db'); break;
      }
      case 'gramophone': case 'phonograph': {
        frame(c, -20, -2, 37, 10, '#8e6041'); ellipse(c, -7, -4, 11, 5, '#263938'); ellipse(c, -7, -4, 3, 2, '#d5b36d'); line(c, 13, -4, 13, -22, BRASS, 3); poly(c, [[12, -20], [0, -29], [-16, -36], [-17, -17], [-2, -14]], '#d0a158'); poly(c, [[-17, -36], [-22, -32], [-22, -19], [-17, -17]], '#745a3e'); rect(c, 17, 2, 8, 3, BRASS); break;
      }
      case 'plant': case 'flowers': case 'seedlings': case 'butterfly': plant(c, 0, 10, type === 'flowers' ? 1 : id); if (type === 'seedlings') { plant(c, -16, 12, 4); plant(c, 16, 12, 1); } if (type === 'butterfly') { rect(c, 15, -30, 7, 5, '#d8b1bd'); rect(c, 21, -34, 6, 6, '#e7c57f'); rect(c, 21, -30, 2, 7, '#3b4840'); } break;
      case 'clock': {
        frame(c, -12, -40, 24, 48, '#7d573c'); frame(c, -16, -43, 32, 7, '#ba9661'); ellipse(c, 0, -25, 11, 11, '#d5c99e'); line(c, 0, -25, 0, -32, '#4e5345'); line(c, 0, -25, 6, -22, '#4e5345'); rect(c, -7, -9, 14, 13, '#3c4b40'); line(c, 0, -9, 2, 0, BRASS); ellipse(c, 2, 0, 4, 4, BRASS); break;
      }
      case 'typewriter': {
        frame(c, -18, -15, 37, 22, '#415454'); frame(c, -13, -32, 27, 19, '#e6dec0'); for (let i = 0; i < 4; i++) rect(c, -8, -28 + i * 3, 14 + i % 2 * 4, 1, '#a7a38e'); rect(c, -22, -16, 45, 5, '#263b3c'); for (let yy = -8; yy < 5; yy += 5) for (let xx = -13; xx < 16; xx += 6) rect(c, xx, yy, 3, 2, '#d4c79f'); break;
      }
      case 'radio': case 'camera': {
        frame(c, -21, -25, 42, 30, '#8b6747'); frame(c, -16, -20, 19, 17, '#334a45'); for (let yy = -17; yy < -3; yy += 4) line(c, -14, yy, 1, yy, '#81917a', 1); frame(c, 7, -19, 10, 7, '#d6c187'); ellipse(c, 12, -4, 4, 4, BRASS); if (type === 'camera') { ellipse(c, -6, -12, 11, 11, '#263e3e'); ellipse(c, -6, -12, 7, 7, '#8eafb0'); ellipse(c, -8, -15, 2, 2, '#d7e0cb'); } else line(c, 12, -25, 19, -40, '#b5bdab'); break;
      }
      case 'fuses': case 'wires': case 'generator': {
        frame(c, -25, -33, 50, 42, '#4f6865'); frame(c, -21, -29, 42, 34, '#243e3e', '#879687');
        for (let i = 0; i < 4; i++) { const xx = -16 + i * 10; line(c, xx, -21, xx + 3, -9, ['#b57164', '#cfb56c', '#7da3a3', '#9ab16f'][i], 3); frame(c, xx - 2, -27, 7, 8, '#d1c49d'); rect(c, xx - 1, -4, 4, 5, i === id % 4 ? '#e6c666' : '#6d8b73'); }
        if (type === 'generator') { rect(c, -30, 3, 60, 8, '#788b7b'); ellipse(c, 0, -14, 12, 12, '#819285'); ellipse(c, 0, -14, 6, 6, '#bda16b'); } break;
      }
      case 'boiler': case 'pipes': case 'valve': case 'pump': {
        rect(c, -25, -42, 9, 44, '#b0a477'); rect(c, -24, -43, 40, 7, '#c8b47e'); frame(c, -17, -31, 37, 37, '#6b817a'); rect(c, -20, -2, 43, 7, '#a2946e'); frame(c, -9, -22, 22, 15, '#304c48'); if (type === 'boiler') { rect(c, -5, -18, 5, 8, '#d48b53'); rect(c, 2, -19, 6, 9, '#e6b369'); }
        ellipse(c, 15, -30, 9, 9, '#a57158'); ellipse(c, 15, -30, 5, 5, '#3c5d57'); line(c, 15, -38, 15, -22, '#d3ad77', 2); line(c, 7, -30, 23, -30, '#d3ad77', 2); frame(c, -10, -40, 15, 11, '#e5d6a7'); line(c, -3, -34, 1, -37, '#5e5d4c', 1); break;
      }
      case 'gears': case 'tools': case 'workbench': {
        for (let i = 0; i < 3; i++) { const xx = -15 + i * 14, yy = -11 + i % 2 * 10; for (let j = 0; j < 4; j++) { c.save(); c.translate(xx, yy); c.rotate(j * Math.PI / 4); rect(c, -3, -12, 6, 24, '#b9a36e'); c.restore(); } ellipse(c, xx, yy, 8, 8, '#9e8f64'); ellipse(c, xx, yy, 3, 3, '#42544b'); }
        line(c, -18, 2, 15, -23, '#d7c8a0', 4); rect(c, 9, -28, 15, 8, '#657a71'); break;
      }
      case 'bottles': case 'vials': case 'medical': case 'jars': case 'scales': {
        for (let i = 0; i < 4; i++) { const xx = -20 + i * 12, hh = 15 + i % 2 * 7; rect(c, xx + 2, -hh - 5, 5, 6, '#d8cc9e'); frame(c, xx, -hh, 10, hh + 3, ['#7fa69a', '#cfa08f', '#b0aa82', '#97b6b9'][i], '#43615a'); rect(c, xx + 2, -hh + 3, 2, 7, '#c5d9c4'); rect(c, xx + 2, -5, 6, 5, '#e2dcc0'); }
        if (type === 'medical') { frame(c, -12, -18, 25, 22, '#dedcc0'); rect(c, -2, -14, 5, 14, '#af6b61'); rect(c, -7, -9, 15, 5, '#af6b61'); } break;
      }
      case 'fountain': case 'birdbath': case 'sundial': case 'statue': {
        ellipse(c, 0, 8, 29, 12, '#4f675d'); ellipse(c, 0, 5, 27, 11, '#a6ac91'); ellipse(c, 0, 3, 22, 8, '#7fa9a0'); rect(c, -6, -22, 12, 27, '#b2b99c'); ellipse(c, 0, -22, 19, 7, '#d0cdb0'); ellipse(c, 0, -24, 15, 4, '#90b4aa'); rect(c, -2, -36, 4, 13, '#bec8b4');
        if (type === 'statue') { rect(c, -9, -40, 18, 18, '#c1c6ac'); rect(c, -6, -49, 12, 11, '#d2d4bb'); rect(c, -11, -38, 4, 16, '#a5af98'); } else if (type === 'sundial') poly(c, [[-1, -24], [10, -40], [10, -24]], '#bca771'); else { rect(c, -1, -34, 2, 11, '#b8d8c5'); rect(c, -10, -17, 3, 4, '#d2e1cb'); } break;
      }
      case 'sewing': {
        frame(c, -20, 0, 41, 7, '#293f3e'); rect(c, -14, -22, 10, 23, '#46625a'); rect(c, -7, -26, 25, 10, '#46625a'); rect(c, 13, -20, 6, 15, '#59766a'); line(c, 15, -6, 15, 2, '#d9d2b4', 1); ellipse(c, -12, -17, 7, 7, BRASS); rect(c, 2, -32, 7, 6, '#d6b9a4'); poly(c, [[2, 2], [18, 0], [23, 11], [5, 12]], '#c28e89'); break;
      }
      case 'chess': {
        for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) rect(c, -20 + i * 7, -20 + j * 5, 7, 5, (i + j) % 2 ? '#576c59' : '#d7c99c');
        for (const p of [[-15, -18], [13, -14], [-1, -4], [18, 4], [-11, 4]]) { rect(c, p[0] - 3, p[1] - 5, 6, 9, p[0] > 0 ? '#263d3b' : '#eee1b8'); rect(c, p[0] - 1, p[1] - 9, 3, 5, p[0] > 0 ? '#263d3b' : '#eee1b8'); } break;
      }
      case 'painting': case 'mirror': {
        frame(c, -20, -36, 40, 37, '#acb7a0', '#b49a63'); frame(c, -16, -32, 32, 29, type === 'mirror' ? '#8eafb0' : '#6e9188', '#5c5a43');
        poly(c, [[-14, -6], [-4, -22], [3, -14], [10, -25], [15, -6]], type === 'mirror' ? '#c6d2c0' : '#456759'); rect(c, -10, -29, 6, 6, '#e8c887'); rect(c, -23, 0, 46, 5, '#72583b'); break;
      }
      case 'piano': {
        frame(c, -31, -33, 62, 42, '#354a41'); rect(c, -27, -29, 54, 3, '#927d51'); rect(c, -29, -7, 58, 13, '#e4ddbd'); for (let i = 0; i < 13; i++) { line(c, -26 + i * 4, -5, -26 + i * 4, 5, '#9a9983', 1); if (i % 7 !== 2 && i % 7 !== 6) rect(c, -24 + i * 4, -6, 2, 7, '#263c35'); } rect(c, -8, -27, 18, 15, '#ded7b6'); line(c, 1, -26, 1, -13, '#aca88c', 1); break;
      }
      case 'music': case 'candles': candle(c, 0, 4, true); if (type === 'music') { rect(c, -22, -5, 12, 10, '#dfd5b5'); line(c, -20, -2, -12, -2, '#8d9479', 1); } break;
      case 'keys': case 'jewels': {
        frame(c, -21, -20, 42, 26, '#703f39', '#bc975b'); frame(c, -17, -16, 34, 18, '#435e52');
        for (let i = 0; i < 3; i++) { const xx = -12 + i * 12; if (type === 'jewels') poly(c, [[xx, -15], [xx + 5, -10], [xx, -3], [xx - 5, -10]], ['#b88c9e', '#b8cc9b', '#8bb5b9'][i]); else { ellipse(c, xx, -10, 4, 4, '#cbb071'); ellipse(c, xx, -10, 2, 2, '#435e52'); rect(c, xx - 1, -7, 3, 10, '#cbb071'); rect(c, xx + 1, -1, 4, 3, '#cbb071'); } } break;
      }
      case 'globe': {
        frame(c, -15, 2, 31, 5, '#6b5540'); line(c, 0, -6, 0, 3, BRASS, 4); ellipse(c, 0, -19, 18, 18, '#c0ac73'); ellipse(c, 0, -20, 14, 15, '#82a59b'); poly(c, [[-10, -29], [-2, -31], [1, -24], [-4, -18], [-9, -21]], '#d1c394'); poly(c, [[4, -23], [12, -20], [9, -11], [3, -14]], '#c8bd8b'); line(c, -16, -17, 15, -23, '#c6b17d', 2); break;
      }
      default: {
        const luggage = type === 'luggage'; frame(c, -23, -23, 46, 30, luggage ? '#a07551' : '#9e8054'); rect(c, -18, -20, 4, 25, '#d2b57c'); rect(c, 13, -20, 4, 25, '#d2b57c'); line(c, -20, -19, 19, 2, '#705b41', 3); if (luggage) { frame(c, -7, -30, 15, 8, '#9e8054'); frame(c, -4, -9, 9, 8, '#d1b57c'); } else { line(c, -20, 2, 19, -19, '#705b41', 3); } break;
      }
    }
    c.restore();
  }

  function tint(hex, amt) {
    const n = parseInt(String(hex).slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, t = amt < 0 ? 0 : 255, k = Math.abs(amt);
    const m = v => Math.round(v + (t - v) * k);
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }

  // ---- 도트 캐릭터: 칸(1칸 = 2px)을 하나하나 찍어서 만드는 픽셀 스프라이트 ----
  const SPR_W = 28, SPR_H = 48, SPR_CX = 14, SPR_B = 42, SPR_U = 2, SPR_BASE = SPR_B + 1, SPR_FEET = 4;
  const spriteCache = {};
  const pxGrid = () => Array.from({ length: SPR_H }, () => new Array(SPR_W).fill('.'));
  function pxEll(g, cx, cy, rx, ry, ch) {
    for (let y = 0; y < SPR_H; y++) for (let x = 0; x < SPR_W; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) g[y][x] = ch;
    }
  }
  const pxBlob = (g, cx, cy, rx, ry, ch) => { pxEll(g, cx, cy, rx + 1, ry + 1, 'k'); pxEll(g, cx, cy, rx, ry, ch); };
  function pxRect(g, x0, y0, x1, y1, ch) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y] && x >= 0 && x < SPR_W) g[y][x] = ch; }
  function pxSet(g, x, y, ch) { if (g[y] && x >= 0 && x < SPR_W) g[y][x] = ch; }
  function pxTri(g, p, ch) {
    const s = (a, b, c) => (a[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (a[1] - c[1]);
    for (let y = 0; y < SPR_H; y++) for (let x = 0; x < SPR_W; x++) {
      const q = [x + 0.5, y + 0.5], d1 = s(q, p[0], p[1]), d2 = s(q, p[1], p[2]), d3 = s(q, p[2], p[0]);
      if (!((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))) g[y][x] = ch;
    }
  }
  function pxOutline(g) {
    const add = [];
    for (let y = 0; y < SPR_H; y++) for (let x = 0; x < SPR_W; x++) {
      if (g[y][x] !== '.') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const v = g[y + dy] && g[y + dy][x + dx];
        if (v && v !== '.' && v !== 'k') { add.push([x, y]); break; }
      }
    }
    add.forEach(([x, y]) => { g[y][x] = 'k'; });
  }
  function pxRuns(g) {
    const runs = [];
    for (let y = 0; y < SPR_H; y++) {
      let x = 0;
      while (x < SPR_W) {
        const ch = g[y][x];
        if (ch === '.') { x++; continue; }
        let e = x; while (e + 1 < SPR_W && g[y][e + 1] === ch) e++;
        runs.push([x, y, e - x + 1, ch]); x = e + 1;
      }
    }
    return runs;
  }
  function buildSprite(species, ghost) {
    const key = species + (ghost ? 'g' : '');
    if (spriteCache[key]) return spriteCache[key];
    const cx = SPR_CX, B = SPR_B, hy = B - 14, body = pxGrid(), head = pxGrid();
    if (ghost) {
      pxEll(body, cx, B - 9, 7.5, 7, 'g'); pxRect(body, 7, B - 9, 20, B - 3, 'g');
      for (let x = 7; x <= 20; x++) { const ch = (x + 1) % 4 === 0 ? '.' : 'g'; body[B - 2][x] = ch; body[B - 1][x] = ch; }
    } else {
      if (species === 1) {
        [[21, 40], [22, 40], [23, 39], [24, 38], [24, 37], [24, 36], [24, 35], [23, 34], [23, 33]].forEach((p, i, a) => pxRect(body, p[0], p[1], p[0] + 1, p[1] + 1, i >= a.length - 2 ? 'd' : 's'));
      } else if (species === 2) pxBlob(body, cx + 7.5, B - 3.5, 2.2, 2.2, 'w');
      pxBlob(body, cx, B - 5, 6.5, 4.5, 'o'); pxEll(body, cx, B - 5, 3.6, 3.6, 'O');
      pxRect(body, 13, B - 6, 14, B - 6, 'b'); pxRect(body, 13, B - 3, 14, B - 3, 'b');
      pxBlob(body, cx - 7.5, B - 6, 1.8, 2.6, 's'); pxBlob(body, cx + 7.5, B - 6, 1.8, 2.6, 's');
    }
    pxOutline(body);
    // Ears first, then the big round head over them.
    if (species === 2) {
      for (const sd of [-1, 1]) { pxBlob(head, cx + sd * 4.2, hy - 12.5, 2.4, 6.5, 's'); pxEll(head, cx + sd * 4.2, hy - 12, 1.1, 4.5, 'p'); }
    } else if (species === 1) {
      for (const sd of [-1, 1]) {
        pxTri(head, [[cx + sd * 9, hy - 2], [cx + sd * 8, hy - 10.5], [cx + sd * 2.5, hy - 6]], 's');
        pxTri(head, [[cx + sd * 8, hy - 4], [cx + sd * 7.6, hy - 8.2], [cx + sd * 4.6, hy - 5.6]], 'p');
      }
    } else {
      for (const sd of [-1, 1]) { pxBlob(head, cx + sd * 6.5, hy - 6.4, 2.7, 2.7, 's'); pxEll(head, cx + sd * 6.5, hy - 7.2, 1.3, 1.3, 'p'); }
    }
    pxBlob(head, cx, hy, species === 1 ? 8.5 : species === 2 ? 7.5 : 8, species === 1 || species === 2 ? 6.5 : 7, 's');
    pxRect(head, 10, hy - 5, 11, hy - 5, 'l'); pxSet(head, 9, hy - 4, 'l');
    pxEll(head, cx, hy + 3.5, 3.6, 2.3, 'c');
    pxRect(head, 13, hy + 2, 14, hy + 2, species === 1 || species === 2 ? 'p' : 'k');
    pxSet(head, 12, hy + 4, 'k'); pxSet(head, 15, hy + 4, 'k'); pxRect(head, 13, hy + 5, 14, hy + 5, 'k');
    pxRect(head, 8, hy + 3, 9, hy + 3, 'B'); pxRect(head, 18, hy + 3, 19, hy + 3, 'B');
    if (species === 2) pxRect(head, 13, hy + 6, 14, hy + 6, 'w');
    if (species === 1) {
      pxRect(head, 13, hy - 6, 14, hy - 5, 'd'); pxSet(head, 10, hy - 5, 'd'); pxSet(head, 17, hy - 5, 'd');
      [[6, 2], [7, 2], [6, 4], [7, 4], [20, 2], [21, 2], [20, 4], [21, 4]].forEach(p => pxSet(head, p[0], hy + p[1], 'm'));
    }
    if (!ghost) {
      pxBlob(head, cx, hy + 7.7, 4.5, 0.8, 'r');
      pxRect(head, 17, B - 7, 19, B - 3, 'k'); pxRect(head, 18, B - 6, 18, B - 4, 'R');
    }
    pxOutline(head);
    return (spriteCache[key] = { body: pxRuns(body), head: pxRuns(head), eyeRow: hy - 1 });
  }

  function animal(c, x, y, color, opts) {
    const o = opts || {}, index = colorIndex(color), skin = (o.style && /^#[0-9a-f]{6}$/i.test(o.style.skin || '')) ? o.style.skin : PALETTE[index], species = index % 3, U = SPR_U;
    const colors = { s: skin, d: tint(skin, -0.16), l: tint(skin, 0.45), o: tint(skin, -0.36), O: tint(skin, -0.2), b: BRASS, k: INK, p: '#e8a5a2', w: '#fff8ee', c: '#fbefe0', r: '#c77a70', R: '#a45f57', g: '#e2ece6', m: '#6d5546', B: '#f27f8c' };
    const bob = o.moving && !o.reduced ? Math.sin(o.time * 0.010) * 1.7 : 0;
    const step = o.moving && !o.reduced ? Math.sin(o.time * 0.014) * 1.35 : 0;
    const look = Math.round(clamp(finite(o.facing, 0), -2, 2) / 2);
    const spr = buildSprite(species, false);
    const px = col => (col - SPR_CX) * U, py = row => (row - SPR_BASE) * U - SPR_FEET;
    const cell = (col, row, w, h, ch) => { c.fillStyle = colors[ch]; c.fillRect(px(col), py(row), w * U + 0.35, h * U + 0.35); };
    c.save(); c.translate(x, y);
    if (!o.avatar) ellipse(c, 0, 2, 15, 5, o.ghost ? '#0e292820' : '#0e292855');
    c.globalAlpha = o.ghost ? 0.42 : 1;
    c.translate(0, bob);
    {
      // 두 발: 걸을 때 번갈아 움직여요.
      c.fillStyle = INK; c.fillRect(-10, -SPR_FEET + step, 8, SPR_FEET); c.fillRect(2, -SPR_FEET - step, 8, SPR_FEET);
      c.fillStyle = skin; c.fillRect(-9, -SPR_FEET + step, 6, SPR_FEET - 1); c.fillRect(3, -SPR_FEET - step, 6, SPR_FEET - 1);
    }
    spr.body.forEach(r => cell(r[0], r[1], r[2], 1, r[3]));
    spr.head.forEach(r => cell(r[0], r[1], r[2], 1, r[3]));
    // 눈은 따로 그려서 바라보는 방향으로 한 칸씩 움직여요.
    for (const ex of [9, 17]) { cell(ex + look, spr.eyeRow, 2, 3, 'k'); cell(ex + look, spr.eyeRow, 1, 1, 'w'); }
    // ---- 꾸미기: 모자 · 안경 · 목 장식 (내 캐릭터에만 적용) ----
    if (o.style) {
      const st = o.style, ac = /^#[0-9a-f]{6}$/i.test(st.accent || '') ? st.accent : '#c77a70';
      const dk = tint(ac, -0.35), lt = tint(ac, 0.4), GOLD = '#f0c65e', PINK = '#f6b8c8';
      const R = (col, row, w, h, color) => { c.fillStyle = color; c.fillRect(px(col), py(row), w * U + 0.35, h * U + 0.35); };
      switch (st.hat) {
        case 'cap': R(9, 18, 11, 3, ac); R(7, 21, 15, 1, dk); R(13, 17, 2, 1, lt); break;
        case 'beanie': R(9, 17, 11, 1, ac); R(8, 18, 13, 3, ac); R(8, 19, 13, 1, lt); R(8, 21, 13, 1, dk); R(13, 15, 3, 2, '#fff8ee'); break;
        case 'crown': R(9, 19, 11, 2, GOLD); R(9, 17, 2, 2, GOLD); R(13, 16, 3, 3, GOLD); R(18, 17, 2, 2, GOLD); R(14, 20, 1, 1, '#e2574c'); break;
        case 'party': R(11, 20, 7, 1, ac); R(12, 19, 5, 1, lt); R(13, 18, 3, 1, ac); R(13, 17, 3, 1, lt); R(14, 16, 1, 1, ac); R(13, 14, 3, 2, GOLD); break;
        case 'bow': R(16, 18, 3, 4, ac); R(21, 18, 3, 4, ac); R(19, 19, 2, 2, dk); break;
        case 'flower': R(19, 17, 2, 1, PINK); R(18, 18, 1, 2, PINK); R(21, 18, 1, 2, PINK); R(19, 20, 2, 1, PINK); R(19, 18, 2, 2, GOLD); break;
      }
      if (st.eyes === 'glasses') {
        const f = '#2b2b33';
        for (const x0 of [8, 16]) { R(x0, 26, 4, 1, f); R(x0, 30, 4, 1, f); R(x0, 27, 1, 3, f); R(x0 + 3, 27, 1, 3, f); }
        R(12, 27, 4, 1, f);
      } else if (st.eyes === 'sun') {
        R(8, 26, 4, 4, '#14141c'); R(16, 26, 4, 4, '#14141c'); R(12, 26, 4, 1, '#14141c'); R(9, 27, 1, 1, '#6c7a9a'); R(17, 27, 1, 1, '#6c7a9a');
      }
      switch (st.neck) {
        case 'scarf': R(8, 35, 13, 2, ac); R(8, 36, 13, 1, dk); R(17, 37, 3, 4, ac); R(17, 40, 3, 1, dk); break;
        case 'bowtie': R(11, 36, 3, 3, ac); R(16, 36, 3, 3, ac); R(14, 37, 2, 2, dk); break;
        case 'bell': R(13, 36, 3, 1, '#b8902f'); R(14, 37, 2, 2, GOLD); break;
      }
    }
    if (o.self && !o.avatar) { [[22, 33, 1, 3], [21, 34, 3, 1]].forEach(r => cell(r[0], r[1], r[2], r[3], 'b')); }
    c.restore();
  }

  class MimiRenderer {
    constructor(canvas) {
      if (!canvas || typeof canvas.getContext !== 'function') throw new TypeError('MimiRenderer requires a canvas');
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.width = 1; this.height = 1; this.dpr = 1; this.zoom = 1;
      this.camera = { x: 1200, y: 850 }; this._cameraReady = false;
      this._world = null; this._cacheKey = ''; this._base = null; this._lights = [];
      this._positions = new Map(); this._lastFrame = 0; this._meId = null; this._phase = null;
      this._dark = makeCanvas(1, 1); this._destroyed = false;
      this.reducedMotion = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
      this._onResize = this.resize.bind(this);
      if (root.addEventListener) root.addEventListener('resize', this._onResize, { passive: true });
      if (typeof root.ResizeObserver === 'function') { this._observer = new root.ResizeObserver(this._onResize); this._observer.observe(canvas); }
      if (canvas.style) canvas.style.imageRendering = 'pixelated';
      this.resize();
    }

    resize() {
      if (this._destroyed) return;
      const box = this.canvas.getBoundingClientRect ? this.canvas.getBoundingClientRect() : null;
      const w = Math.max(1, Math.round(box && box.width || this.canvas.clientWidth || this.width || 960));
      const h = Math.max(1, Math.round(box && box.height || this.canvas.clientHeight || this.height || 600));
      this.dpr = clamp(finite(root.devicePixelRatio, 1), 1, this._dprCap || 2); this.width = w; this.height = h;
      const pw = Math.round(w * this.dpr), ph = Math.round(h * this.dpr);
      if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
      this.zoom = w < 480 ? 0.875 : w < 760 ? 1 : w < 1100 ? 1.25 : 1.5;
      const dw = Math.max(1, Math.ceil(pw / 2)), dh = Math.max(1, Math.ceil(ph / 2));
      if (this._dark && (this._dark.width !== dw || this._dark.height !== dh)) { this._dark.width = dw; this._dark.height = dh; }
      if (this.ctx) this.ctx.imageSmoothingEnabled = false;
    }

    worldToScreen(x, y) { return { x: (x - this.camera.x) * this.zoom + this.width / 2, y: (y - this.camera.y) * this.zoom + this.height / 2 }; }

    _worldData() { const w = root.MimiWorld; return w && Array.isArray(w.rooms) ? w : EMPTY_WORLD; }
    _cacheWorld(world) {
      const key = [world.width, world.height, world.rooms.length, (world.corridors || []).length, (world.obstacles || []).length, (world.stations || []).length, (world.vents || []).length].join(':');
      if (world === this._world && key === this._cacheKey && this._base) return;
      this._world = world; this._cacheKey = key; this._lights = [];
      this._base = makeCanvas(world.width || 2400, world.height || 1700);
      if (!this._base) return;
      const c = this._base.getContext('2d'); if (!c) { this._base = null; return; }
      c.imageSmoothingEnabled = false;
      rect(c, 0, 0, this._base.width, this._base.height, '#2c1b24');
      // Courtyard cobbles remain subtly visible outside the house footprint.
      for (let yy = 0; yy < this._base.height; yy += 32) for (let xx = 0; xx < this._base.width; xx += 48) {
        const xx2 = xx + (yy / 32 % 2 ? -24 : 0); rect(c, xx2 + 1, yy + 1, 46, 30, ['#402731', '#492c35', '#39232e'][hash(xx, yy, 8) % 3]);
        if (hash(xx, yy, 9) % 7 === 0) rect(c, xx2 + 5, yy + 25, 10, 2, '#68413e');
      }
      // 2층 구역: 마당 대신 어두운 지붕 목재 바닥이 깔려 있어요. 1층과는 계단으로만 이어져요.
      if (world.floorHeight) {
        const fy = world.floorHeight - 60, fh = this._base.height - fy;
        rect(c, 0, fy, this._base.width, fh, '#21151d');
        for (let yy = fy; yy < this._base.height; yy += 40) for (let xx = 0; xx < this._base.width; xx += 64) {
          const xo = xx + ((yy - fy) / 40 % 2 ? -32 : 0);
          rect(c, xo + 1, yy + 1, 62, 38, ['#2d1c26', '#38212b', '#271822'][hash(xx, yy, 5) % 3]);
          if (hash(xx, yy, 6) % 6 === 0) rect(c, xo + 8, yy + 30, 20, 2, '#49313a');
        }
        rect(c, 0, fy, this._base.width, 4, '#70443f');
      }
      (world.corridors || []).forEach((r, i) => this._floor(c, r, 'hall', i));
      world.rooms.forEach((r, i) => this._floor(c, r, r.id, i));
      world.rooms.forEach((r, i) => this._roomDecor(c, r, i));
      world.rooms.forEach(r => this._walls(c, r, world));
      world.rooms.forEach(r => this._windows(c, r, world));
      world.rooms.forEach(r => this._wallArt(c, r, world));
      world.rooms.forEach(r => this._corners(c, r, world));
      // Obstacles share their engine footprint; all ornamentation is purely visual.
      (world.obstacles || []).slice().sort((a, b) => a.y + a.h - b.y - b.h).forEach((o, i) => this._obstacle(c, o, i));
      (world.stations || []).forEach(s => { if (Number.isFinite(s.x) && Number.isFinite(s.y)) stationProp(c, s); });
      (world.vents || []).forEach(v => this._vent(c, v));
      (world.stairs || []).forEach(st => this._stairs(c, st));
      this._meeting(c, world.meeting || world.spawn);
    }

    // 입체 계단: 1층 토막은 발판·챌판·옆판이 보이는 오르막, 2층 토막은 아래로 내려가는 계단통이에요.
    // 두 토막은 같은 계단의 아래쪽 절반/위쪽 절반이라, 캐릭터는 걸어 오르는 동안 서서히 높아져요 (world.stairLevel).
    _stairs(c, st) {
      const world = this._world, G = world.stairGeom || { T: 20, D: 8, SIDE: 8, rise: 44 };
      const T = G.T, D = G.D, SIDE = G.SIDE, RISE = G.rise, R = Math.round;
      const lo = st.low, hi = st.high, L = lo.h - T, tot = 2 * L - D, n = Math.max(6, Math.round(L / 9));
      const cx = lo.x + lo.w / 2;
      // ---------- 1층 토막: 남쪽(아래)에서 북쪽(위)으로 올라가는 계단 ----------
      {
        const yb = lo.y + lo.h, d = L / n, lift = k => RISE * Math.min(1, d * (k + 1) / tot), etop = lift(n - 1);
        const backBottom = R(lo.y + T - etop), backTop = backBottom - 34;
        rect(c, lo.x + 5, lo.y + 10, lo.w, lo.h, '#2a172555');
        // 뒷벽: 위층으로 이어지는 어두운 입구
        rect(c, lo.x, backTop, lo.w, backBottom - backTop + 2, '#51323a');
        rect(c, lo.x, backTop, lo.w, 4, '#c07a61');
        rect(c, lo.x + SIDE + 4, backTop + 9, lo.w - 2 * SIDE - 8, backBottom - backTop - 7, '#1c1119');
        rect(c, lo.x + SIDE + 4, backTop + 9, lo.w - 2 * SIDE - 8, 2, '#38232d');
        for (let k = n - 1; k >= 0; k--) {
          const lk = lift(k), prev = k ? lift(k - 1) : 0, farY = yb - (k + 1) * d, treadY = R(farY - lk), tH = R(d) + 1;
          const riser = Math.max(1, Math.ceil(lk - prev));
          // 옆판(난간 아래 벽): 발판 위에서 바닥까지
          for (const sx of [lo.x, lo.x + lo.w - SIDE]) {
            rect(c, sx, treadY, SIDE, R(lk + d) + 1, '#77464a');
            rect(c, sx, treadY, SIDE, 2, '#e1bd82');
            rect(c, sx + (sx === lo.x ? SIDE - 2 : 0), treadY, 2, R(lk + d) + 1, '#402932');
          }
          const shade = 118 + Math.round(k / (n - 1) * 30);
          rect(c, lo.x + SIDE, treadY, lo.w - 2 * SIDE, tH, `rgb(${shade}, ${Math.round(shade * .62)}, ${Math.round(shade * .56)})`);
          rect(c, lo.x + SIDE, treadY, lo.w - 2 * SIDE, 1, '#f0d9a0');
          rect(c, lo.x + SIDE, treadY + tH, lo.w - 2 * SIDE, riser, '#5b3737');
          rect(c, lo.x + SIDE, treadY + tH + riser - 1, lo.w - 2 * SIDE, 1, '#2c1c25');
        }
        // 난간 기둥
        for (let k = 0; k < n; k += 2) {
          const py = R(yb - (k + 1) * d - lift(k));
          for (const px of [lo.x + 3, lo.x + lo.w - 3]) { rect(c, px - 1, py - 14, 3, 14, '#d3ad76'); rect(c, px - 2, py - 15, 5, 3, '#e1bd82'); }
        }
        const sy = backTop - 8;
        frame(c, cx - 22, sy - 17, 44, 17, '#57313c', '#d3aa72'); text(c, '▲ 2층', cx, sy - 8, 10, '#f5e4b0', 'center', 800);
      }
      // ---------- 2층 토막: 북쪽(위)에서 남쪽(아래)으로 내려가는 계단통 ----------
      {
        const level = y => Math.min(1, Math.max(0, (L + (hi.y + hi.h - T - D - y)) / tot));
        const n2 = Math.max(6, Math.round(hi.h / 9)), d2 = hi.h / n2;
        const depth = j => RISE * (1 - level(hi.y + (j + 0.5) * d2));
        rect(c, hi.x - 2, hi.y - 3, hi.w + 4, hi.h + 15, '#4e3038');
        rect(c, hi.x, hi.y, hi.w, hi.h + 4, '#1c1118');
        for (let j = 0; j < n2; j++) {
          const dj = depth(j), next = j + 1 < n2 ? depth(j + 1) : dj + 4;
          const treadY = R(hi.y + j * d2 + dj), tH = R(d2) + 1, riser = Math.max(1, Math.ceil(next - dj));
          if (treadY > hi.y + hi.h + 6) break;
          rect(c, hi.x + SIDE, treadY, hi.w - 2 * SIDE, tH, `rgb(${R(145 - j * 3)}, ${R((145 - j * 3) * .62)}, ${R((145 - j * 3) * .56)})`);
          rect(c, hi.x + SIDE, treadY, hi.w - 2 * SIDE, 1, '#f0d9a0');
          rect(c, hi.x + SIDE, treadY + tH, hi.w - 2 * SIDE, riser, '#5b3737');
          rect(c, hi.x + SIDE, treadY + tH + riser - 1, hi.w - 2 * SIDE, 1, '#2c1c25');
        }
        // 계단통 옆 난간(층 바닥 높이)과 앞쪽 난간
        for (const sx of [hi.x, hi.x + hi.w - SIDE]) { rect(c, sx, hi.y, SIDE, hi.h, '#77464a'); rect(c, sx, hi.y, SIDE, hi.h, '#77464a'); rect(c, sx + 3, hi.y, 2, hi.h, '#e1bd82'); }
        rect(c, hi.x, hi.y + hi.h, hi.w, 12, '#51323a'); rect(c, hi.x, hi.y + hi.h, hi.w, 3, '#c07a61');
        for (let px = hi.x + 6; px < hi.x + hi.w; px += 16) { rect(c, px - 1, hi.y + hi.h - 12, 3, 13, '#d3ad76'); rect(c, px - 2, hi.y + hi.h - 13, 5, 3, '#e1bd82'); }
        rect(c, hi.x, hi.y + hi.h - 12, hi.w, 2, '#d3ad76');
        for (let py = hi.y + 6; py < hi.y + hi.h - 8; py += 20) for (const px of [hi.x + 3, hi.x + hi.w - 3]) { rect(c, px - 1, py - 8, 3, 12, '#d3ad76'); rect(c, px - 2, py - 9, 5, 3, '#e1bd82'); }
        rect(c, hi.x - 2, hi.y - 3, hi.w + 4, 3, '#c07a61');
        frame(c, cx - 22, hi.y - 26, 44, 17, '#57313c', '#d3aa72'); text(c, '▼ 1층', cx, hi.y - 17, 10, '#f5e4b0', 'center', 800);
      }
    }

    _floor(c, r, room, seed) {
      const x = finite(r.x, 0), y = finite(r.y, 0), w = finite(r.w, 0), h = finite(r.h, 0);
      if (room === 'yard') { this._yardFloor(c, x, y, w, h); return; }
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      const carpet = room === 'hall';
      const stone = !carpet;
      rect(c, x, y, w, h, carpet ? '#432b38' : '#b4a184');
      if (FLOOR_MAT[room]) this._material(c, x, y, w, h, FLOOR_MAT[room], seed);
      else if (carpet) {
        for (let yy = 0; yy < h; yy += 32) for (let xx = 0; xx < w; xx += 32) {
          const i = Math.floor((x + xx) / 32), j = Math.floor((y + yy) / 32), n = hash(i, j, seed);
          rect(c, x + xx + 1, y + yy + 1, 30, 30, n % 2 ? '#4c303d' : '#573641');
          poly(c, [[x + xx + 16, y + yy + 6], [x + xx + 26, y + yy + 16], [x + xx + 16, y + yy + 26], [x + xx + 6, y + yy + 16]], '#b17a6655');
          poly(c, [[x + xx + 16, y + yy + 11], [x + xx + 21, y + yy + 16], [x + xx + 16, y + yy + 21], [x + xx + 11, y + yy + 16]], '#d3ae7655');
        }
      } else if (stone) {
        const tile = room === 'garden' ? 30 : 32;
        for (let yy = 0; yy < h; yy += tile) for (let xx = 0; xx < w; xx += tile) {
          const i = Math.floor(xx / tile), j = Math.floor(yy / tile), n = hash(i, j, seed);
          let col = (i + j) % 2 ? '#ddceb3' : '#c7b392';
          if (room === 'boiler' || room === 'electrical') col = STONE[n % 4];
          if (room === 'garden' || room === 'greenhouse') col = ['#758068', '#9a9a79', '#85896d', '#aaa486'][n % 4];
          if (!['garden', 'greenhouse'].includes(room)) {
            rect(c, x + xx, y + yy, tile, tile, '#806b5c');
          }
          rect(c, x + xx + 1, y + yy + 1, tile - 2, tile - 2, col);
          rect(c, x + xx + 3, y + yy + 3, tile - 7, 1, '#fff0d044'); rect(c, x + xx + tile - 4, y + yy + 4, 1, tile - 8, '#58443644');
          if (!['garden', 'greenhouse'].includes(room) && n % 3 === 0) {
            line(c, x + xx + 7, y + yy + 20, x + xx + 13, y + yy + 14, '#715d4b55', 1);
            line(c, x + xx + 13, y + yy + 14, x + xx + 20, y + yy + 13, '#715d4b44', 1);
          }
          if (!['garden', 'greenhouse'].includes(room) && i % 4 === 0 && j % 4 === 0) {
            poly(c, [[x + xx + 16, y + yy + 8], [x + xx + 24, y + yy + 16], [x + xx + 16, y + yy + 24], [x + xx + 8, y + yy + 16]], '#c3a16d88');
            poly(c, [[x + xx + 16, y + yy + 11], [x + xx + 21, y + yy + 16], [x + xx + 16, y + yy + 21], [x + xx + 11, y + yy + 16]], '#ead7b7aa');
          }
        }
      }
      // Inlaid perimeter: a thin brass line nested inside a darker skirting strip.
      c.strokeStyle = stone ? '#806b58' : '#39252d'; c.lineWidth = 9; c.strokeRect(x + 8, y + 8, Math.max(0, w - 16), Math.max(0, h - 16));
      c.strokeStyle = '#d8b78188'; c.lineWidth = 2; c.strokeRect(x + 15, y + 15, Math.max(0, w - 30), Math.max(0, h - 30)); c.restore();
    }

    // 방마다 다른 바닥 재질: 마루, 거친 널판, 대리석, 병원 타일, 철판, 슬레이트.
    _material(c, x, y, w, h, mat, seed) {
      const pal = { wood: ['#a9784f', '#b88458', '#9c6d48', '#c0905f'], plank: ['#8d6a4a', '#7d5d41', '#9a7852', '#6f523a'] }[mat];
      if (pal) {
        const rh = mat === 'wood' ? 16 : 20, len = mat === 'wood' ? 64 : 80;
        for (let yy = 0, j = 0; yy < h; yy += rh, j++) {
          const off = hash(j, seed, 3) % len;
          for (let xx = -off; xx < w; xx += len) {
            const n = hash(Math.floor((x + xx) / len), j, seed + 11);
            const px = x + Math.max(0, xx), pw = Math.min(x + w, x + xx + len) - px; if (pw <= 0) continue;
            rect(c, px, y + yy, pw, rh, '#3a2619'); rect(c, px + 1, y + yy + 1, pw - 2, rh - 2, pal[n % 4]);
            rect(c, px + 1, y + yy + 1, pw - 2, 2, '#ffe2b030'); rect(c, px + 1, y + yy + rh - 3, pw - 2, 2, '#2a180f33');
            for (let g = 0; g < 2; g++) { const gx = px + 6 + (n >>> (g * 3)) % Math.max(1, pw - 18); line(c, gx, y + yy + 5 + g * 5, gx + 12, y + yy + 5 + g * 5, '#5e3d2744', 1); }
            rect(c, px + 3, y + yy + rh / 2 - 1, 2, 2, '#2a180f66');
          }
        }
        return;
      }
      const tile = mat === 'marble' ? 48 : mat === 'slate' ? 40 : 32;
      for (let yy = 0; yy < h; yy += tile) for (let xx = 0; xx < w; xx += tile) {
        const i = Math.floor(xx / tile), j = Math.floor(yy / tile), n = hash(i, j, seed + 5), px = x + xx, py = y + yy, t = tile;
        if (mat === 'marble') {
          rect(c, px, py, t, t, '#9a8c78'); rect(c, px + 1, py + 1, t - 2, t - 2, (i + j) % 2 ? '#eadfcc' : '#d3c7b4');
          line(c, px + 6 + n % 14, py + 4, px + 20 + n % 18, py + t - 6, '#a6958055', 1); line(c, px + t - 8, py + 8 + n % 9, px + 12, py + 30 + n % 8, '#b3a28d44', 1);
          poly(c, [[px + 3, py + 3], [px + 22, py + 3], [px + 3, py + 22]], '#ffffff2e');
        } else if (mat === 'clinic') {
          rect(c, px, py, t, t, '#9fb0ab'); rect(c, px + 1, py + 1, t - 2, t - 2, (i + j) % 2 ? '#e3ebe7' : '#d6e1de');
          rect(c, px + 3, py + 3, t - 8, 1, '#ffffff88'); if (j % 4 === 0) rect(c, px + 1, py + t / 2 - 2, t - 2, 4, '#8fb4bd55');
        } else if (mat === 'metal') {
          rect(c, px, py, t, t, '#3f4b49'); rect(c, px + 1, py + 1, t - 2, t - 2, '#6f7b76');
          for (const d of [[8, 8], [24, 8], [8, 24], [24, 24]]) poly(c, [[px + d[0], py + d[1] - 4], [px + d[0] + 4, py + d[1]], [px + d[0], py + d[1] + 4], [px + d[0] - 4, py + d[1]]], '#98a59f');
          for (const d of [[3, 3], [t - 5, 3], [3, t - 5], [t - 5, t - 5]]) rect(c, px + d[0], py + d[1], 2, 2, '#c7b78a');
        } else {
          rect(c, px, py, t, t, '#2b3637'); rect(c, px + 1, py + 1, t - 2, t - 2, (i + j) % 2 ? '#4f5f60' : '#465557');
          rect(c, px + 2, py + 2, t - 6, 1, '#ffffff22'); if (n % 4 === 0) line(c, px + 6, py + t - 10, px + 18, py + t - 20, '#2b363788', 1);
        }
      }
    }

    // 벽 가장자리에 드리우는 은은한 그림자 (입체감).
    _ambient(c, r) {
      const x = r.x, y = r.y, w = r.w, h = r.h; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#1b0f1670'); g.addColorStop(1, '#1b0f1600'); c.fillStyle = g; c.fillRect(rx, ry, rw, rh); };
      edge(x, y, x, y + 58, x, y, w, 58); edge(x, y + h, x, y + h - 40, x, y + h - 40, w, 40);
      edge(x, y, x + 42, y, x, y, 42, h); edge(x + w, y, x + w - 42, y, x + w - 42, y, 42, h); c.restore();
    }

    // 북쪽 벽에 걸린 액자와 촛대 등. 창문, 문, 가구와 겹치지 않는 자리에만 놓여요.
    _wallArt(c, r, world) {
      const x = r.x, y = r.y, w = r.w, room = r.id;
      if (w < 200 || r.outdoor || ['yard', 'garden', 'greenhouse', 'boiler', 'electrical', 'balcony'].includes(room)) return;
      const adjacent = (world.corridors || []).concat(world.rooms.filter(o => o !== r));
      const wc = Math.max(1, Math.min(3, Math.floor(w / 230))), winX = [];
      for (let k = 0; k < wc; k++) winX.push(x + w * (k + 1) / (wc + 1));
      for (let cx = x + 70; cx < x + w - 70; cx += 86) {
        const n = hash(Math.round(cx), Math.round(y), 21), half = 18;
        if (n % 5 < 2 || winX.some(wx => Math.abs(wx - cx) < 54)) continue;
        if (adjacent.some(a => a.y <= y + 4 && a.y + a.h >= y - 4 && a.x < cx + half + 10 && a.x + a.w > cx - half - 10)) continue;
        if ((world.obstacles || []).some(o => o.y < y + 34 && o.y + o.h > y - 10 && o.x < cx + half + 12 && o.x + o.w > cx - half - 12)) continue;
        if ((world.stations || []).some(s => Math.abs(s.x - cx) < 46 && s.y < y + 60)) continue;
        if (n % 3 === 0) {
          const glow = c.createRadialGradient(cx, y + 12, 2, cx, y + 12, 62); glow.addColorStop(0, '#f6c46b3a'); glow.addColorStop(1, '#f6c46b00'); c.fillStyle = glow; c.fillRect(cx - 62, y + 2, 124, 90);
          rect(c, cx - 3, y - 6, 6, 11, '#a18c60'); rect(c, cx - 6, y + 3, 12, 3, '#c7a264'); rect(c, cx - 2, y - 13, 4, 8, '#ece0b7'); rect(c, cx - 1, y - 17, 2, 5, '#f3bb62');
        } else {
          const pc = [['#6e9188', '#456759'], ['#7f8fb0', '#566b8f'], ['#c79a76', '#8d5f47'], ['#8fa774', '#5d7a4e']][n % 4];
          frame(c, cx - 13, y - 8, 26, 18, '#7d573c', '#c7a264');
          if (n % 2) { rect(c, cx - 10, y - 5, 20, 12, pc[0]); poly(c, [[cx - 10, y + 7], [cx - 3, y - 1], [cx + 2, y + 4], [cx + 6, y - 2], [cx + 10, y + 7]], pc[1]); rect(c, cx + 3, y - 4, 4, 4, '#f0d58a'); }
          else { rect(c, cx - 10, y - 5, 20, 12, '#3b3a35'); ellipse(c, cx, y - 1, 4, 5, '#e1c3a2'); rect(c, cx - 6, y + 3, 12, 4, pc[1]); }
        }
      }
    }

    // 넓은 방의 아래쪽 모서리에 놓는 화분. 가구, 미션 물건, 입구와 겹치면 놓지 않아요.
    _corners(c, r, world) {
      const x = r.x, y = r.y, w = r.w, h = r.h;
      if (w < 300 || h < 240 || !['ballroom', 'lounge', 'master', 'guestroom', 'gallery', 'archive', 'security', 'infirmary', 'attic'].includes(r.id)) return;
      const adjacent = (world.corridors || []).concat(world.rooms.filter(o => o !== r));
      [x + 34, x + w - 34].forEach((px, k) => {
        const py = y + h - 28;
        if ((world.obstacles || []).some(o => o.x < px + 40 && o.x + o.w > px - 40 && o.y < py + 20 && o.y + o.h > py - 70)) return;
        if ((world.stations || []).some(s => Math.hypot(s.x - px, s.y - py) < 90)) return;
        if (adjacent.some(a => a.y <= y + h + 4 && a.y + a.h >= y + h - 4 && a.x < px + 30 && a.x + a.w > px - 30)) return;
        ellipse(c, px + 3, py + 4, 15, 6, '#1a0f1655'); plant(c, px, py, hash(Math.round(px), Math.round(py), 2) % 4 + k);
      });
    }

    _rug(c, x, y, w, h, shade) {
      const plain = this._rugPlain; this._rugPlain = false;
      rect(c, x + 3, y + 5, w, h, '#24151d55'); frame(c, x, y, w, h, shade, '#c99a6d');
      c.strokeStyle = '#e5c995'; c.lineWidth = 2; c.strokeRect(x + 6, y + 6, w - 12, h - 12);
      c.strokeStyle = '#e5c99577'; c.lineWidth = 1; c.strokeRect(x + 11, y + 11, w - 22, h - 22);
      for (let xx = x + 8; xx < x + w; xx += 8) { rect(c, xx, y - 3, 2, 3, '#d4b77f'); rect(c, xx, y + h, 2, 3, '#d4b77f'); }
      for (const sx of [x + 18, x + w - 18]) for (const sy of [y + 18, y + h - 18]) poly(c, [[sx, sy - 5], [sx + 5, sy], [sx, sy + 5], [sx - 5, sy]], '#ecd6a899');
      if (plain) return;
      const cx = x + w / 2, cy = y + h / 2;
      poly(c, [[cx, cy - h * .3], [cx + w * .27, cy], [cx, cy + h * .3], [cx - w * .27, cy]], '#e5c99566');
      poly(c, [[cx, cy - h * .2], [cx + w * .18, cy], [cx, cy + h * .2], [cx - w * .18, cy]], shade);
      star(c, cx, cy, '#ecd6a8', 3);
    }

    _roomDecor(c, r, i) {
      const x = r.x, y = r.y, w = r.w, h = r.h, room = r.id;
      if (w < 100 || h < 100) return;
      if (room === 'yard') { this._yardDecor(c, r); return; }
      this._ambient(c, r);
      this._rugPlain = room === 'ballroom';
      if (['ballroom', 'library', 'lounge', 'security', 'workshop', 'gallery', 'master', 'guestroom', 'archive'].includes(room)) this._rug(c, x + w * .23, y + h * .35, w * .54, h * .39, room === 'library' || room === 'archive' ? '#315158' : room === 'lounge' || room === 'master' ? '#713f45' : '#5a3941');
      if (room === 'gallery') {
        const cx = x + w / 2, cy = y + h / 2, radius = Math.min(w, h) * .16;
        c.strokeStyle = '#e1bf8266'; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, radius * 1.4, radius, 0, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = '#f0d9a066'; c.lineWidth = 1; c.beginPath(); c.ellipse(cx, cy, radius * 1.22, radius * .86, 0, 0, Math.PI * 2); c.stroke();
        for (let a = 0; a < 8; a++) { const angle = a * Math.PI / 4, px = cx + Math.cos(angle) * radius, py = cy + Math.sin(angle) * radius * .72; poly(c, [[px, py - 5], [px + 4, py], [px, py + 5], [px - 4, py]], '#f0d9a088'); }
        star(c, cx, cy, '#f0d9a0', 4);
      }
      if (room === 'greenhouse' || room === 'garden') {
        const plantXs = room === 'greenhouse' ? [x + w / 2] : [x + 150, x + 270, x + 390];
        plantXs.forEach((px, k) => { rect(c, px - 15, y + 39, 32, 39, '#5b6e4e'); rect(c, px - 12, y + 42, 26, 32, '#746849'); plant(c, px, y + 72, k); });
        if (room === 'greenhouse') for (let k = 0; k < 2; k++) { const xx = x + w * (.40 + k * .18); poly(c, [[xx, y + 28], [xx + 10, y + 28], [xx + 34, y + h * .62], [xx + 24, y + h * .62]], '#e5ddb812'); }
      }
      if (room === 'library') shelf(c, x + w / 2 - 46, y + 22, 92, 48, i);
      if (room === 'storage') { frame(c, x + w / 2 - 22, y + 22, 44, 22, '#745341', '#392c2b'); rect(c, x + w / 2 - 17, y + 28, 12, 11, '#c4a778'); rect(c, x + w / 2 + 5, y + 28, 12, 11, '#8d6350'); }
      // Stable pools of lamplight, not random per-frame texture.
      for (const xx of [x + 24, x + w - 24]) {
        const yy = y + h * .48;
        this._lights.push({ x: xx, y: yy - 10, radius: 110 });
        const glow = c.createRadialGradient(xx, yy - 10, 4, xx, yy - 10, 94); glow.addColorStop(0, '#f6c46b35'); glow.addColorStop(1, '#f6c46b00'); c.fillStyle = glow; c.fillRect(xx - 94, yy - 104, 188, 188);
        rect(c, xx - 2, yy - 2, 4, 13, '#a18c60'); rect(c, xx - 6, yy + 9, 12, 3, '#aa9466'); frame(c, xx - 8, yy - 22, 16, 21, '#e2bb71', '#7b7650'); rect(c, xx - 4, yy - 18, 8, 14, '#f1d99b'); rect(c, xx - 1, yy - 21, 2, 20, '#b69a5d');
      }
    }

    _windows(c, r, world) {
      const x = r.x, y = r.y, w = r.w, room = r.id;
      if (w < 180 || ['library', 'storage', 'garden', 'boiler', 'electrical', 'yard'].includes(room)) return;
      const count = Math.max(1, Math.min(3, Math.floor(w / 230)));
      const adjacent = (world.corridors || []).concat(world.rooms.filter(other => other !== r));
      for (let k = 0; k < count; k++) {
        const cx = x + w * (k + 1) / (count + 1), half = 22;
        // The top wall must be exposed here; otherwise this is an interior doorway.
        const opensToAnotherArea = adjacent.some(a =>
          a.y <= y + 4 && a.y + a.h >= y - 4 && a.x < cx + half + 8 && a.x + a.w > cx - half - 8
        );
        const blockedByFurniture = (world.obstacles || []).some(o =>
          o.y < y + 30 && o.y + o.h > y - 10 && o.x < cx + half + 10 && o.x + o.w > cx - half - 10
        );
        if (opensToAnotherArea || blockedByFurniture) continue;
        // Set the stained glass directly into the north wall band, not down on the floor.
        frame(c, cx - half, y - 10, half * 2, 22, '#254a55', '#d3aa72');
        rect(c, cx - 17, y - 6, 14, 14, '#719b9d'); rect(c, cx + 3, y - 6, 14, 14, '#4f7985');
        rect(c, cx - 1, y - 7, 2, 16, '#e0c28a'); rect(c, cx - 17, y, 34, 2, '#e0c28a');
        rect(c, cx - half - 3, y + 10, half * 2 + 6, 3, '#e0c28a');
        const shaft = c.createLinearGradient(cx, y + 14, cx, y + 140); shaft.addColorStop(0, '#ffe7a844'); shaft.addColorStop(1, '#ffe7a800');
        poly(c, [[cx - half + 4, y + 14], [cx + half - 4, y + 14], [cx + half + 36, y + 140], [cx - half + 14, y + 140]], shaft);
        if (['lounge', 'ballroom', 'master', 'guestroom'].includes(room)) {
          poly(c, [[cx - half - 5, y - 11], [cx - half + 2, y - 11], [cx - half + 5, y + 8], [cx - half, y + 13]], '#9d5e58');
          poly(c, [[cx + half + 5, y - 11], [cx + half - 2, y - 11], [cx + half - 5, y + 8], [cx + half, y + 13]], '#9d5e58');
        }
      }
    }

    _walls(c, r, world) {
      const x = r.x, y = r.y, w = r.w, h = r.h;
      const adjacent = (world.corridors || []).concat(world.rooms.filter(other => other !== r));
      const edges = [ { side: 'top', a: x, b: x + w, pos: y }, { side: 'bottom', a: x, b: x + w, pos: y + h }, { side: 'left', a: y, b: y + h, pos: x }, { side: 'right', a: y, b: y + h, pos: x + w } ];
      edges.forEach(edge => {
        const horizontal = edge.side === 'top' || edge.side === 'bottom';
        let gaps = [];
        adjacent.forEach(a => {
          const low = horizontal ? a.y : a.x, high = low + (horizontal ? a.h : a.w);
          if (edge.pos < low - 4 || edge.pos > high + 4) return;
          // Only an adjacent/outward traversable rectangle can open a wall.
          if (edge.side === 'top' && low >= y + 4 || edge.side === 'bottom' && high <= y + h - 4 || edge.side === 'left' && low >= x + 4 || edge.side === 'right' && high <= x + w - 4) return;
          const start = Math.max(edge.a + 12, horizontal ? a.x : a.y), end = Math.min(edge.b - 12, (horizontal ? a.x + a.w : a.y + a.h));
          if (end - start > 22) gaps.push([start, end]);
        });
        gaps.sort((a, b) => a[0] - b[0]); const merged = [];
        gaps.forEach(g => { const last = merged[merged.length - 1]; if (last && g[0] <= last[1]) last[1] = Math.max(last[1], g[1]); else merged.push(g.slice()); });
        let start = edge.a;
        const wall = (a, b) => {
          if (b <= a) return;
          if (r.outdoor) { this._fence(c, horizontal, edge.pos, a, b); return; }
          if (horizontal) {
            rect(c, a + 4, edge.pos + 5, b - a, 12, '#21151d66'); rect(c, a, edge.pos - 10, b - a, 21, '#432a35'); rect(c, a, edge.pos - 10, b - a, 4, '#a75f51'); rect(c, a, edge.pos - 6, b - a, 2, '#d0a06f'); rect(c, a, edge.pos + 5, b - a, 5, '#301d29'); rect(c, a, edge.pos + 9, b - a, 2, '#e0bc82');
            for (let xx = a + 18; xx < b - 8; xx += 38) { rect(c, xx, edge.pos - 1, 22, 1, '#d49a7455'); rect(c, xx, edge.pos, 1, 4, '#d49a7455'); }
          } else {
            rect(c, edge.pos + 5, a + 5, 12, b - a, '#21151d66'); rect(c, edge.pos - 10, a, 21, b - a, '#432a35'); rect(c, edge.pos - 10, a, 4, b - a, '#a75f51'); rect(c, edge.pos - 6, a, 2, b - a, '#d0a06f'); rect(c, edge.pos + 5, a, 5, b - a, '#301d29'); rect(c, edge.pos + 9, a, 2, b - a, '#e0bc82');
          }
        };
        merged.forEach(g => { wall(start, g[0]); if (r.outdoor) this._gate(c, horizontal, edge.pos, g[0], g[1]); else this._door(c, horizontal, edge.pos, g[0], g[1]); start = g[1]; }); wall(start, edge.b);
      });
    }


    // ---- 마당 (바깥): 잔디 · 돌길 · 울타리 ----
    _yardFloor(c, x, y, w, h) {
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      rect(c, x, y, w, h, '#5b7a4a');
      for (let yy = 0; yy < h; yy += 24) for (let xx = 0; xx < w; xx += 24) {
        const n = hash(Math.floor((x + xx) / 24), Math.floor((y + yy) / 24), 71);
        rect(c, x + xx, y + yy, 24, 24, ['#5f7f4d', '#587847', '#668556', '#5b7a4a'][n % 4]);
        if (n % 5 === 0) { rect(c, x + xx + 6, y + yy + 15, 2, 5, '#7c9b64'); rect(c, x + xx + 9, y + yy + 12, 2, 8, '#7c9b64'); rect(c, x + xx + 12, y + yy + 16, 2, 4, '#7c9b64'); }
        if (n % 23 === 0) { rect(c, x + xx + 14, y + yy + 6, 3, 3, '#e6d98f'); rect(c, x + xx + 15, y + yy + 5, 1, 5, '#f4efdc'); }
        if (n % 31 === 1) { rect(c, x + xx + 5, y + yy + 7, 3, 3, '#d99b9e'); rect(c, x + xx + 6, y + yy + 6, 1, 5, '#f1c7c4'); }
      }
      // 돌길: 두 개의 문에서 중앙 분수 광장으로 이어져요.
      const stone = (sx, sy, sw, sh) => {
        rect(c, sx, sy, sw, sh, '#7d6c55');
        for (let yy = 0; yy < sh; yy += 20) for (let xx = 0; xx < sw; xx += 24) {
          const n = hash(Math.floor((sx + xx) / 24), Math.floor((sy + yy) / 20), 72), off = (Math.floor(yy / 20) % 2) * 12;
          rect(c, sx + xx + 1 - off % 12 * 0, sy + yy + 1, Math.min(22, sw - xx - 1), Math.min(18, sh - yy - 1), ['#cdbd9f', '#bfae91', '#d6c7aa', '#c4b396'][n % 4]);
        }
      };
      stone(x, 700, 295, 100); stone(x, 1260, 295, 100); stone(2575, 700, 100, 660);
      c.fillStyle = '#7d6c55'; c.beginPath(); c.ellipse(2625, 995, 110, 96, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#cbbb9d'; c.beginPath(); c.ellipse(2625, 995, 104, 90, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#a18e72'; c.lineWidth = 2;
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.beginPath(); c.moveTo(2625 + Math.cos(a) * 42, 995 + Math.sin(a) * 36); c.lineTo(2625 + Math.cos(a) * 104, 995 + Math.sin(a) * 90); c.stroke(); }
      c.beginPath(); c.ellipse(2625, 995, 74, 63, 0, 0, Math.PI * 2); c.stroke();
      c.restore();
    }

    _yardDecor(c, r) {
      const x = r.x, y = r.y, w = r.w;
      // 북쪽 산울타리
      for (let xx = x + 16; xx < x + w - 24; xx += 30) {
        const n = hash(xx, y, 73);
        ellipse(c, xx + 15, y + 30, 17, 15, '#35542f'); ellipse(c, xx + 15, y + 26, 15, 13, ['#4d7040', '#56794a', '#487042'][n % 3]);
        rect(c, xx + 8, y + 20, 4, 3, '#76a064'); rect(c, xx + 18, y + 25, 4, 3, '#76a064');
      }
      // 꽃밭
      [[x + 60, y + 150], [x + w - 130, y + 150], [x + 40, y + 880], [x + w - 120, y + 960]].forEach((p, k) => {
        frame(c, p[0], p[1], 80, 38, '#6b4a34', '#3e2c22'); rect(c, p[0] + 3, p[1] + 3, 74, 10, '#4a3427');
        for (let j = 0; j < 5; j++) { const px = p[0] + 10 + j * 15; rect(c, px, p[1] - 6, 2, 12, '#4f7a42'); ellipse(c, px + 1, p[1] - 8, 4, 4, ['#d99b9e', '#e6c46f', '#b398c4', '#f0e4c6', '#e8ac85'][(j + k) % 5]); }
      });
      // 정원등: 밤(정전)에도 은은하게 밝혀 줘요.
      [[2400, 680], [2400, 1240], [2860, 420], [2860, 1400], [2625, 640]].forEach(p => {
        this._lights.push({ x: p[0], y: p[1] - 10, radius: 110 });
        const glow = c.createRadialGradient(p[0], p[1] - 10, 4, p[0], p[1] - 10, 90); glow.addColorStop(0, '#f6c46b35'); glow.addColorStop(1, '#f6c46b00'); c.fillStyle = glow; c.fillRect(p[0] - 90, p[1] - 100, 180, 180);
        ellipse(c, p[0] + 2, p[1] + 5, 9, 3, '#1f2f1c66'); rect(c, p[0] - 2, p[1] - 22, 4, 26, '#3b3a35'); frame(c, p[0] - 8, p[1] - 38, 16, 18, '#e2bb71', '#4b4a3a'); rect(c, p[0] - 4, p[1] - 34, 8, 11, '#f6e2a6');
      });
      // 바닥에 놓인 디딤돌과 작은 돌멩이
      for (let k = 0; k < 18; k++) { const sx = x + 30 + hash(k, 5, 74) % (w - 60), sy = y + 90 + hash(k, 6, 74) % 940; if (sx > 2550 && sx < 2700 && sy > 690) continue; ellipse(c, sx, sy, 6, 3, '#8e8a78'); ellipse(c, sx, sy - 1, 5, 2, '#b3ae98'); }
    }

    _fence(c, horizontal, pos, a, b) {
      if (b <= a) return;
      if (horizontal) {
        rect(c, a + 3, pos + 6, b - a, 6, '#22301f55'); rect(c, a, pos - 10, b - a, 4, '#a98558'); rect(c, a, pos - 1, b - a, 4, '#a98558'); rect(c, a, pos - 10, b - a, 1, '#d6b985'); rect(c, a, pos - 1, b - a, 1, '#d6b985');
        for (let xx = a; xx < b; xx += 28) { rect(c, xx, pos - 16, 6, 28, '#7a5a3a'); rect(c, xx, pos - 16, 6, 3, '#c9a56f'); rect(c, xx + 4, pos - 13, 2, 25, '#5b4129'); }
      } else {
        rect(c, pos + 6, a + 3, 6, b - a, '#22301f55'); rect(c, pos - 8, a, 5, b - a, '#a98558'); rect(c, pos + 2, a, 5, b - a, '#a98558'); rect(c, pos - 8, a, 1, b - a, '#d6b985');
        for (let yy = a; yy < b; yy += 28) { rect(c, pos - 11, yy, 22, 6, '#7a5a3a'); rect(c, pos - 11, yy, 22, 2, '#c9a56f'); rect(c, pos - 11, yy + 4, 22, 2, '#5b4129'); }
      }
    }

    _gate(c, horizontal, pos, a, b) {
      // 열려 있는 대문: 양옆 기둥과 아치. 지나다니는 길은 비워 둬요.
      const pillar = (px, py) => { rect(c, px - 9, py - 18, 18, 34, '#8f8a78'); rect(c, px - 9, py - 18, 18, 4, '#c8c2aa'); rect(c, px - 6, py - 14, 12, 28, '#a8a38e'); rect(c, px - 3, py - 26, 6, 9, '#e2bb71'); };
      if (horizontal) { pillar(a, pos); pillar(b, pos); } else { pillar(pos, a); pillar(pos, b); }
    }

    _door(c, horizontal, pos, a, b) {
      const length = b - a;
      if (horizontal) {
        rect(c, a, pos - 12, length, 24, '#94744c'); rect(c, a + 4, pos - 10, length - 8, 20, '#ba9763'); rect(c, a + 4, pos - 5, length - 8, 2, '#d6b780'); rect(c, a + 4, pos + 6, length - 8, 2, '#705b40');
        frame(c, a - 5, pos - 14, 9, 29, '#d0b17a'); frame(c, b - 4, pos - 14, 9, 29, '#d0b17a');
        // Open door leaves sit beside, never across, the traversable threshold.
        rect(c, a + 1, pos + 10, 6, Math.min(34, length * .5), '#624a35'); rect(c, a + 3, pos + 13, 2, Math.min(26, length * .4), '#b28b58'); rect(c, a + 6, pos + 25, 3, 3, '#e2c584');
      } else {
        rect(c, pos - 12, a, 24, length, '#94744c'); rect(c, pos - 10, a + 4, 20, length - 8, '#b69768'); rect(c, pos - 6, a + 4, 2, length - 8, '#d6b780'); rect(c, pos + 6, a + 4, 2, length - 8, '#705b40'); frame(c, pos - 14, a - 5, 29, 9, '#d0b17a'); frame(c, pos - 14, b - 4, 29, 9, '#d0b17a'); rect(c, pos + 10, a + 1, Math.min(34, length * .5), 6, '#624a35'); rect(c, pos + 13, a + 3, Math.min(26, length * .4), 2, '#b28b58');
      }
    }

    _obstacle(c, o, seed) {
      const x = finite(o.x, 0), y = finite(o.y, 0), w = finite(o.w, 30), h = finite(o.h, 30);
      const sg = c.createLinearGradient(0, y + h, 0, y + h + 16); sg.addColorStop(0, '#1a0f1655'); sg.addColorStop(1, '#1a0f1600'); c.fillStyle = sg; c.fillRect(x + 4, y + h, w, 16);
      this._obstacleBase(c, o, seed);
      rect(c, x + 2, y + 1, w - 4, 1, '#fff3cf55'); rect(c, x + 1, y + 2, 1, Math.max(0, h - 6), '#fff3cf2a'); rect(c, x + w - 2, y + 3, 1, Math.max(0, h - 6), '#1a0f1633');
    }
    _obstacleBase(c, o, seed) {
      const x = finite(o.x, 0), y = finite(o.y, 0), w = finite(o.w, 30), h = finite(o.h, 30), kind = String(o.kind || 'desk').toLowerCase();
      rect(c, x + 5, y + 8, w, h, '#17332c44');
      if (/piano/.test(kind)) {
        frame(c, x, y, w, h, '#354c42'); rect(c, x + 5, y + 5, w - 10, 4, '#b99a62');
        frame(c, x + w * .36, y + 12, w * .28, h * .30, '#ddd5b4', '#837f5a');
        line(c, x + w / 2, y + 14, x + w / 2, y + h * .44, '#aba383', 1);
        rect(c, x + 5, y + h * .65, w - 10, h * .24, '#e4dfc2');
        for (let k = 0; k < 20; k++) { const xx = x + 6 + (w - 12) * k / 20; line(c, xx, y + h * .66, xx, y + h * .88, '#959b83', 1); if (k % 7 !== 2 && k % 7 !== 6) rect(c, xx + 1, y + h * .65, Math.max(2, (w - 12) / 26), h * .15, '#203930'); }
        return;
      }
      if (/fountain/.test(kind)) {
        ellipse(c, x + w / 2, y + h / 2, w / 2, h / 2, '#405f52');
        ellipse(c, x + w / 2, y + h / 2 - 3, w / 2 - 3, h / 2 - 3, '#a5ad8b');
        ellipse(c, x + w / 2, y + h / 2 - 4, w / 2 - 9, h / 2 - 9, '#79a99c');
        rect(c, x + w / 2 - 6, y + 4, 12, h / 2, '#b2bea4');
        ellipse(c, x + w / 2, y + 3, w * .23, h * .15, '#d1ceb0');
        ellipse(c, x + w / 2, y + 1, w * .19, h * .10, '#a0c5b0');
        rect(c, x + w / 2 - 2, y - 15, 4, 16, '#bfdcc3');
        for (let k = 0; k < 3; k++) rect(c, x + w * (.25 + k * .2), y + h * (.5 + k % 2 * .14), 7, 2, '#d6e2c2');
        return;
      }
      if (/shelf|book|서가/.test(kind)) { shelf(c, x, y, w, h, seed); return; }
      if (/plant|tree|bush|화분|수풀/.test(kind)) { frame(c, x, y, w, h, '#5d7356', '#405b45'); for (let j = 0; j < 3; j++) plant(c, x + w * (j + 1) / 4, y + h - 4, j + seed); return; }
      if (/sofa|couch|chair|소파/.test(kind)) { frame(c, x, y, w, h, '#7b6860'); frame(c, x + 5, y + 5, w - 10, Math.max(10, h - 12), '#b48b78', '#5e6150'); rect(c, x + 3, y + h - 10, w - 6, 7, '#806a5c'); rect(c, x, y + 4, 7, h - 6, '#a77d69'); rect(c, x + w - 7, y + 4, 7, h - 6, '#a77d69'); for (let xx = x + 19; xx < x + w - 10; xx += 27) line(c, xx, y + 10, xx, y + h - 15, '#665e4b', 1); return; }
      if (/bed|cot|침대/.test(kind)) { frame(c, x, y, w, h, '#82958a', '#3e5a53'); rect(c, x + 5, y + 5, w - 10, h - 10, '#d6d6bc'); frame(c, x + 8, y + 7, w - 16, Math.min(20, h * .3), '#ece4c9', '#b3bfaa'); rect(c, x + 5, y + h * .43, w - 10, h * .45, '#9bb6a5'); rect(c, x + 6, y + h * .45, w - 12, 3, '#c3d0b8'); return; }
      if (/crate|box|箱|상자/.test(kind)) { frame(c, x, y, w, h, '#a38658'); rect(c, x + 5, y + 5, w - 10, h - 10, '#8c724e'); line(c, x + 6, y + 6, x + w - 6, y + h - 6, '#bc9b68', 5); line(c, x + 6, y + h - 6, x + w - 6, y + 6, '#bc9b68', 5); return; }
      if (/machine|boiler|engine|console|기계/.test(kind)) { frame(c, x, y, w, h, '#617b70'); rect(c, x + 5, y + 5, w - 10, h - 10, '#46655c'); for (let xx = x + 10; xx < x + w - 8; xx += 18) { frame(c, xx, y + 10, 12, 12, '#c1b98e'); line(c, xx + 6, y + 16, xx + 9, y + 12, '#65765a', 1); rect(c, xx, y + h - 12, 5, 4, '#c89963'); } return; }
      table(c, x, y, w, h, /metal|sink/.test(kind) ? 'metal' : 'wood');
      if (w > 52 && h > 27) { frame(c, x + w * .34, y + 7, 25, 15, '#e1d4b1', '#8d8f70'); line(c, x + w * .34 + 4, y + 12, x + w * .34 + 19, y + 12, '#a1a082', 1); candle(c, x + 17, y + h * .57, false); }
    }

    _vent(c, v) {
      const x = finite(v.x, 0), y = finite(v.y, 0);
      ellipse(c, x + 3, y + 4, 22, 10, '#17312c55'); frame(c, x - 21, y - 12, 42, 24, '#687d70', '#253f3b'); frame(c, x - 17, y - 8, 34, 16, '#2e4843', '#a1a48a');
      for (let yy = y - 5; yy <= y + 5; yy += 4) { rect(c, x - 14, yy, 28, 2, '#91a08a'); rect(c, x - 14, yy + 2, 28, 1, '#1c3936'); }
      for (const dx of [-18, 18]) for (const dy of [-9, 9]) rect(c, x + dx - 1, y + dy - 1, 2, 2, '#c0b98a');
    }

    _meeting(c, point) {
      if (!point) return;
      const x = point.x, y = point.y;
      // 긴급 종: 받침대 위에 놓인 황동 종이에요. 가까이 가서 E를 누르면 울려요.
      ellipse(c, x, y + 8, 46, 22, '#f6c46b1c'); ellipse(c, x, y + 8, 34, 16, '#f6c46b24');
      ellipse(c, x + 3, y + 11, 30, 11, '#18322b66');
      frame(c, x - 22, y - 2, 44, 13, '#6b4a34', '#3e2c22'); rect(c, x - 19, y, 38, 3, '#9a7249'); rect(c, x - 19, y + 6, 38, 2, '#4d3526');
      // 종 몸통
      c.fillStyle = '#5b4222'; c.beginPath(); c.moveTo(x - 25, y - 3); c.quadraticCurveTo(x - 22, y - 26, x - 14, y - 38); c.quadraticCurveTo(x, y - 52, x + 14, y - 38); c.quadraticCurveTo(x + 22, y - 26, x + 25, y - 3); c.closePath(); c.fill();
      c.fillStyle = '#d6b25e'; c.beginPath(); c.moveTo(x - 22, y - 5); c.quadraticCurveTo(x - 19, y - 26, x - 12, y - 36); c.quadraticCurveTo(x, y - 48, x + 12, y - 36); c.quadraticCurveTo(x + 19, y - 26, x + 22, y - 5); c.closePath(); c.fill();
      c.fillStyle = '#a8843f'; c.beginPath(); c.moveTo(x + 6, y - 44); c.quadraticCurveTo(x + 16, y - 36, x + 19, y - 26); c.quadraticCurveTo(x + 22, y - 14, x + 22, y - 5); c.lineTo(x + 12, y - 5); c.quadraticCurveTo(x + 12, y - 22, x + 6, y - 44); c.closePath(); c.fill();
      c.fillStyle = '#f3dc96'; c.beginPath(); c.moveTo(x - 10, y - 38); c.quadraticCurveTo(x - 15, y - 28, x - 16, y - 10); c.lineTo(x - 12, y - 10); c.quadraticCurveTo(x - 11, y - 28, x - 6, y - 39); c.closePath(); c.fill();
      // 입구 테두리와 추
      ellipse(c, x, y - 4, 26, 6, '#5b4222'); ellipse(c, x, y - 4, 24, 5, '#b8923f'); ellipse(c, x, y - 3, 17, 3, '#3a2a14');
      ellipse(c, x, y + 1, 5, 5, '#8d6a30'); ellipse(c, x - 1, y, 2, 2, '#e2c27a');
      // 꼭대기 고리와 긴급 표시
      rect(c, x - 4, y - 56, 8, 8, '#5b4222'); rect(c, x - 2, y - 55, 4, 6, '#c7a264');
      ellipse(c, x, y - 28, 6, 7, '#5b2a24'); ellipse(c, x, y - 28, 5, 6, '#c0463c'); rect(c, x - 1, y - 33, 2, 6, '#f6e2a6'); rect(c, x - 1, y - 25, 2, 2, '#f6e2a6');
    }

    _pending(snap) {
      const me = snap && snap.me; if (!me || !Array.isArray(me.tasks)) return [];
      const done = new Set((me.done || []).map(String)); const assigned = new Set(me.tasks.map(String));
      return (this._world.stations || []).filter(s => assigned.has(String(s.id)) && !done.has(String(s.id)));
    }

    _repairTargets(snap) {
      const systems = this._world.systems || {};
      if (snap.sabotage === 'lights' && systems.lights) return [systems.lights];
      if (snap.sabotage === 'reactor') return systems.reactor || [];
      return [];
    }

    _repairPanels(c, snap, now, me) {
      const systems = this._world.systems || {};
      const panels = (systems.lights ? [{ point: systems.lights, type: 'lights', index: 0 }] : []).concat((systems.reactor || []).map((point, index) => ({ point, type: 'reactor', index })));
      panels.forEach(panel => {
        const p = panel.point, active = snap.sabotage === panel.type;
        const held = active && panel.type === 'reactor' && (snap.reactorPanels || [])[panel.index] && snap.reactorPanels[panel.index].held;
        const glow = held ? '#b9d790' : active ? '#e4a26a' : '#a2b19b';
        ellipse(c, p.x + 2, p.y + 6, 24, 10, '#102c2944');
        frame(c, p.x - 20, p.y - 31, 40, 37, '#718578', '#263e35');
        rect(c, p.x - 17, p.y - 28, 34, 4, '#abb79b');
        frame(c, p.x - 14, p.y - 21, 28, 17, '#26483f', '#b9aa7c');
        rect(c, p.x - 10, p.y - 16, active ? 20 : 10, 3, glow);
        rect(c, p.x - 10, p.y - 10, held ? 20 : 7, 2, glow);
        for (let i = 0; i < 3; i++) rect(c, p.x - 11 + i * 9, p.y, 5, 3, i === 0 ? glow : '#c3b080');
        if (!active) return;
        const bob = this.reducedMotion ? 0 : Math.round(Math.sin(now / 210) * 2);
        frame(c, p.x - 9, p.y - 57 + bob, 18, 20, glow, '#533e2c');
        text(c, held ? '✓' : '!', p.x, p.y - 47 + bob, 14, '#453c2b', 'center', 900);
        if (me && me.alive !== false && Math.hypot(me.x - p.x, me.y - p.y) <= 100) {
          const label = panel.type === 'reactor' ? '[E 꾹] 동시 수리' : '[E] 조명 복구';
          frame(c, p.x - 70, p.y - 82, 140, 20, '#f5e7c5', '#c6965d');
          text(c, label, p.x, p.y - 72, 10, '#5e513a');
        }
      });
    }

    _screenContext() { const c = this.ctx; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.imageSmoothingEnabled = false; return c; }

    draw(snap, options) {
      if (this._destroyed || !this.ctx) return;
      const c = this._screenContext(), world = this._worldData(); this._cacheWorld(world);
      const now = root.performance && root.performance.now ? root.performance.now() : Date.now();
      const dt = clamp(now - (this._lastFrame || now), 0, 100); this._lastFrame = now;
      // 프레임이 계속 느리면(평균 24ms 초과) 해상도를 한 단계씩 낮춰서 부드러움을 우선해요.
      this._warm = (this._warm || 0) + 1;
      if (this._warm > 120) {
        this._ft = (this._ft || 0) + dt; this._fn = (this._fn || 0) + 1;
        if (this._fn >= 90) {
          const avg = this._ft / this._fn; this._ft = 0; this._fn = 0;
          if (avg > 24 && this.dpr > 1) { this._dprCap = this.dpr > 1.5 ? 1.5 : 1; this._warm = 0; this.resize(); }
        }
      }
      const state = snap && typeof snap === 'object' ? snap : {};
      const me = state.me || (state.players || [])[0] || null;
      const target = me && Number.isFinite(me.x) && Number.isFinite(me.y) ? me : (world.spawn || EMPTY_WORLD.spawn);
      const phase = state.phase || 'lobby';
      const changed = this._meId !== (me && me.id) || this._phase !== phase;
      if (!this._cameraReady || changed || Math.hypot(this.camera.x - target.x, this.camera.y - target.y) > 700 || this.reducedMotion) {
        this.camera.x = target.x; this.camera.y = target.y; this._cameraReady = true;
      } else { const follow = 1 - Math.exp(-dt / 30); this.camera.x += (target.x - this.camera.x) * follow; this.camera.y += (target.y - this.camera.y) * follow; }
      if (changed) this._positions.clear(); this._meId = me && me.id; this._phase = phase;
      const tx = Math.round((this.width / 2 - this.camera.x * this.zoom) * this.dpr) / this.dpr;
      const ty = Math.round((this.height / 2 - this.camera.y * this.zoom) * this.dpr) / this.dpr;
      this._screenOffset = { x: tx, y: ty };
      rect(c, 0, 0, this.width, this.height, '#142d2b');
      c.save(); c.translate(tx, ty); c.scale(this.zoom, this.zoom);
      if (this._base) {
        // 보이는 부분만 그려요. (2400x3500 전체 그림을 매 프레임 통째로 그리지 않아요.)
        const z = this.zoom, b = this._base;
        const sx = Math.max(0, Math.floor(-tx / z) - 2), sy = Math.max(0, Math.floor(-ty / z) - 2);
        const ex = Math.min(b.width, Math.ceil((this.width - tx) / z) + 2), ey = Math.min(b.height, Math.ceil((this.height - ty) / z) + 2);
        if (ex > sx && ey > sy) c.drawImage(b, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
      }
      if (!world.rooms.length) this._emptyScene(c, target);
      const pending = this._pending(state), playing = ['playing', 'discussion', 'voting'].includes(phase);
      const ghost = !!(me && me.alive === false), mafia = !!(me && me.role === 'mafia');
      const radius = !playing || ghost ? Infinity : mafia ? (state.sabotage === 'lights' ? 300 : 380) : (state.sabotage === 'lights' ? 105 : 300);
      // AI teammates remain visible across the mansion so they do not appear to vanish at distant room edges. Human opponents still obey the normal vision radius.
      const inVision = p => !!p.bot || !me || !Number.isFinite(radius) || Math.hypot(p.x - me.x, p.y - me.y) < radius + 24;
      const entities = [];
      this._repairPanels(c, state, now, me);
      (state.bodies || []).forEach(body => { if (inVision(body)) entities.push({ y: body.y, draw: () => { const lift = world.stairLift ? world.stairLift(body.x, body.y) : 0; c.save(); c.translate(0, lift); this._body(c, body); c.restore(); } }); });
      const players = Array.isArray(state.players) ? state.players.map(p => me && p.id === me.id ? me : p) : [];
      if (me && !players.some(p => p.id === me.id)) players.push(me);
      const liveIds = new Set();
      players.forEach((p, i) => {
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
        const self = !!(me && p.id === me.id), id = p.id == null ? `anonymous-${i}` : p.id; liveIds.add(id);
        if (!self && !inVision(p)) return;
        if (playing && p.alive === false && !ghost && !self) return;
        let pos = this._positions.get(id);
        if (!pos) { pos = { x: p.x, y: p.y, lastX: p.x, lastY: p.y, movedAt: -1000, facing: 0 }; this._positions.set(id, pos); }
        const delta = Math.hypot(p.x - pos.lastX, p.y - pos.lastY);
        if (delta > .2) { pos.movedAt = now; if (Math.abs(p.x - pos.lastX) > .3) pos.facing = p.x > pos.lastX ? 1 : -1; }
        pos.lastX = p.x; pos.lastY = p.y;
        // Linear interpolation across one snapshot interval: steady motion instead of 14 Hz stepping.
        if (pos.toX === undefined) { pos.toX = p.x; pos.toY = p.y; pos.fromX = p.x; pos.fromY = p.y; pos.t0 = now; pos.dur = 80; }
        if (p.x !== pos.toX || p.y !== pos.toY) {
          const gap = now - pos.t0;
          if (gap > 20 && gap < 400) pos.dur = pos.dur * .7 + Math.max(50, Math.min(140, gap)) * 1.08 * .3;
          if (this.reducedMotion || Math.hypot(p.x - pos.x, p.y - pos.y) > 160) { pos.x = p.x; pos.y = p.y; pos.fromX = p.x; pos.fromY = p.y; }
          else { pos.fromX = pos.x; pos.fromY = pos.y; }
          pos.toX = p.x; pos.toY = p.y; pos.t0 = now;
        }
        const rawK = Math.min(1, Math.max(0, (now - pos.t0) / pos.dur));
        const k = rawK * rawK * (3 - 2 * rawK);
        pos.x = pos.fromX + (pos.toX - pos.fromX) * k; pos.y = pos.fromY + (pos.toY - pos.fromY) * k;
        // 내 캐릭터는 client.js가 매 프레임 예측해서 넘겨주므로 보간 없이 그대로 그려요.
        if (self) { pos.x = p.x; pos.y = p.y; pos.fromX = p.x; pos.fromY = p.y; pos.toX = p.x; pos.toY = p.y; }
        const px = pos.x, py = pos.y;
        const lift = world.stairLift ? world.stairLift(px, py) : 0;
        entities.push({ y: py, draw: () => {
          c.save(); c.translate(0, lift);
          if (self) { ellipse(c, px, py + 2, 20, 8, '#edd39338'); c.strokeStyle = '#e4c98688'; c.lineWidth = 1; c.beginPath(); c.ellipse(px, py + 2, 19, 7, 0, 0, Math.PI * 2); c.stroke(); }
          animal(c, px, py, p.color, { self, ghost: p.alive === false, moving: now - pos.movedAt < 145, time: now + colorIndex(p.color) * 97, facing: pos.facing, reduced: this.reducedMotion, style: (root.MimiStyles && root.MimiStyles[p.id]) || (self ? root.MimiStyle : null) });
          this._name(c, p, px, py, self);
          c.restore();
        } });
      });
      this._positions.forEach((_, id) => { if (!liveIds.has(id)) this._positions.delete(id); });
      entities.sort((a, b) => a.y - b.y).forEach(e => e.draw());
      // Mission signs are drawn after sprites so tall props never hide a destination.
      pending.forEach(s => this._taskMarker(c, s, now, me));
      if (mafia && phase === 'playing' && !ghost && me && Array.isArray(me.spoilable)) {
        const ids = new Set(me.spoilable.map(String));
        (world.stations || []).forEach(s => { if (ids.has(String(s.id))) this._spoilMarker(c, s, now, me); });
      }
      if (mafia && playing) (world.vents || []).forEach(v => { c.strokeStyle = '#d79a8277'; c.lineWidth = 2; c.strokeRect(v.x - 24, v.y - 15, 48, 30); });
      c.restore();
      this._darkness(me, radius, state, now);
      const repairTargets = this._repairTargets(state);
      const targets = repairTargets.length && !ghost ? repairTargets : pending;
      if (targets.length && me && phase === 'playing' && !(options && options.map)) this._direction(targets, me);
      if (options && options.map) this._map(state, pending, true);
      else if (world.rooms.length) this._map(state, pending, false);
      if (state.sabotage === 'reactor' && phase === 'playing') this._reactorBorder(now);
      this._stairFade(me, now, world);
      this._screenContext();
    }

    // 계단 끝에 가까워지면 화면이 어두워졌다가, 반대편 층에 도착하면 다시 밝아져요. (층이 바뀌는 순간을 자연스럽게 이어 줘요.)
    _stairFade(me, now, world) {
      if (this.reducedMotion || !me || !world.stairGeom || !world.floorOf) return;
      const floor = world.floorOf(me.y);
      if (this._fadeFloor && this._fadeFloor !== floor) this._fadeAt = now;
      this._fadeFloor = floor;
      let alpha = 0;
      const G = world.stairGeom, near = 30;
      (world.stairs || []).forEach(st => {
        const lo = st.low, hi = st.high;
        if (me.x < lo.x || me.x > lo.x + lo.w) return;
        let dist = Infinity;
        if (me.y >= lo.y && me.y <= lo.y + lo.h) dist = me.y - (lo.y + G.T);
        else if (me.y >= hi.y && me.y <= hi.y + hi.h) dist = (hi.y + hi.h - G.T) - me.y;
        if (dist < near) alpha = Math.max(alpha, Math.min(1, (near - dist) / near) * .85);
      });
      if (this._fadeAt && now - this._fadeAt < 320) alpha = Math.max(alpha, (1 - (now - this._fadeAt) / 320) * .7);
      if (alpha > .01) { const c = this._screenContext(); c.globalAlpha = alpha; rect(c, 0, 0, this.width, this.height, '#0a0705'); c.globalAlpha = 1; }
    }

    _name(c, p, x, y, self) {
      const name = String(p.name || (self ? '나' : '탐정')).slice(0, 24);
      c.font = `700 11px ${FONT}`; const width = Math.min(166, c.measureText(name).width + 13);
      const yy = y - (colorIndex(p.color) % 3 === 2 ? 82 : 63);
      frame(c, x - width / 2, yy - 8, width, 17, self ? '#f0e7cb' : '#193d35dd', self ? '#ba9b61' : '#74887588');
      text(c, name, x, yy + .5, 10, self ? '#29483c' : '#eee5ce', 'center', self ? 800 : 600);
    }

    _body(c, b) {
      const x = b.x, y = b.y, skin = PALETTE[colorIndex(b.color)];
      ellipse(c, x + 3, y + 3, 21, 8, '#15312c55');
      rect(c, x - 18, y - 10, 32, 15, INK); rect(c, x - 16, y - 8, 29, 11, '#617562'); rect(c, x - 18, y - 6, 7, 8, skin); frame(c, x + 8, y - 13, 14, 16, skin);
      rect(c, x + 10, y - 16, 5, 6, skin); rect(c, x + 17, y - 15, 5, 5, skin); line(c, x + 13, y - 7, x + 17, y - 3, '#725e4c', 1); line(c, x + 13, y - 3, x + 17, y - 7, '#725e4c', 1);
      rect(c, x - 11, y - 16, 17, 5, '#7c8469'); rect(c, x - 14, y - 12, 23, 3, '#3b5547');
      // A little fallen clue, not graphic violence.
      frame(c, x - 7, y + 8, 12, 7, '#e2d3ac', '#887d55'); rect(c, x - 4, y + 10, 6, 1, '#a19673');
    }

    _taskMarker(c, s, now, me) {
      const bob = this.reducedMotion ? 0 : Math.round(Math.sin(now / 340 + finite(s.id, 0)) * 2);
      const x = s.x, y = s.y - 58 + bob, near = me && Math.hypot(s.x - me.x, s.y - me.y) < 78;
      ellipse(c, x, s.y + 10, 25, 9, '#f3cf6130');
      c.strokeStyle = '#ebc96a'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, s.y + 8, near ? 27 : 23, near ? 10 : 8, 0, 0, Math.PI * 2); c.stroke();
      frame(c, x - 9, y - 12, 18, 20, '#f2d580', '#614f32'); rect(c, x - 2, y - 8, 4, 8, '#584b32'); rect(c, x - 2, y + 3, 4, 3, '#584b32'); poly(c, [[x - 4, y + 8], [x + 4, y + 8], [x, y + 13]], '#f2d580');
      if (near) {
        const missions = root.MimiMissions || [], mission = Array.isArray(missions) ? missions.find(m => String(m.id) === String(s.id)) : null;
        const label = mission && mission.title || '미션 조사하기'; const width = Math.min(230, String(label).length * 11 + 36);
        frame(c, x - width / 2, y - 37, width, 22, '#f4eacb', '#b79859'); text(c, `[E] ${label}`, x, y - 26, 10, '#354c3d', 'center', 800);
      }
    }

    // 가라지 전용: 알곡이 이미 완료한 미션을 붉은 체크 표시로 알려 줘요.
    _spoilMarker(c, s, now, me) {
      const bob = this.reducedMotion ? 0 : Math.round(Math.sin(now / 300 + finite(s.id, 0)) * 2);
      const x = s.x, y = s.y - 58 + bob, near = me && Math.hypot(s.x - me.x, s.y - me.y) < 100;
      ellipse(c, x, s.y + 10, 25, 9, '#c7584630');
      c.strokeStyle = '#d9695a'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, s.y + 8, near ? 27 : 23, near ? 10 : 8, 0, 0, Math.PI * 2); c.stroke();
      frame(c, x - 10, y - 13, 20, 22, '#e08a7a', '#5a2a22');
      c.strokeStyle = '#fff2e6'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 5, y - 2); c.lineTo(x - 1, y + 3); c.lineTo(x + 6, y - 7); c.stroke();
      if (near) {
        const missions = root.MimiMissions || [], mission = Array.isArray(missions) ? missions.find(m => String(m.id) === String(s.id)) : null;
        const label = `[G] 망치기 · ${mission && mission.title || '완료된 미션'}`; const width = Math.min(260, String(label).length * 11 + 30);
        frame(c, x - width / 2, y - 39, width, 22, '#f2d3c8', '#b5594a'); text(c, label, x, y - 28, 10, '#5a2a22', 'center', 800);
      }
    }

    _darkness(me, radius, state) {
      if (!me || !Number.isFinite(radius) || !this._dark) return;
      const d = this._dark.getContext('2d'); if (!d) return;
      d.setTransform(this.dpr / 2, 0, 0, this.dpr / 2, 0, 0); d.clearRect(0, 0, this.width, this.height); d.globalCompositeOperation = 'source-over';
      rect(d, 0, 0, this.width, this.height, state.sabotage === 'lights' ? '#061311f5' : '#071c19e8');
      const p = this.worldToScreen(me.x, me.y - 12), range = radius * this.zoom;
      d.globalCompositeOperation = 'destination-out';
      const gradient = d.createRadialGradient(p.x, p.y, range * .18, p.x, p.y, range);
      gradient.addColorStop(0, '#000000ff'); gradient.addColorStop(.50, '#000000ed'); gradient.addColorStop(.78, '#00000099'); gradient.addColorStop(1, '#00000000'); d.fillStyle = gradient; d.fillRect(0, 0, this.width, this.height);
      // Lamps barely pierce the black; they do not reveal remote characters.
      this._lights.forEach(lamp => {
        if (Math.hypot(lamp.x - me.x, lamp.y - me.y) > radius * 1.1) return;
        const light = this.worldToScreen(lamp.x, lamp.y), r = lamp.radius * this.zoom * .6;
        const g = d.createRadialGradient(light.x, light.y, 0, light.x, light.y, r); g.addColorStop(0, '#00000030'); g.addColorStop(1, '#00000000'); d.fillStyle = g; d.fillRect(light.x - r, light.y - r, r * 2, r * 2);
      });
      d.globalCompositeOperation = 'source-over';
      const c = this._screenContext(); c.imageSmoothingEnabled = true; c.drawImage(this._dark, 0, 0, this.width, this.height); c.imageSmoothingEnabled = false;
    }

    _viaStairs(me, s) {
      const w = this._world, myFloor = w.floorOf(me.y);
      let best = null, cost = Infinity;
      (w.stairs || []).forEach(st => {
        const near = myFloor === 1 ? st.low : st.high, far = myFloor === 1 ? st.high : st.low;
        const cx = near.x + near.w / 2, cy = near.y + near.h / 2, total = Math.hypot(me.x - cx, me.y - cy) + Math.hypot(far.arrive.x - s.x, far.arrive.y - s.y);
        if (total < cost) { cost = total; best = { x: cx, y: cy }; }
      });
      return best || s;
    }

    _direction(pending, me) {
      const w = this._world;
      // 다른 층에 있는 목표는 가장 알맞은 계단을 가리켜요.
      if (w.floorOf && w.stairs && w.stairs.length) pending = pending.map(s => w.floorOf(s.y) === w.floorOf(me.y) ? s : this._viaStairs(me, s));
      let nearest = pending[0], distance = Infinity;
      pending.forEach(s => { const d = Math.hypot(s.x - me.x, s.y - me.y); if (d < distance) { distance = d; nearest = s; } });
      if (distance < 84) return;
      const c = this.ctx, p = this.worldToScreen(me.x, me.y - 22);
      const angle = Math.atan2(nearest.y - me.y, nearest.x - me.x), ax = p.x + Math.cos(angle) * 105, ay = p.y + Math.sin(angle) * 105;
      c.save(); c.translate(ax, ay); c.rotate(angle);
      poly(c, [[-11, -6], [0, -6], [0, -12], [15, 0], [0, 12], [0, 6], [-11, 6]], '#57482d');
      poly(c, [[-8, -4], [2, -4], [2, -8], [12, 0], [2, 8], [2, 4], [-8, 4]], '#f2d477'); c.restore();
      const lx = clamp(ax + Math.cos(angle) * 32, 32, Math.max(32, this.width - 32)), ly = clamp(ay + Math.sin(angle) * 28, 24, Math.max(24, this.height - 26));
      frame(c, lx - 25, ly - 8, 50, 16, '#203d31e6', '#b99b5a'); text(c, `${Math.round(distance / 10)} m`, lx, ly, 9, '#f0d58c');
    }

    _map(snap, pending, large) {
      const c = this.ctx, world = this._world; if (!world.rooms.length) return;
      const phone = this.width < 520;
      const meP = snap.me || (snap.players || [])[0];
      const floor = world.floorOf && meP && Number.isFinite(meP.y) ? world.floorOf(meP.y) : 1;
      const offY = floor === 2 ? finite(world.floorHeight, 0) : 0;
      const onFloor = o => !world.floorOf || world.floorOf(o.y) === floor;
      pending = pending.filter(onFloor);
      const ww = finite(world.width, 2400), wh = finite(world.floorSpan, finite(world.height, 1700));
      const panelW = large ? Math.max(1, Math.min(this.width - 28, 830)) : (phone ? 122 : 174);
      const panelH = large ? Math.max(1, Math.min(this.height - 32, 635)) : 142;
      const x = large ? (this.width - panelW) / 2 : this.width - panelW - 14, y = large ? (this.height - panelH) / 2 : (this.width <= 720 ? 132 : 100);
      c.save();
      if (large) rect(c, 0, 0, this.width, this.height, '#071c1bc9');
      frame(c, x + 3, y + 4, panelW, panelH, '#081e1bb0', '#081e1bb0'); frame(c, x, y, panelW, panelH, '#183b33f5', '#bba16b');
      rect(c, x + 3, y + 3, panelW - 6, 3, '#d7c08d55');
      text(c, (large ? '저택 안내도' : 'MANSION') + (world.floorOf ? (large ? ` · ${floor}층` : ` ${floor}F`) : ''), x + (large ? 18 : 10), y + 18, large ? 18 : 10, '#eddfb9', 'left', 800);
      text(c, large ? '[M] 닫기' : 'M', x + panelW - 12, y + 18, large ? 11 : 9, '#baa778', 'right');
      const top = large ? 50 : 33, bottom = large ? 42 : 18, pad = large ? 18 : 8;
      const scale = Math.min(Math.max(1, panelW - pad * 2) / ww, Math.max(1, panelH - top - bottom) / wh);
      const ox = x + (panelW - ww * scale) / 2, oy = y + top + (panelH - top - bottom - wh * scale) / 2;
      c.save(); c.beginPath(); c.rect(x + 4, y + top - 2, panelW - 8, Math.max(1, panelH - top - bottom + 4)); c.clip();
      (world.corridors || []).filter(onFloor).forEach(r => rect(c, ox + r.x * scale, oy + (r.y - offY) * scale, Math.max(2, r.w * scale), Math.max(2, r.h * scale), '#66816a'));
      world.rooms.filter(onFloor).forEach((r, i) => {
        const rx = ox + r.x * scale, ry = oy + (r.y - offY) * scale, rw = r.w * scale, rh = r.h * scale;
        frame(c, rx, ry, rw, rh, ['#55775e', '#607760', '#647c64', '#516f61'][i % 4], '#b5ad7d');
      });
      pending.forEach(s => {
        const sx = ox + s.x * scale, sy = oy + (s.y - offY) * scale, size = large ? 5 : 2;
        poly(c, [[sx, sy - size - 1], [sx + size + 1, sy], [sx, sy + size + 1], [sx - size - 1, sy]], '#53482b'); poly(c, [[sx, sy - size], [sx + size, sy], [sx, sy + size], [sx - size, sy]], '#f5d67d');
      });
      (world.stairs || []).forEach(st => {
        const e = floor === 1 ? st.low : st.high, sx = ox + (e.x + e.w / 2) * scale, sy = oy + (e.y + e.h / 2 - offY) * scale, size = large ? 6 : 3;
        poly(c, floor === 1 ? [[sx, sy - size], [sx + size, sy + size], [sx - size, sy + size]] : [[sx, sy + size], [sx + size, sy - size], [sx - size, sy - size]], '#f7e6b0');
        if (large) text(c, '계단', sx, sy + 15, 10, '#f3e7c8');
      });
      const meeting = world.meeting;
      if (large && meeting && onFloor(meeting)) { const px = ox + meeting.x * scale, py = oy + (meeting.y - offY) * scale; frame(c, px - 4, py - 4, 8, 8, '#c78870', '#eed4a2'); }
      this._repairTargets(snap).filter(onFloor).forEach(p => {
        const px = ox + p.x * scale, py = oy + (p.y - offY) * scale, size = large ? 6 : 3;
        frame(c, px - size, py - size, size * 2, size * 2, '#d67d59', '#f5d4a0');
        if (large) text(c, '수리', px, py - 15, 10, '#ffd8a1');
      });
      const me = snap.me || (snap.players || [])[0];
      if (me && Number.isFinite(me.x) && Number.isFinite(me.y)) {
        const px = ox + me.x * scale, py = oy + (me.y - offY) * scale;
        ellipse(c, px, py, large ? 7 : 4, large ? 7 : 4, '#1b4136'); ellipse(c, px, py, large ? 5 : 3, large ? 5 : 3, '#faf0ce'); ellipse(c, px, py, large ? 2 : 1, large ? 2 : 1, '#d59570');
        if (large) text(c, '나', px, py - 14, 10, '#fff0c4');
      }
      c.restore();
      if (large) { text(c, snap.sabotage ? '● 나    ◆ 미션    ■ 긴급회의    ■ 수리' : '● 나의 위치    ◆ 남은 미션    ■ 긴급회의', x + panelW / 2, y + panelH - 23, phone ? 10 : 12, '#dcc995'); }
      else text(c, '◆ 미션  ·  ● 나', x + panelW / 2, y + panelH - 11, 8, '#ccbe94');
      c.restore();
    }

    _location(me, world, ghost, mafia, snap) {
      let room;
      if (typeof world.roomAt === 'function') { try { room = world.roomAt(me.x, me.y); } catch (_) { /* Partial world modules remain drawable. */ } }
      if (typeof room === 'string') room = world.rooms.find(r => r.id === room) || { name: ROOM_NAMES[room] || room };
      if (!room) room = world.rooms.find(r => me.x >= r.x && me.x <= r.x + r.w && me.y >= r.y && me.y <= r.y + r.h);
      const label = room && (room.name || ROOM_NAMES[room.id]) || (world.floorOf && world.floorOf(me.y) === 2 ? '2층 복도' : '저택 복도');
      const c = this.ctx, w = Math.min(this.width - 28, 145), x = 14, y = 14;
      frame(c, x, y, w, 39, '#193c32e8', '#a994625c'); rect(c, x + 9, y + 10, 3, 17, BRASS); text(c, label, x + 21, y + 15, 12, '#eee1ba', 'left', 800);
      text(c, ghost ? '영혼 · 투명한 몸으로 걸어요' : snap.sabotage === 'lights' ? '정전 · 시야가 좁아요' : mafia ? '은밀한 발걸음' : '작은 단서를 찾아요', x + 21, y + 29, 8, '#b2bea0', 'left', 500);
    }

    _reactorBorder(now) {
      const c = this.ctx; c.save(); c.globalAlpha = this.reducedMotion ? .55 : .45 + Math.sin(now / 420) * .15;
      rect(c, 0, 0, this.width, 4, '#ca8063'); rect(c, 0, this.height - 4, this.width, 4, '#ca8063'); rect(c, 0, 4, 4, this.height - 8, '#ca8063'); rect(c, this.width - 4, 4, 4, this.height - 8, '#ca8063'); c.restore();
    }

    _emptyScene(c, p) {
      const r = { x: p.x - 350, y: p.y - 260, w: 700, h: 520, id: 'lounge', name: '미미 저택' };
      this._floor(c, r, 'lounge', 3); this._rug(c, p.x - 126, p.y - 60, 252, 168, '#6d6456'); this._walls(c, r, { corridors: [], rooms: [r] });
      shelf(c, r.x + 25, r.y + 30, 120, 70, 2); shelf(c, r.x + r.w - 145, r.y + 30, 120, 70, 5);
      plant(c, r.x + 35, r.y + r.h - 32, 1); plant(c, r.x + r.w - 35, r.y + r.h - 32, 4);
      text(c, '알곡과 가라지', p.x, p.y - 145, 27, '#e8d5a5', 'center', 800); text(c, '이 저택에는 비밀이 있어요.', p.x, p.y - 111, 13, '#d1bd91');
      if (!this._positions.size) animal(c, p.x, p.y + 10, 0, { avatar: true, reduced: true });
    }

    destroy() {
      if (root.removeEventListener) root.removeEventListener('resize', this._onResize);
      if (this._observer) this._observer.disconnect();
      this._positions.clear(); this._base = null; this._dark = null; this._destroyed = true;
    }

    static drawAvatar(canvas, color, scale, style) {
      if (!canvas || typeof canvas.getContext !== 'function') return;
      const c = canvas.getContext('2d'); if (!c) return;
      const box = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
      const width = Math.max(1, box && box.width || canvas.clientWidth || canvas.width || 80);
      const height = Math.max(1, box && box.height || canvas.clientHeight || canvas.height || 90);
      const dpr = clamp(finite(root.devicePixelRatio, 1), 1, 3);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      if (canvas.style) canvas.style.imageRendering = 'pixelated';
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, width, height); c.imageSmoothingEnabled = false;
      const bunny = colorIndex(color) % 3 === 2;
      const fit = Math.min(width / 54, height / (bunny ? 76 : 60)), zoom = typeof scale === 'number' && scale > 0 ? Math.min(scale, fit) : fit;
      c.save(); c.translate(width / 2, height / 2 + (bunny ? 36 : 28) * zoom); c.scale(zoom, zoom); animal(c, 0, 0, color, { avatar: true, reduced: true, style: style || null }); c.restore();
      if (canvas.setAttribute) { canvas.setAttribute('role', 'img'); if (!canvas.getAttribute || !canvas.getAttribute('aria-label')) canvas.setAttribute('aria-label', `${['곰', '고양이', '토끼'][colorIndex(color) % 3]} 탐정 캐릭터`); }
    }
  }

  MimiRenderer.palette = PALETTE.slice();
  root.MimiRenderer = MimiRenderer;
  if (typeof module === 'object' && module.exports) module.exports = MimiRenderer;
})(typeof window !== 'undefined' ? window : globalThis);
