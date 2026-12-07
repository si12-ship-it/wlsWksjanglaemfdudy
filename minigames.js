// MIMI MAFIA 미니게임 48종: 미션마다 규칙이 전부 달라요. (client.js의 openTask가 미션 key로 골라서 실행해요)
if (typeof window !== 'undefined') (function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const rI = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pk = a => a[rI(0, a.length - 1)];
  const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rI(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const say = t => { const e = $('#mgs'); if (e) e.textContent = t; };
  const stat = (t = '') => `<div class="mgs" id="mgs">${t}</div>`;
  const arena = (W, H) => `<div class="mga" id="mga" style="max-width:${W}px;aspect-ratio:${W}/${H}"></div>`;
  const dpad = () => '<div class="dpad" id="dp"><button class="opt big" data-d="3">◀</button><button class="opt big" data-d="0">▲</button><button class="opt big" data-d="2">▼</button><button class="opt big" data-d="1">▶</button></div>';
  const keys = (n = 12) => `<div class="kp" id="kp">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map(k => `<button class="opt big" data-k="${k}">${k}</button>`).join('')}</div>`;
  function canvas(W, H) {
    const a = $('#mga'); a.innerHTML = `<canvas width="${W}" height="${H}"></canvas>`;
    const c = a.firstChild, g = c.getContext('2d');
    const P = e => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    return { c, g, P };
  }
  const hold = (el, on, off) => { el.onpointerdown = e => { on(e); try { el.setPointerCapture(e.pointerId); } catch (_) {} }; el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => off(e); };
  const M = window.MINIGAMES = {};

  /* ===== 식당 ===== */
  M.fridge = c => { // 유통기한 정렬 (누를 때마다 자리가 섞임)
    const fo = sh(['🥛', '🧀', '🥚', '🍖', '🥬', '🍓', '🥕', '🍞']).slice(0, 6), ds = sh([...Array(40)].map((_, i) => i + 1)).slice(0, 6), all = fo.map((f, i) => ({ f, d: ds[i] }));
    const lab = d => { const t = new Date(2026, 10, 28 + d); return (t.getMonth() + 1) + '/' + t.getDate(); };
    let left = all.slice();
    const draw = () => { left = sh(left); $('#fr').innerHTML = left.map(o => `<button class="opt big fri" data-d="${o.d}"><span>${o.f}</span><small>${lab(o.d)}</small></button>`).join(''); };
    c.show('유통기한이 <b>가장 빠른</b> 것부터 눌러요! 누를 때마다 자리가 섞여요.', '<div class="opts" id="fr"></div>' + stat('남은 식재료 6'), () => {
      draw();
      $('#fr').onclick = e => { const b = e.target.closest('.fri'); if (!b) return; const d = +b.dataset.d;
        if (d === Math.min(...left.map(o => o.d))) { left = left.filter(o => o.d !== d); say('남은 식재료 ' + left.length); if (!left.length) return c.done(); draw(); }
        else { c.toast('더 빠른 게 있어요! 처음부터'); left = all.slice(); say('남은 식재료 6'); draw(); } };
    });
  };
  M.stove = c => { // 불 조절 균형 잡기
    let heat = 10, temp = 15, hd = 0, on = 0;
    c.show('버튼을 눌러 불을 키우고, 떼면 줄어요. 수프 온도를 <b>초록 구간</b>에 5초 유지! (끓어 넘치면 처음부터)', `<div class="tbar2"><div class="zone" style="left:52%;width:18%"></div><i id="mkr" style="position:absolute;top:0;bottom:0;width:8px;background:var(--yl);left:0"></i></div><div class="tbar2" style="height:16px"><i class="fill" id="hf" style="background:#ff7a59"></i></div>${stat('유지 0.0 / 5초')}<button class="b p" id="hb" style="width:100%;padding:20px">🔥 불 키우기 (꾹)</button>`, () => {
      hold($('#hb'), () => on = 1, () => on = 0);
      c.loop(() => {
        heat = Math.max(0, Math.min(100, heat + (on ? 2.6 : -2.2) + (Math.random() - .5) * 1.6)); temp += (heat - temp) * .045;
        $('#mkr').style.left = Math.min(96, temp) + '%'; $('#hf').style.width = heat + '%';
        if (temp >= 52 && temp <= 70) hd += .03; else hd = Math.max(0, hd - .06);
        if (temp > 94) { c.toast('🍲 넘쳤어요! 처음부터'); heat = 10; temp = 15; hd = 0; }
        say('유지 ' + hd.toFixed(1) + ' / 5초'); if (hd >= 5) c.done();
      });
    });
  };
  M.sink = c => { // 문질러서 닦기 (캔버스 지우개)
    c.show('접시를 <b>문질러서</b> 얼룩을 지워요! 끈적한 얼룩은 여러 번 문질러야 해요.', arena(300, 210) + stat('깨끗함 0%'), () => {
      const { c: cv, g, P } = canvas(300, 210), a = $('#mga');
      a.style.background = 'radial-gradient(circle at 50% 50%,#f4f1ea 0 62%,#d9d3c4 63% 66%,#1a1730 67%)';
      for (let i = 0; i < 20; i++) { const x = 150 + (Math.random() - .5) * 150, y = 105 + (Math.random() - .5) * 130; g.fillStyle = pk(['#8a6a3a', '#b0793a', '#6a8a3a', '#7a3a3a']); g.beginPath(); g.ellipse(x, y, rI(10, 22), rI(8, 16), Math.random() * 3, 0, 6.3); g.fill(); }
      const cnt = () => { const d = g.getImageData(0, 0, 300, 210).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n; };
      const N0 = cnt(); let dn = 0, lp = null;
      cv.onpointerdown = e => { dn = 1; lp = P(e); cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (!dn) return; const p = P(e); g.globalCompositeOperation = 'destination-out'; g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(lp.x, lp.y); g.lineTo(p.x, p.y); g.stroke(); lp = p; };
      cv.onpointerup = cv.onpointercancel = () => dn = 0;
      c.loop(() => { const r = cnt() / N0; say('깨끗함 ' + Math.round((1 - r) * 100) + '%'); if (r < .03) c.done(); }, 300);
    });
  };
  M.scale = c => { // 쌀 붓기 정밀 계량 (관성)
    let w = 0, r = 0, on = 0, rm = 0, rd = 0; const T = [rI(6, 16) * 20 + 5 * rI(0, 3), rI(10, 24) * 20 + 5 * rI(0, 3)];
    c.show('<b>꾹 눌러</b> 쌀을 붓고 목표 무게(±2g)에 맞춰 확인! 떼도 조금 더 떨어져요.', `<div class="mq" id="sc"></div>${stat()}<div class="row2"><button class="b p" id="po">🍚 붓기 (꾹)</button><button class="b" id="rm">➖ 덜기 (꾹)</button></div><button class="b y" id="ok" style="width:100%;margin-top:10px">✔ 확인</button>`, () => {
      const draw = () => $('#sc').innerHTML = `목표 <b>${T[rd]}g</b> (${rd + 1}/2)<br>저울 <b style="color:var(--mint);font-size:26px">${Math.round(w)}g</b>`;
      hold($('#po'), () => on = 1, () => on = 0); hold($('#rm'), () => rm = 1, () => rm = 0);
      $('#ok').onclick = () => { if (Math.abs(w - T[rd]) <= 2) { if (++rd >= 2) return c.done(); w = 0; r = 0; c.toast('정확해요! 다음 무게'); } else c.toast('아직 안 맞아요 (' + Math.round(w) + 'g)'); draw(); };
      draw(); c.loop(() => { r = on ? Math.min(14, r + .7) : r * .55; w += r * .22; if (rm) w = Math.max(0, w - .8); draw(); });
    });
  };
  M.trash = c => { // 분리수거 컨베이어
    const B = [['📄', '종이', ['📰', '📦', '📃', '📚']], ['🧴', '플라스틱', ['🧴', '🥤', '🍼', '🪣']], ['🥫', '캔·유리', ['🥫', '🍾', '🫙', '🥃']]]; let n = 0, life = 3, cur, tm = 0, tmax = 2;
    c.show('쓰레기를 맞는 통에 넣어요! 시간이 갈수록 빨라져요. (10개 성공 · 실수 3번이면 처음부터)', `<div class="mq" style="font-size:54px;height:84px" id="ti"></div><div class="tbar2" style="height:14px"><i class="fill" id="tf" style="background:var(--yl)"></i></div>${stat()}<div class="row2" id="bn">${B.map((b, i) => `<button class="b" data-b="${i}">${b[0]}<br><small>${b[1]}</small></button>`).join('')}</div>`, () => {
      const next = () => { const bi = rI(0, 2); cur = { b: bi, e: pk(B[bi][2]) }; tmax = Math.max(1, 1.9 - n * .1); tm = tmax; $('#ti').textContent = cur.e; say('성공 ' + n + '/10 · 목숨 ' + '❤'.repeat(life)); };
      const bad = m => { life--; c.toast(m); if (life <= 0) { n = 0; life = 3; c.toast('처음부터 다시!'); } next(); };
      $('#bn').onclick = e => { const b = e.target.closest('.b'); if (!b) return; if (+b.dataset.b === cur.b) { if (++n >= 10) return c.done(); next(); } else bad('다른 통이에요!'); };
      next(); c.loop(() => { tm -= .03; $('#tf').style.width = Math.max(0, tm / tmax * 100) + '%'; if (tm <= 0) bad('시간 초과!'); });
    });
  };
  M.coffee = c => { // 컵으로 커피 방울 받기
    c.show('컵을 좌우로 움직여 <b>커피 방울(🟤)</b>을 받아요! 탄 방울(⚫)은 피하세요. 5번 놓치면 처음부터.', arena(300, 230) + stat(), () => {
      const { c: cv, g, P } = canvas(300, 230); let cup = 150, tg = 150, fill = 0, miss = 0, drops = [], t = 0, sp = 0, nz = 150;
      cv.onpointermove = cv.onpointerdown = e => tg = P(e).x;
      c.loop(() => {
        t += .03; nz = 150 + Math.sin(t * 1.5) * 100 * Math.sin(t * .37 + 1); cup += (tg - cup) * .5; sp += 30;
        if (sp >= Math.max(380, 620 - fill * 3)) { sp = 0; drops.push({ x: nz, y: 24, bad: Math.random() < .25 }); }
        drops.forEach(d => d.y += 4 + fill * .03);
        drops = drops.filter(d => { if (d.y >= 205 && d.y <= 222 && Math.abs(d.x - cup) < 28) { fill += d.bad ? -12 : 8; if (fill < 0) fill = 0; return false; } if (d.y > 230) { if (!d.bad) miss++; return false; } return true; });
        if (miss >= 5) { c.toast('너무 많이 흘렸어요! 처음부터'); fill = 0; miss = 0; drops = []; }
        g.fillStyle = '#1a1730'; g.fillRect(0, 0, 300, 230); g.fillStyle = '#4a4278'; g.fillRect(nz - 18, 0, 36, 16); g.fillStyle = '#07050f'; g.fillRect(nz - 4, 16, 8, 6);
        g.font = '20px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; drops.forEach(d => g.fillText(d.bad ? '⚫' : '🟤', d.x, d.y));
        g.fillStyle = '#e8e8f4'; g.fillRect(cup - 26, 205, 52, 20); const fh = Math.min(16, fill * .16); g.fillStyle = '#8a5a3a'; g.fillRect(cup - 22, 223 - fh, 44, fh); g.strokeStyle = '#07050f'; g.lineWidth = 3; g.strokeRect(cup - 26, 205, 52, 20);
        say('채움 ' + Math.min(100, Math.round(fill)) + '% · 흘림 ' + miss + '/5'); if (fill >= 100) c.done();
      });
    });
  };
  M.vending = c => { // 다른 그림 찾기
    const PR = [['🕐', '🕑'], ['🌕', '🌖'], ['😀', '😃'], ['🍅', '🍒'], ['🔶', '🔸'], ['🥭', '🍑'], ['🥤', '🧋'], ['🐶', '🐕'], ['🔔', '🛎️']], Ns = [3, 4, 5, 6], TL = [8, 8, 9, 10]; let r = 0, tm = 8;
    c.show('다른 하나를 찾아 눌러요! (4라운드 · 시간 제한 · 틀리면 시간 감소)', `<div class="mgg" id="vg"></div><div class="tbar2" style="height:14px"><i class="fill" id="tf" style="background:var(--yl)"></i></div>${stat()}`, () => {
      const start = () => { const n = Ns[r], p = pk(PR), a = rI(0, 1), odd = rI(0, n * n - 1), h = Math.floor(296 / n) - 4; tm = TL[r]; const g = $('#vg'); g.style.gridTemplateColumns = `repeat(${n},1fr)`; g.innerHTML = [...Array(n * n)].map((_, i) => `<button class="mgc" style="height:${h}px;font-size:${Math.floor(h * .6)}px" data-o="${i === odd ? 1 : 0}">${p[i === odd ? 1 - a : a]}</button>`).join(''); say('라운드 ' + (r + 1) + '/4'); };
      $('#vg').onclick = e => { const b = e.target.closest('.mgc'); if (!b) return; if (b.dataset.o === '1') { if (++r >= 4) return c.done(); start(); } else { c.toast('아니에요!'); tm -= 2; } };
      start(); c.loop(() => { tm -= .03; $('#tf').style.width = Math.max(0, tm / TL[r] * 100) + '%'; if (tm <= 0) { c.toast('시간 초과! 다시'); start(); } });
    });
  };
  M.stains = c => { // 얼룩 길 따라 닦기 (경로 따라가기)
    c.show('분홍 점에서 시작해 얼룩 길을 <b>벗어나지 않게</b> 문질러 🏁까지! 벗어나면 처음부터.', arena(300, 210) + stat('진행 0%'), () => {
      const { c: cv, g, P } = canvas(300, 210);
      const ctl = [[24, rI(40, 170)]]; for (let i = 1; i < 6; i++) ctl.push([24 + i * 50 + rI(-8, 8), rI(26, 184)]); ctl.push([276, rI(40, 170)]);
      const cr = (a, b, d, e, t) => .5 * ((2 * b) + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (-a + 3 * b - 3 * d + e) * t * t * t);
      const Q = [ctl[0], ...ctl, ctl[ctl.length - 1]], pts = [];
      for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < 20; k++) { const t = k / 20; pts.push([cr(Q[i - 1][0], Q[i][0], Q[i + 1][0], Q[i + 2][0], t), Math.max(12, Math.min(198, cr(Q[i - 1][1], Q[i][1], Q[i + 1][1], Q[i + 2][1], t)))]); }
      pts.push(ctl[ctl.length - 1]);
      let idx = 0, dn = 0;
      const path = (a, b) => { g.beginPath(); g.moveTo(pts[a][0], pts[a][1]); for (let i = a + 1; i <= b; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); };
      const draw = p => {
        g.clearRect(0, 0, 300, 210); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 30; g.strokeStyle = '#6a4a2a'; path(0, pts.length - 1); g.lineWidth = 22; g.strokeStyle = '#8a6a3a'; path(0, pts.length - 1);
        if (idx > 0) { g.lineWidth = 30; g.strokeStyle = '#cfe0d8'; path(0, idx); g.lineWidth = 22; g.strokeStyle = '#f2f7f4'; path(0, idx); }
        g.fillStyle = '#ff8fb1'; g.beginPath(); g.arc(pts[0][0], pts[0][1], 11, 0, 6.3); g.fill(); g.font = '22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏁', pts[pts.length - 1][0], pts[pts.length - 1][1]);
        if (p) { g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, 6, 0, 6.3); g.fill(); }
        say('진행 ' + Math.round(idx / (pts.length - 1) * 100) + '%');
      };
      cv.onpointerdown = e => { const p = P(e); if (Math.hypot(p.x - pts[idx][0], p.y - pts[idx][1]) < 24) { dn = 1; cv.setPointerCapture(e.pointerId); } };
      cv.onpointermove = e => { if (!dn) return; const p = P(e); let best = 1e9; pts.forEach(q => { const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d < best) best = d; });
        for (let j = Math.min(idx + 10, pts.length - 1); j > idx; j--) if (Math.hypot(pts[j][0] - p.x, pts[j][1] - p.y) < 20) { idx = j; break; }
        if (best > 25) { idx = 0; dn = 0; c.toast('벗어났어요! 처음부터'); }
        draw(p); if (idx >= pts.length - 2) { dn = 0; c.done(); } };
      cv.onpointerup = cv.onpointercancel = () => dn = 0; draw();
    });
  };

  /* ===== 조종실 ===== */
  M.helm = c => { // 소행성 피하기
    c.show('우주선을 좌우로 움직여 <b>소행성을 피해요</b>! 14초 버티면 성공 (실드 3칸)', arena(300, 250) + stat(), () => {
      const { c: cv, g, P } = canvas(300, 250); let x = 150, tg = 150, ast = [], t = 0, hp = 3, sp = 0, inv = 0;
      cv.onpointermove = cv.onpointerdown = e => tg = P(e).x;
      c.loop(() => {
        t += .03; x += (tg - x) * .25; sp += 30; const lv = Math.min(1, t / 14);
        if (sp >= Math.max(200, 420 - lv * 220)) { sp = 0; ast.push({ x: rI(10, 290), y: -20, r: rI(10, 20), v: 3 + lv * 3.2 + Math.random() * 1.5 }); }
        ast.forEach(a => a.y += a.v); inv = Math.max(0, inv - 1);
        ast = ast.filter(a => { if (a.y > 270) return false; if (!inv && Math.hypot(a.x - x, a.y - 218) < a.r + 10) { hp--; inv = 30; if (hp <= 0) { c.toast('우주선이 부서졌어요! 처음부터'); hp = 3; t = 0; ast = []; } return false; } return true; });
        g.fillStyle = '#0b0820'; g.fillRect(0, 0, 300, 250);
        for (let i = 0; i < 24; i++) { g.fillStyle = '#ffffff66'; g.fillRect((i * 47) % 300, (i * 61 + t * 160) % 250, 2, 2); }
        ast.forEach(a => { g.fillStyle = '#8a84ac'; g.beginPath(); g.arc(a.x, a.y, a.r, 0, 6.3); g.fill(); g.fillStyle = '#5a5480'; g.beginPath(); g.arc(a.x - a.r * .3, a.y - a.r * .2, a.r * .32, 0, 6.3); g.fill(); });
        if (!(inv && inv % 6 < 3)) { g.font = '30px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🚀', x, 226); }
        say('남은 시간 ' + Math.max(0, 14 - t).toFixed(1) + '초 · 실드 ' + '🛡'.repeat(hp)); if (t >= 14) c.done();
      });
    });
  };
  M.starmap = c => { // 별자리 모양 기억
    c.show('별자리 모양을 외워요! 선이 사라지면 <b>노란 시작별부터 같은 순서로</b> 눌러요.', arena(300, 230) + stat(), () => {
      const { c: cv, g, P } = canvas(300, 230); let S, path, phase, step, tm;
      const gen = () => { S = []; while (S.length < 8) { const p = [rI(20, 280), rI(20, 210)]; if (S.every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 52)) S.push(p); } path = sh([...Array(8).keys()]).slice(0, 4); phase = 0; step = 0; tm = 5; };
      const draw = () => {
        g.fillStyle = '#0b0820'; g.fillRect(0, 0, 300, 230); g.lineWidth = 3;
        if (phase === 0) { g.strokeStyle = '#7fb8ff'; g.beginPath(); path.forEach((i, k) => k ? g.lineTo(S[i][0], S[i][1]) : g.moveTo(S[i][0], S[i][1])); g.stroke(); }
        if (phase === 1 && step > 0) { g.strokeStyle = '#7fffd488'; g.beginPath(); for (let k = 0; k < step; k++) { const i = path[k]; k ? g.lineTo(S[i][0], S[i][1]) : g.moveTo(S[i][0], S[i][1]); } g.stroke(); }
        S.forEach((s, i) => { const k = path.indexOf(i); g.fillStyle = k === 0 ? '#ffd75e' : (phase === 1 && k > 0 && k < step) ? '#7fffd4' : '#e8e8f4'; g.beginPath(); g.arc(s[0], s[1], k === 0 ? 9 : 6, 0, 6.3); g.fill(); });
      };
      cv.onpointerdown = e => { if (phase !== 1) return; const p = P(e); let hit = -1; S.forEach((s, i) => { if (Math.hypot(s[0] - p.x, s[1] - p.y) < 26) hit = i; }); if (hit < 0) return;
        if (hit === path[step]) { step++; if (step >= path.length) return c.done(); } else { c.toast('틀렸어요! 같은 문장을 다시 보여줄게요'); phase = 0; step = 0; tm = 3.5; } draw(); };
      gen(); c.loop(() => { if (phase === 0) { tm -= .06; say('외우세요… ' + Math.max(0, tm).toFixed(1)); if (tm <= 0) { phase = 1; say('시작별부터 같은 순서로!'); } } draw(); }, 60);
    });
  };
  M.radio = c => { // 모스 부호 (짧게/길게 누르기)
    const L = [5, 6]; let r = 0, pat, inp = [], t0 = 0, iv = 0;
    c.show('모스 부호를 따라 눌러요! <b>짧게(·)</b> 톡, <b>길게(−)</b>는 0.4초 이상 꾹. 틀리면 그 줄을 처음부터.', `<div class="kdisp" id="mp"></div><div class="kdisp" id="mi" style="color:var(--yl);min-height:50px"></div><div class="tbar2" style="height:14px"><i class="fill" id="hf" style="background:var(--pk)"></i></div>${stat()}<button class="b p" id="mb" style="width:100%;padding:22px">📡 누르기</button>`, () => {
      const draw = () => { $('#mp').textContent = pat.map(p => p ? '−' : '·').join(' '); $('#mi').textContent = inp.map(p => p ? '−' : '·').join(' '); say('문장 ' + (r + 1) + '/2'); };
      const gen = () => { pat = [...Array(L[r])].map(() => Math.random() < .5 ? 0 : 1); inp = []; draw(); };
      hold($('#mb'), () => { t0 = performance.now(); clearInterval(iv); iv = setInterval(() => { if (!c.alive()) return clearInterval(iv); $('#hf').style.width = Math.min(100, (performance.now() - t0) / 9) + '%'; }, 30); }, () => {
        if (!t0) return; clearInterval(iv); const d = performance.now() - t0; t0 = 0; $('#hf').style.width = '0';
        const v = d < 220 ? 0 : (d >= 400 && d <= 1100) ? 1 : -1;
        if (v < 0) { c.toast(d < 400 ? '애매해요! 짧게(0.2초 미만) 또는 길게(0.4초↑)' : '너무 길어요!'); inp = []; return draw(); }
        if (pat[inp.length] === v) { inp.push(v); if (inp.length >= pat.length) { if (++r >= 2) return c.done(); gen(); return; } } else { c.toast('틀렸어요!'); inp = []; } draw(); });
      gen();
    });
  };
  M.autopilot = c => { // 안개 낀 미로
    const N = 8, D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    c.show('안개 속 미로를 빠져나가 🏁에 도착해요! 방향 버튼으로 이동해요. (가까운 칸만 보여요)', arena(272, 272) + stat() + dpad(), () => {
      const { g } = canvas(272, 272), W = [...Array(N * N)].map(() => [1, 1, 1, 1]), vs = new Set([0]), st = [0];
      while (st.length) { const u = st[st.length - 1], x = u % N, y = u / N | 0; const nb = sh([0, 1, 2, 3]).filter(d => { const nx = x + D[d][0], ny = y + D[d][1]; return nx >= 0 && ny >= 0 && nx < N && ny < N && !vs.has(ny * N + nx); }); if (!nb.length) { st.pop(); continue; } const d = nb[0], v = (y + D[d][1]) * N + x + D[d][0]; W[u][d] = 0; W[v][(d + 2) % 4] = 0; vs.add(v); st.push(v); }
      let px = 0, py = 0; const seen = new Set([0]), S = 34;
      const draw = () => {
        g.fillStyle = '#0b0820'; g.fillRect(0, 0, 272, 272); g.lineWidth = 3; g.lineCap = 'round';
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dd = Math.abs(x - px) + Math.abs(y - py), i = y * N + x; if (dd > 2 && !seen.has(i)) continue;
          g.fillStyle = dd <= 2 ? '#4a4278' : '#2a2548'; g.fillRect(x * S + 1, y * S + 1, S - 2, S - 2); g.strokeStyle = dd <= 2 ? '#e8e8f4' : '#6a6498';
          const x0 = x * S, y0 = y * S, Ls = [[x0, y0, x0 + S, y0], [x0 + S, y0, x0 + S, y0 + S], [x0, y0 + S, x0 + S, y0 + S], [x0, y0, x0, y0 + S]];
          W[i].forEach((w, d) => { if (!w) return; g.beginPath(); g.moveTo(Ls[d][0], Ls[d][1]); g.lineTo(Ls[d][2], Ls[d][3]); g.stroke(); }); }
        g.font = '22px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏁', (N - 1) * S + S / 2, (N - 1) * S + S / 2); g.fillText('🚀', px * S + S / 2, py * S + S / 2);
      };
      $('#dp').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = +b.dataset.d, i = py * N + px; if (W[i][d]) return; px += D[d][0]; py += D[d][1]; seen.add(py * N + px); draw(); if (px === N - 1 && py === N - 1) setTimeout(() => c.alive() && c.done(), 250); };
      draw();
    });
  };

  /* ===== 온실 ===== */
  M.spigot = c => { // 파이프 돌려서 물길 잇기
    const CW = 5, RW = 4, CH = ['·', '╹', '╺', '┗', '╻', '┃', '┏', '┣', '╸', '┛', '━', '┻', '┓', '┫', '┳', '╋'];
    const rot = m => ((m << 1) | (m >> 3)) & 15;
    c.show('파이프를 눌러 <b>돌려서</b> 왼쪽 파란 칸(수도꼭지)에서 오른쪽 초록 칸(화분)까지 물길을 이어요!', '<div class="mgg" id="pg" style="max-width:300px"></div>' + stat(), () => {
      let r0, r1, Mk;
      const find = (x, y, seen) => { if (x === CW - 1 && y === r1) return [[x, y]]; for (const [dx, dy] of sh([[1, 0], [0, 1], [0, -1], [-1, 0]])) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= CW || ny >= RW || seen.has(nx + ',' + ny)) continue; seen.add(nx + ',' + ny); const r = find(nx, ny, seen); if (r) return [[x, y], ...r]; } return null; };
      const gen = () => {
        let p; do { r0 = rI(0, RW - 1); r1 = rI(0, RW - 1); p = find(0, r0, new Set(['0,' + r0])); } while (!p || p.length < 8);
        Mk = [...Array(CW * RW)].map(() => pk([5, 10, 3, 6, 12, 9, 7, 14]));
        const B = { '1,0': 2, '-1,0': 8, '0,1': 4, '0,-1': 1 };
        p.forEach(([x, y], i) => { let m = 0; if (i === 0) m |= 8; else m |= B[(p[i - 1][0] - x) + ',' + (p[i - 1][1] - y)]; if (i === p.length - 1) m |= 2; else m |= B[(p[i + 1][0] - x) + ',' + (p[i + 1][1] - y)]; Mk[y * CW + x] = m; });
        Mk = Mk.map(m => { for (let k = rI(0, 3); k > 0; k--) m = rot(m); return m; });
      };
      const flow = () => { const on = new Set(), q = [[0, r0]]; if (!(Mk[r0 * CW] & 8)) return on; on.add(r0 * CW);
        while (q.length) { const [x, y] = q.pop(), m = Mk[y * CW + x]; [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]].forEach(([dx, dy, b, o]) => { const nx = x + dx, ny = y + dy; if (!(m & b) || nx < 0 || ny < 0 || nx >= CW || ny >= RW) return; const k = ny * CW + nx; if (!on.has(k) && (Mk[k] & o)) { on.add(k); q.push([nx, ny]); } }); } return on; };
      const draw = () => { const on = flow(); $('#pg').style.gridTemplateColumns = `repeat(${CW},1fr)`;
        $('#pg').innerHTML = Mk.map((m, i) => { const x = i % CW, y = i / CW | 0, st = (x === 0 && y === r0) ? 'box-shadow:inset 0 0 0 4px #7fb8ff;' : (x === CW - 1 && y === r1) ? 'box-shadow:inset 0 0 0 4px #7fd9b3;' : ''; return `<button class="mgc pipe" data-i="${i}" style="height:54px;font-size:40px;line-height:1;color:${on.has(i) ? '#7fd9ff' : '#cfc8f5'};${st}">${CH[m]}</button>`; }).join('');
        say(on.has(r1 * CW + CW - 1) && (Mk[r1 * CW + CW - 1] & 2) ? '물이 닿았어요!' : '물길을 이어보세요'); };
      $('#pg').onclick = e => { const b = e.target.closest('.pipe'); if (!b) return; const i = +b.dataset.i; Mk[i] = rot(Mk[i]); draw(); const on = flow(); if (on.has(r1 * CW + CW - 1) && (Mk[r1 * CW + CW - 1] & 2)) setTimeout(() => c.alive() && c.done(), 400); };
      gen(); draw();
    });
  };
  M.weedbed = c => { // 잡초 뽑기 (위로 쭉 당기기, 꽃은 뽑으면 안 됨)
    c.show('<b>잡초(🌿)</b>를 잡고 위로 <b>빠르게 쭉</b> 뽑아요! 꽃(🌷)을 뽑으면 처음부터!', arena(300, 220) + stat(), () => {
      const a = $('#mga'); a.style.background = 'linear-gradient(#2a2548 0 50%,#5a3d28 50%)'; let left = 0;
      const build = () => { a.innerHTML = ''; left = 6; const kinds = sh(['w', 'w', 'w', 'w', 'w', 'w', 'f', 'f', 'f']), xs = [18, 50, 82], ys = [62, 77, 92];
        kinds.forEach((k, i) => { const e = document.createElement('div'); e.className = 'wd'; e.textContent = k === 'w' ? '🌿' : '🌷'; e.style.left = (xs[i % 3] + rI(-5, 5)) + '%'; e.style.top = ys[i / 3 | 0] + '%';
          let sy = 0, dy = 0, t0 = 0, dr = 0;
          e.onpointerdown = ev => { dr = 1; sy = ev.clientY; t0 = performance.now(); e.setPointerCapture(ev.pointerId); };
          e.onpointermove = ev => { if (!dr) return; dy = Math.max(0, sy - ev.clientY); e.style.transform = `translate(-50%,calc(-100% - ${Math.min(dy, 80)}px))`; };
          e.onpointerup = e.onpointercancel = () => { if (!dr) return; dr = 0; const dt = performance.now() - t0;
            if (dy >= 60 && dt < 900) { if (k === 'f') { c.toast('꽃을 뽑았어요! 처음부터'); build(); return; } e.remove(); left--; say('남은 잡초 ' + left); if (!left) c.done(); }
            else { e.style.transform = 'translate(-50%,-100%)'; if (dy > 10) c.toast(dy >= 60 ? '너무 느려요! 빠르게 쭉!' : '더 위로!'); } dy = 0; };
          a.appendChild(e); }); say('남은 잡초 6'); };
      build();
    });
  };
  M.thermostat = c => { // 슬라이딩 퍼즐
    c.show('숫자를 <b>1~8 순서</b>로 밀어 맞춰요! 빈칸 옆의 칸을 누르면 움직여요.', '<div class="mgg" id="sp" style="grid-template-columns:repeat(3,1fr);max-width:240px"></div>' + stat(), () => {
      const b = [1, 2, 3, 4, 5, 6, 7, 8, 0]; let e = 8, mv = 0, last = -1; const nbs = i => [i % 3 ? i - 1 : -1, i % 3 < 2 ? i + 1 : -1, i > 2 ? i - 3 : -1, i < 6 ? i + 3 : -1].filter(v => v >= 0);
      for (let k = 0; k < 90; k++) { const n = pk(nbs(e).filter(v => v !== last)); b[e] = b[n]; b[n] = 0; last = e; e = n; } mv = 0;
      const draw = () => { $('#sp').innerHTML = b.map((v, i) => `<button class="mgc" data-i="${i}" style="height:74px;font-size:32px;${v ? '' : 'visibility:hidden'}">${v}</button>`).join(''); say('🌡 움직임 ' + mv); };
      $('#sp').onclick = ev => { const t = ev.target.closest('.mgc'); if (!t) return; const i = +t.dataset.i; if (!nbs(e).includes(i)) return; b[e] = b[i]; b[i] = 0; e = i; mv++; draw(); if (b.slice(0, 8).every((v, k) => v === k + 1)) setTimeout(() => c.alive() && c.done(), 250); };
      draw();
    });
  };
  M.fruittree = c => { // 익은 열매만 따기
    c.show('<b>빨갛게 익은 열매(🍎)</b>만 따요! 덜 익은 열매(🍏)를 따면 감점. 25초 안에 8개!', arena(300, 210) + stat(), () => {
      const a = $('#mga'); a.style.background = 'linear-gradient(#2c4a3a,#1d3328)'; a.innerHTML = '';
      const spots = [[18, 25], [50, 18], [82, 25], [30, 52], [70, 52], [16, 80], [50, 80], [84, 80]]; let score = 0, tm = 25;
      const F = spots.map(p => { const e = document.createElement('button'); e.className = 'tgt'; e.style.cssText = `left:${p[0]}%;top:${p[1]}%;font-size:34px;transform:translate(-50%,-50%)`; a.appendChild(e); return { e, s: 0, t: rI(5, 30) }; });
      const set = (f, s) => { f.s = s; f.e.textContent = ['', '🍏', '🍎', '🍂'][s]; f.t = s === 0 ? rI(8, 30) : s === 1 ? rI(20, 50) : s === 2 ? Math.max(12, 30 - score * 2) : 20; };
      F.forEach(f => { f.e.onpointerdown = () => { if (f.s === 2) { score++; set(f, 0); } else if (f.s === 1) { score = Math.max(0, score - 1); c.toast('덜 익었어요! -1'); set(f, 0); } }; set(f, 0); });
      c.loop(() => { tm -= .1; F.forEach(f => { if (--f.t <= 0) set(f, (f.s + 1) % 4); }); if (score >= 8) return c.done(); if (tm <= 0) { c.toast('시간 초과! 다시'); score = 0; tm = 25; F.forEach(f => set(f, 0)); } say('수확 ' + score + '/8 · 남은 시간 ' + Math.ceil(tm) + '초'); }, 100);
    });
  };

  /* ===== 창고 ===== */
  M.pallet = c => { // 상자 쌓기
    c.show('움직이는 상자를 <b>탭해서 떨어뜨려</b> 7층을 쌓아요! 어긋난 부분은 잘려나가요. (완전히 빗나가면 처음부터)', arena(300, 270) + stat() + '<button class="b p" id="dr" style="width:100%">⬇ 내리기</button>', () => {
      const { c: cv, g } = canvas(300, 270), H = 26; let L, mx, mw, dir, sp;
      const reset = () => { L = [{ x: 90, w: 120 }]; mw = 120; sp = 3; dir = 1; mx = 0; };
      const drop = () => { const top = L[L.length - 1], l = Math.max(mx, top.x), r = Math.min(mx + mw, top.x + top.w);
        if (r - l <= 2) { c.toast('빗나갔어요! 처음부터'); return reset(); }
        if (Math.abs(mx - top.x) <= 5) { L.push({ x: top.x, w: top.w }); mw = top.w; } else { L.push({ x: l, w: r - l }); mw = r - l; }
        sp = 3 + L.length * .45; if (L.length >= 8) c.done(); };
      reset(); $('#dr').onpointerdown = cv.onpointerdown = drop;
      c.loop(() => { mx += dir * sp; if (mx < 0) { mx = 0; dir = 1; } if (mx + mw > 300) { mx = 300 - mw; dir = -1; }
        g.fillStyle = '#0b0820'; g.fillRect(0, 0, 300, 270); g.fillStyle = '#4a4278'; g.fillRect(0, 262, 300, 8); g.strokeStyle = '#07050f'; g.lineWidth = 3;
        L.forEach((b, i) => { g.fillStyle = i % 2 ? '#c9a06a' : '#d8b27a'; g.fillRect(b.x, 262 - (i + 1) * H, b.w, H - 2); g.strokeRect(b.x, 262 - (i + 1) * H, b.w, H - 2); });
        g.fillStyle = '#ffd75e'; g.fillRect(mx, 262 - (L.length + 1) * H, mw, H - 2); g.strokeRect(mx, 262 - (L.length + 1) * H, mw, H - 2); say('쌓은 층 ' + (L.length - 1) + '/7'); }, 30);
    });
  };
  M.scanner = c => { // 라벨 짝 맞추기
    const IC = ['📦', '🧾', '🏷️', '📮', '📬', '🧰', '🔖', '📎'];
    c.show('같은 라벨 <b>짝</b>을 찾아요! 틀린 횟수가 8번이 되면 다시 섞여요.', '<div class="mgg" id="cd" style="grid-template-columns:repeat(4,1fr);max-width:280px"></div>' + stat(), () => {
      let deck, open, dn, wrong, found, lock;
      const draw = () => { $('#cd').innerHTML = deck.map((v, i) => { const up = open.includes(i) || dn.has(i); return `<button class="mgc" data-i="${i}" style="height:62px;font-size:28px;${dn.has(i) ? 'opacity:.35' : ''}">${up ? v : '❔'}</button>`; }).join(''); say('찾은 짝 ' + found + '/8 · 틀림 ' + wrong + '/8'); };
      const init = () => { deck = sh([...IC, ...IC]); open = []; dn = new Set(); wrong = 0; found = 0; lock = 0; draw(); };
      $('#cd').onclick = e => { const b = e.target.closest('.mgc'); if (!b || lock) return; const i = +b.dataset.i; if (dn.has(i) || open.includes(i)) return; open.push(i); draw();
        if (open.length === 2) { const [x, y] = open; if (deck[x] === deck[y]) { dn.add(x); dn.add(y); found++; open = []; if (found >= 8) return setTimeout(() => c.alive() && c.done(), 300); draw(); }
          else { wrong++; lock = 1; setTimeout(() => { if (!c.alive()) return; open = []; lock = 0; if (wrong >= 8) { c.toast('너무 많이 틀렸어요! 다시 섞어요'); init(); } else draw(); }, 800); } } };
      init();
    });
  };
  M.shelf = c => { // 상자 개수 세기 (깜빡이며 지나가는 물건)
    let r = 0; const SP = [480, 380], N = [14, 18];
    c.show('선반 앞을 스쳐 지나가는 물건 중 <b>📦 상자</b>가 몇 개인지 세어요! (2라운드)', `<div class="mq" id="sh" style="font-size:60px;height:100px;line-height:80px"></div>${stat()}<div class="opts" id="so"></div>`, () => {
      let bx = 0, tok = 0;
      const round = () => { const n = N[r], tk = ++tok; bx = rI(5, 9); const seq = sh([...Array(n)].map((_, i) => i < bx ? '📦' : pk(['🛢️', '🧰', '📫', '🪣', '🧱', '📺']))); $('#so').innerHTML = ''; $('#sh').textContent = ''; say('잘 세어보세요… (' + (r + 1) + '/2)'); let i = 0;
        const nx = () => { if (!c.alive() || tk !== tok) return; if (i >= n) { $('#sh').textContent = '❓'; const o = new Set([bx]); while (o.size < 4) o.add(bx + pk([-2, -1, 1, 2, 3])); $('#so').innerHTML = sh([...o].filter(v => v > 0)).map(v => `<button class="opt big" data-v="${v}">${v}</button>`).join(''); say('📦은 모두 몇 개였나요?'); return; }
          $('#sh').textContent = seq[i++]; setTimeout(() => { if (!c.alive() || tk !== tok) return; $('#sh').textContent = ''; setTimeout(nx, 90); }, SP[r] - 90); };
        setTimeout(nx, 700); };
      $('#so').onclick = e => { const b = e.target.closest('.opt'); if (!b) return; if (+b.dataset.v === bx) { if (++r >= 2) return c.done(); round(); } else { c.toast('틀렸어요! 다시 보여줄게요'); round(); } };
      round();
    });
  };
  M.forklift = c => { // 서랍장 손잡이 꾹 눌러 당기기
    c.show('버튼을 <b>꾹 누르고 있으면</b> 서랍이 열려요! 손을 떼면 빠르게 닫혀요. 끝까지 열 때까지 놓지 마요!', `<div class="tbar2" style="height:34px"><i class="fill" id="df"></i></div>${stat()}<button class="b p" id="kb" style="width:100%;padding:26px;touch-action:none;user-select:none">🗄️ 꾹 당기기!</button>`, () => {
      let p = 0, on = 0;
      hold($('#kb'), () => { on = 1; p = Math.min(100, p + 2); }, () => on = 0);
      c.loop(() => { p = Math.max(0, Math.min(100, p + (on ? .7 : -.7))); $('#df').style.width = p + '%'; say('서랍 열림 ' + Math.round(p) + '%'); if (p >= 100) c.done(); });
    });
  };
  /* ===== 전기실 ===== */
  M.fusebox = c => { // 전선 색깔 잇기 (왼쪽 색 → 오른쪽 같은 색)
    const CL = ['#ff5a6e', '#7fb8ff', '#ffd75e', '#7fd9b3', '#c58bff'];
    c.show('왼쪽 전선을 누르고, <b>오른쪽에서 같은 색 전선</b>을 눌러 이어요! 5개를 모두 이으면 전등이 켜져요.', '<div style="display:flex;gap:36px;justify-content:center;margin:10px 0"><div class="opts" id="fl" style="flex-direction:column;margin:0"></div><div class="opts" id="fr2" style="flex-direction:column;margin:0"></div></div>' + stat(), () => {
      const L = sh(CL), R = sh(CL), done = new Set(); let sel = -1;
      const draw = () => {
        const btn = (col, side, i) => { const ok = done.has(col); return `<button class="opt big" data-s="${side}" data-i="${i}" ${ok ? 'disabled' : ''} style="background:${col};min-width:72px;height:46px;${side === 0 && sel === i ? 'outline:3px solid #fff;outline-offset:2px;' : ''}${ok ? 'opacity:.35' : ''}">${ok ? '✔' : ''}</button>`; };
        $('#fl').innerHTML = L.map((col, i) => btn(col, 0, i)).join(''); $('#fr2').innerHTML = R.map((col, i) => btn(col, 1, i)).join('');
        say('이은 전선 ' + done.size + ' / 5');
      };
      const click = e => { const b = e.target.closest('.opt'); if (!b || b.disabled) return; const side = +b.dataset.s, i = +b.dataset.i;
        if (side === 0) { sel = i; draw(); return; }
        if (sel < 0) return c.toast('먼저 왼쪽 전선을 눌러요');
        if (L[sel] === R[i]) { done.add(R[i]); sel = -1; draw(); if (done.size >= 5) setTimeout(() => c.alive() && c.done(), 300); }
        else { c.toast('색이 달라요!'); sel = -1; draw(); } };
      $('#fl').onclick = click; $('#fr2').onclick = click;
      draw();
    });
  };
  M.power = c => { // 합이 일정한 3개의 슬라이더
    c.show('세 라인의 전력 <b>합은 일정</b>해요! 하나를 올리면 나머지가 내려가요. 모두 <b>초록 구간</b>에 맞춰요.', '<div id="pw"></div>' + stat(), () => {
      let T, S, v; do { T = [rI(15, 70), rI(15, 70), rI(15, 70)]; S = T[0] + T[1] + T[2]; } while (T.some(t => Math.abs(t - S / 3) < 14)); v = [S / 3, S / 3, S / 3];
      $('#pw').innerHTML = T.map((t, i) => `<div class="slr"><span>⚡ ${i + 1}번</span><input type="range" min="0" max="100" value="${v[i]}" data-i="${i}" style="--t:${t}"></div>`).join('');
      const ins = $$('#pw input'); let to = 0; const ok = () => v.every((x, i) => Math.abs(x - T[i]) <= 6);
      ins.forEach(r => r.oninput = () => { const i = +r.dataset.i, nv = +r.value, d = nv - v[i]; v[i] = nv; const o = [0, 1, 2].filter(k => k !== i); v[o[0]] -= d / 2; v[o[1]] -= d / 2;
        for (let k = 0; k < 3; k++) { o.forEach(j => v[j] = Math.max(0, Math.min(100, v[j]))); const rem = S - v[0] - v[1] - v[2]; if (Math.abs(rem) < .01) break; const fj = o.filter(j => rem > 0 ? v[j] < 100 : v[j] > 0); if (!fj.length) break; fj.forEach(j => v[j] += rem / fj.length); }
        ins.forEach((q, k) => { q.value = v[k]; q.classList.toggle('ok', Math.abs(v[k] - T[k]) <= 6); }); clearTimeout(to); if (ok()) to = setTimeout(() => c.alive() && ok() && c.done(), 800); });
    });
  };
  M.genctl = c => { // 스트룹: 글자 뜻이 아닌 칠해진 색 고르기
    const CL = [['빨강', '#ff5a6e'], ['파랑', '#7fb8ff'], ['노랑', '#ffd75e'], ['초록', '#7fd9b3']]; let n = 0, tm = 2, cur = 0;
    c.show('글자의 <b>뜻이 아니라 칠해진 색</b>을 눌러요! 8번 연속 성공 (시간 제한)', `<div class="mq" id="gw" style="font-size:44px;height:80px;font-weight:700"></div><div class="tbar2" style="height:14px"><i class="fill" id="tf" style="background:var(--yl)"></i></div>${stat()}<div class="opts" id="go">${CL.map((q, i) => `<button class="opt" data-i="${i}" style="background:${q[1]};min-width:64px;height:54px"></button>`).join('')}</div>`, () => {
      const nx = () => { const w = rI(0, 3); let k = rI(0, 3); while (k === w) k = rI(0, 3); cur = k; const e = $('#gw'); e.textContent = CL[w][0]; e.style.color = CL[k][1]; tm = Math.max(1.1, 2.1 - n * .1); say('연속 ' + n + '/8'); };
      $('#go').onclick = e => { const b = e.target.closest('.opt'); if (!b) return; if (+b.dataset.i === cur) { if (++n >= 8) return c.done(); nx(); } else { c.toast('틀렸어요! 처음부터'); n = 0; nx(); } };
      nx(); c.loop(() => { tm -= .03; $('#tf').style.width = Math.max(0, tm / 2.1 * 100) + '%'; if (tm <= 0) { c.toast('시간 초과! 처음부터'); n = 0; nx(); } });
    });
  };
  M.battery = c => { // 배터리 5개 충전 유지 (접시 돌리기)
    c.show('5개 배터리의 충전량이 계속 줄어요! 눌러서 충전하고 <b>어느 것도 0%가 되지 않게</b> 10초 버텨요.', `<div class="batg" id="bg"></div>${stat()}`, () => {
      const R = [0, 0, 0, 0, 0].map(() => rI(14, 21) / 20), V = [70, 70, 70, 70, 70]; let t = 0;
      $('#bg').innerHTML = V.map((_, i) => `<button class="bat" data-i="${i}"><i></i><b></b></button>`).join('');
      $('#bg').onpointerdown = e => { const b = e.target.closest('.bat'); if (b) { const i = +b.dataset.i; V[i] = Math.min(100, V[i] + 18); } };
      c.loop(() => { t += .05; V.forEach((v, i) => V[i] = v - R[i] * .5);
        $$('#bg .bat').forEach((b, i) => { const v = Math.max(0, V[i]); b.firstChild.style.height = v + '%'; b.firstChild.style.background = v < 25 ? '#ff5a6e' : v < 55 ? '#ffd75e' : '#7fd9b3'; b.lastChild.textContent = Math.round(v) + '%'; });
        if (V.some(v => v <= 0)) { c.toast('배터리가 방전됐어요! 처음부터'); V.fill(70); t = 0; } say('버티는 중 ' + t.toFixed(1) + ' / 10초'); if (t >= 10) c.done(); }, 50);
    });
  };

  /* ===== 의무실 ===== */
  M.thermo = c => { // 반응속도 테스트
    const TH = [450, 400, 360, 330]; let r = 0, state = 0, t0 = 0, to = 0;
    c.show('체온계가 <b>초록색으로 바뀌는 순간</b> 눌러요! 너무 일찍 누르면 실패. (4회 · 갈수록 빨라야 해요)', `<button class="b" id="rb" style="width:100%;height:130px;font-size:20px"></button>${stat()}`, () => {
      const b = $('#rb');
      const wait = () => { state = 1; b.style.background = '#6b2340'; b.textContent = '…기다려요 (' + (r + 1) + '/4)'; clearTimeout(to); to = setTimeout(() => { if (!c.alive()) return; state = 2; t0 = performance.now(); b.style.background = '#2f8f62'; b.textContent = '지금!'; }, rI(1200, 3600)); };
      b.onpointerdown = () => { if (state === 1) { c.toast('너무 빨라요!'); wait(); } else if (state === 2) { const d = performance.now() - t0; state = 0;
        if (d <= TH[r]) { if (++r >= 4) return c.done(); c.toast(Math.round(d) + 'ms 통과!'); wait(); } else { c.toast(Math.round(d) + 'ms… 기준 ' + TH[r] + 'ms! 처음부터'); r = 0; wait(); } } };
      say('기준 시간: ' + TH.join(' → ') + 'ms'); wait();
    });
  };
  M.medcab = c => { // 하노이 탑 (약병 3개)
    c.show('약병을 <b>왼쪽 칸에서 오른쪽 칸</b>으로 옮겨요! 한 번에 한 개씩, <b>큰 병을 작은 병 위에 올릴 수 없어요.</b> 칸을 누르고 → 옮길 칸을 눌러요.', '<div class="pegs" id="pe"></div>' + stat(), () => {
      const P = [[3, 2, 1], [], []]; let sel = -1, mv = 0;
      const draw = () => { $('#pe').innerHTML = P.map((p, i) => `<button class="peg ${i === sel ? 'sel' : ''}" data-i="${i}">${p.map(s => `<i style="width:${24 + s * 26}px;background:${['', '#ff8fb1', '#7fb8ff', '#ffd75e'][s]}"></i>`).join('')}</button>`).join(''); say('💊 움직임 ' + mv + ' (최소 7번)'); };
      $('#pe').onclick = e => { const b = e.target.closest('.peg'); if (!b) return; const i = +b.dataset.i;
        if (sel < 0) { if (P[i].length) sel = i; } else { if (sel !== i) { const s = P[sel][P[sel].length - 1], d = P[i][P[i].length - 1]; if (!d || s < d) { P[i].push(P[sel].pop()); mv++; } else c.toast('큰 병은 작은 병 위에 못 올려요'); } sel = -1; }
        draw(); if (P[2].length === 3) setTimeout(() => c.alive() && c.done(), 300); };
      draw();
    });
  };
  M.reception = c => { // 접수 카드 짝 맞추기 (기억력)
    const IC = ['🩺', '💉', '💊', '🩹', '🌡️', '🧴', '🦷', '🧬'];
    c.show('접수 카드를 뒤집어 <b>같은 그림 짝</b> 8쌍을 모두 찾아요! 틀리면 금방 다시 뒤집혀요.', '<div class="mgg" id="rc" style="grid-template-columns:repeat(4,1fr);max-width:280px"></div>' + stat(), () => {
      const D = sh([...IC, ...IC]), open = [], match = new Set(); let lock = 0, tries = 0;
      const draw = () => { $('#rc').innerHTML = D.map((e, i) => { const up = match.has(i) || open.includes(i); return `<button class="mgc" data-i="${i}" style="height:56px;font-size:26px;${match.has(i) ? 'background:#2f8f62;' : up ? 'background:#ffd75e;' : ''}">${up ? e : '❔'}</button>`; }).join(''); say('시도 ' + tries + '회 · 찾은 짝 ' + match.size / 2 + ' / 8'); };
      $('#rc').onclick = e => { const b = e.target.closest('.mgc'); if (!b || lock) return; const i = +b.dataset.i; if (match.has(i) || open.includes(i)) return;
        open.push(i); draw();
        if (open.length === 2) { tries++; lock = 1; const [x, y] = open;
          setTimeout(() => { if (!c.alive()) return; if (D[x] === D[y]) { match.add(x); match.add(y); } open.length = 0; lock = 0; draw(); if (match.size >= 16) setTimeout(() => c.alive() && c.done(), 250); }, D[x] === D[y] ? 200 : 450); } };
      draw();
    });
  };
  M.xray = c => { // 겹쳐 맞추기 (이동·회전·크기)
    c.show('흐릿한 <b>윤곽</b>에 내 사진을 딱 겹쳐요! 가로·세로·회전·크기를 모두 맞추면 촬영 완료.', '<svg id="xs" class="wsv" viewBox="0 0 300 220"></svg><div id="xl"></div>' + stat(), () => {
      const em = pk(['🦶', '🖐️', '🫀', '🫁']), T = { x: rI(-70, 70), y: rI(-40, 40), r: rI(-150, 150), s: rI(70, 140) / 100 }, V = { x: 0, y: 0, r: 0, s: 1 };
      const tf = o => `translate(${150 + o.x},${110 + o.y}) rotate(${o.r}) scale(${o.s})`;
      $('#xs').innerHTML = `<rect width="300" height="220" fill="#0d1a24"/><text transform="${tf(T)}" font-size="90" text-anchor="middle" dominant-baseline="central" style="filter:grayscale(1) brightness(2.2);opacity:.5">${em}</text><text id="xm" transform="${tf(V)}" font-size="90" text-anchor="middle" dominant-baseline="central">${em}</text>`;
      const defs = [['x', '가로', -100, 100, 1], ['y', '세로', -60, 60, 1], ['r', '회전', -180, 180, 1], ['s', '크기', 50, 160, 100]];
      $('#xl').innerHTML = defs.map(([k, n, a, b, d]) => `<div class="slr"><span>${n}</span><input type="range" min="${a}" max="${b}" value="${V[k] * d}" data-k="${k}" data-d="${d}" style="--t:-50"></div>`).join('');
      let to = 0; const ok = () => Math.abs(V.x - T.x) <= 6 && Math.abs(V.y - T.y) <= 6 && Math.abs(((V.r - T.r) % 360 + 540) % 360 - 180) <= 8 && Math.abs(V.s - T.s) <= .1;
      $$('#xl input').forEach(r => r.oninput = () => { V[r.dataset.k] = +r.value / +r.dataset.d; $('#xm').setAttribute('transform', tf(V)); const g = ok(); say(g ? '✔ 정렬됐어요!' : '더 맞춰요'); clearTimeout(to); if (g) to = setTimeout(() => c.alive() && ok() && c.done(), 600); });
      say('윤곽에 겹쳐요');
    });
  };

  /* ===== 실험실 ===== */
  M.microscope = c => { // 초점을 맞춰 숫자 읽기 (표본이 흔들림)
    c.show('초점 슬라이더를 움직여 <b>선명해질 때</b> 숫자를 읽고 고르세요! 표본이 조금씩 움직여요.', `<div class="mgm"><b id="mn"></b></div><div class="slr"><span>초점</span><input type="range" id="mf" min="0" max="100" value="5" style="--t:-50"></div><div class="opts" id="mo"></div>${stat()}`, () => {
      let ans, swp, t = 0;
      const gen = () => { ans = rI(100, 999); swp = rI(25, 75); const o = new Set([ans]); while (o.size < 4) o.add(ans + pk([-1, 1, -10, 10, -100, 100, -11, 11, 21, -21])); $('#mn').textContent = ans; $('#mo').innerHTML = sh([...o]).map(v => `<button class="opt big" data-v="${v}">${v}</button>`).join(''); };
      const blur = () => { const f = +$('#mf').value, s = swp + Math.sin(t) * 9, d = Math.abs(f - s); $('#mn').style.filter = `blur(${Math.max(0, (d - 3) * .8).toFixed(1)}px)`; $('#mn').style.transform = `scale(${1 + d * .01})`; };
      $('#mf').oninput = blur; $('#mo').onclick = e => { const b = e.target.closest('.opt'); if (!b) return; if (+b.dataset.v === ans) c.done(); else { c.toast('틀렸어요! 새 표본'); gen(); } };
      gen(); c.loop(() => { t += .04; blur(); }, 50); say('숫자가 뭐로 보이나요?');
    });
  };
  M.beakers = c => { // 물 색깔 정렬 (시험관 붓기)
    const CO = ['#ff5a6e', '#7fb8ff', '#ffd75e', '#7fd9b3'], CAP = 4;
    c.show('같은 색끼리 한 시험관에 모아요! 시험관을 눌러 고르고 → 부을 곳을 눌러요. 맨 위 색이 같거나 빈 관에만 부을 수 있어요.', '<div class="tubes" id="tb"></div>' + stat() + '<button class="b s" id="rs">↺ 다시 섞기</button>', () => {
      let T, sel = -1;
      const draw = () => { $('#tb').innerHTML = T.map((t, i) => `<button class="tube ${i === sel ? 'sel' : ''}" data-i="${i}">${t.map(k => `<i style="background:${k}"></i>`).join('')}</button>`).join(''); };
      const init = () => { const u = sh(CO.flatMap(k => Array(CAP).fill(k))); T = [...Array(6)].map((_, i) => i < 4 ? u.slice(i * 4, i * 4 + 4) : []); sel = -1; draw(); say('🧪 시험관 6개'); };
      $('#tb').onclick = e => { const b = e.target.closest('.tube'); if (!b) return; const i = +b.dataset.i;
        if (sel < 0) { if (T[i].length) sel = i; } else { if (sel !== i) { const s = T[sel], d = T[i], col = s[s.length - 1]; let n = 0; while (n < s.length && s[s.length - 1 - n] === col) n++;
          if (d.length < CAP && (!d.length || d[d.length - 1] === col)) { n = Math.min(n, CAP - d.length); for (let k = 0; k < n; k++) d.push(s.pop()); } else c.toast('거기엔 못 부어요'); } sel = -1; }
        draw(); if (T.every(t => !t.length || (t.length === CAP && t.every(x => x === t[0])))) setTimeout(() => c.alive() && c.done(), 300); };
      $('#rs').onclick = init; init();
    });
  };
  M.datacomp = c => { // 스네이크: 데이터 조각 수집
    c.show('데이터 조각(💾) <b>7개</b>를 모아요! 벽이나 내 꼬리에 닿으면 처음부터. <b>방향키(WASD)</b>, 방향 버튼, 화면 스와이프로 조종해요.', arena(288, 216) + stat() + dpad(), () => {
      const { c: cv, g } = canvas(288, 216), GW = 12, GH = 9, D = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let sn, dir, nd, food, got;
      const spawn = () => { let p; do { p = [rI(0, GW - 1), rI(0, GH - 1)]; } while (sn.some(s => s[0] === p[0] && s[1] === p[1])); food = p; };
      const init = () => { sn = [[3, 4], [2, 4], [1, 4]]; dir = [1, 0]; nd = dir; got = 0; spawn(); };
      const turn = d => { const v = D[d]; if (v[0] + dir[0] !== 0 || v[1] + dir[1] !== 0) nd = v; };
      $('#dp').onclick = e => { const b = e.target.closest('button'); if (b) turn(+b.dataset.d); };
      let sx = 0, sy = 0; cv.onpointerdown = e => { sx = e.clientX; sy = e.clientY; }; cv.onpointerup = e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return; turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); };
      const KM = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };
      const onKey = e => { if (!c.alive()) return document.removeEventListener('keydown', onKey, true); if (!(e.key in KM)) return; e.preventDefault(); e.stopImmediatePropagation(); turn(KM[e.key]); };
      document.addEventListener('keydown', onKey, true);
      init();
      c.loop(() => { dir = nd; const h = [sn[0][0] + dir[0], sn[0][1] + dir[1]];
        if (h[0] < 0 || h[1] < 0 || h[0] >= GW || h[1] >= GH || sn.some(s => s[0] === h[0] && s[1] === h[1])) { c.toast('💥 충돌! 처음부터'); return init(); }
        sn.unshift(h); if (h[0] === food[0] && h[1] === food[1]) { got++; if (got >= 7) return c.done(); spawn(); } else sn.pop();
        g.fillStyle = '#0b0820'; g.fillRect(0, 0, 288, 216); sn.forEach((s, i) => { g.fillStyle = i ? '#7fd9b3' : '#c8ffe8'; g.fillRect(s[0] * 24 + 2, s[1] * 24 + 2, 20, 20); });
        g.font = '20px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💾', food[0] * 24 + 12, food[1] * 24 + 13); say('수집 ' + got + '/7'); }, 140);
    });
  };
  M.freezer = c => { // 4×4 스도쿠
    c.show('4×4 스도쿠! 가로·세로·굵은 2×2 칸마다 <b>1~4가 한 번씩</b> 들어가요. 빈칸을 눌러 숫자를 바꿔요.', '<div class="mgg" id="sd" style="grid-template-columns:repeat(4,1fr);max-width:240px;gap:0"></div>' + stat(), () => {
      const base = [[1, 2, 3, 4], [3, 4, 1, 2], [2, 3, 4, 1], [4, 1, 2, 3]], pm = sh([1, 2, 3, 4]), ro = sh([0, 1]).flatMap(b => sh([0, 1]).map(r => b * 2 + r)), co = sh([0, 1]).flatMap(b => sh([0, 1]).map(r => b * 2 + r));
      const Sol = ro.map(r => co.map(k => pm[base[r][k] - 1])), given = new Set(sh([...Array(16).keys()]).slice(0, 7)), P = Sol.map((row, r) => row.map((v, k) => given.has(r * 4 + k) ? v : 0));
      const valid = () => { for (let i = 0; i < 4; i++) { const r = new Set(), cc = new Set(), bx = new Set(); for (let j = 0; j < 4; j++) { r.add(P[i][j]); cc.add(P[j][i]); bx.add(P[(i >> 1) * 2 + (j >> 1)][(i & 1) * 2 + (j & 1)]); } if (r.size < 4 || cc.size < 4 || bx.size < 4 || r.has(0)) return false; } return true; };
      const draw = () => { $('#sd').innerHTML = P.flatMap((row, r) => row.map((v, k) => `<button class="mgc" data-i="${r * 4 + k}" style="height:58px;font-size:26px;border:2px solid var(--line);${k === 1 ? 'border-right:5px solid #a89fcf;' : ''}${r === 1 ? 'border-bottom:5px solid #a89fcf;' : ''}${given.has(r * 4 + k) ? 'background:#3a3470;color:#ffd75e' : ''}">${v || ''}</button>`)).join(''); say('🧫 칸을 눌러 숫자를 바꿔요'); };
      $('#sd').onclick = e => { const b = e.target.closest('.mgc'); if (!b) return; const i = +b.dataset.i; if (given.has(i)) return; const r = i >> 2, k = i & 3; P[r][k] = (P[r][k] + 1) % 5; draw(); if (valid()) setTimeout(() => c.alive() && c.done(), 300); };
      draw();
    });
  };

  /* ===== 원자로 ===== */
  M.rods = c => { // 제어봉 5개를 차례로 멈추기
    c.show('제어봉이 흔들려요! 초록 구간에 들어왔을 때 <b>"삽입"</b>을 눌러 왼쪽부터 5개를 차례로 고정해요. 한 번이라도 빗나가면 처음부터!', arena(300, 220) + stat() + '<button class="b p" id="ri" style="width:100%">⬇ 삽입!</button>', () => {
      const { g } = canvas(300, 220); let k = 0, t = 0, lock = []; const Y = [...Array(5)].map(() => rI(60, 160)), SP = [1.3, 1.6, 1.9, 2.2, 2.5], PH = [...Array(5)].map(() => Math.random() * 6), yy = i => 110 + 88 * Math.sin(t * SP[i] + PH[i]);
      $('#ri').onpointerdown = () => { const y = yy(k); if (Math.abs(y - Y[k]) <= 15) { lock[k] = y; k++; if (k >= 5) return c.done(); } else { c.toast('빗나갔어요! 처음부터'); k = 0; lock = []; } };
      c.loop(() => { t += .03; g.fillStyle = '#0b0820'; g.fillRect(0, 0, 300, 220);
        for (let i = 0; i < 5; i++) { const x = 30 + i * 60; g.fillStyle = '#2a2548'; g.fillRect(x - 14, 10, 28, 200); g.fillStyle = '#2f8f62'; g.fillRect(x - 14, Y[i] - 15, 28, 30); const y = i < k ? lock[i] : yy(i); g.fillStyle = i < k ? '#7fd9b3' : i === k ? '#ffd75e' : '#8a84ac'; g.fillRect(x - 20, y - 5, 40, 10); }
        say('고정 ' + k + '/5'); }, 30);
    });
  };
  M.fuel = c => { // 소코반: 연료통 밀기
    const W = 7, H = 6, D = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    c.show('연료통(🛢️)을 밀어서 모두 <b>빨간 원(목표)</b> 위에 올려요! 밀기만 할 수 있어요. 막히면 ↺ 리셋.', arena(280, 240) + stat() + dpad() + '<button class="b s" id="rs">↺ 리셋</button>', () => {
      const { g } = canvas(280, 240), S = 40; let walls, goals, boxes, pl, start;
      const gen = () => { for (;;) { walls = new Set(); for (let x = 0; x < W; x++) { walls.add(x + ',0'); walls.add(x + ',' + (H - 1)); } for (let y = 0; y < H; y++) { walls.add('0,' + y); walls.add((W - 1) + ',' + y); } for (let i = 0; i < 3; i++) walls.add(rI(1, W - 2) + ',' + rI(1, H - 2));
        const free = []; for (let x = 1; x < W - 1; x++) for (let y = 1; y < H - 1; y++) if (!walls.has(x + ',' + y)) free.push([x, y]); const f = sh(free); if (f.length < 8) continue;
        goals = f.slice(0, 2); boxes = goals.map(p => p.slice()); pl = f[2].slice(); const bAt = (x, y) => boxes.findIndex(b => b[0] === x && b[1] === y);
        for (let k = 0; k < 160; k++) { const d = pk(D), nx = pl[0] + d[0], ny = pl[1] + d[1]; if (walls.has(nx + ',' + ny) || bAt(nx, ny) >= 0) continue; const bi = bAt(pl[0] - d[0], pl[1] - d[1]); if (bi >= 0 && Math.random() < .7) boxes[bi] = pl.slice(); pl = [nx, ny]; }
        const far = boxes.reduce((s, b, i) => s + Math.abs(b[0] - goals[i][0]) + Math.abs(b[1] - goals[i][1]), 0); if (far < 5 || boxes.every(b => goals.some(q => q[0] === b[0] && q[1] === b[1]))) continue;
        start = { b: boxes.map(b => b.slice()), p: pl.slice() }; return; } };
      const draw = () => { g.fillStyle = '#1a1730'; g.fillRect(0, 0, 280, 240);
        for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { if (walls.has(x + ',' + y)) { g.fillStyle = '#4a4278'; g.fillRect(x * S, y * S, S, S); g.fillStyle = '#6a62a0'; g.fillRect(x * S, y * S, S, 4); g.strokeStyle = '#07050f'; g.lineWidth = 3; g.strokeRect(x * S + 1, y * S + 1, S - 2, S - 2); } else { g.fillStyle = (x + y) % 2 ? '#241f3d' : '#2a2548'; g.fillRect(x * S, y * S, S, S); } }
        goals.forEach(q => { g.strokeStyle = '#ff5a6e'; g.lineWidth = 4; g.beginPath(); g.arc(q[0] * S + 20, q[1] * S + 20, 11, 0, 6.3); g.stroke(); });
        g.font = '26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; boxes.forEach(b => g.fillText('🛢️', b[0] * S + 20, b[1] * S + 22)); g.fillText('🤖', pl[0] * S + 20, pl[1] * S + 22);
        const on = boxes.filter(b => goals.some(q => q[0] === b[0] && q[1] === b[1])).length; say('목표 ' + on + '/2'); return on === 2; };
      const reset = () => { boxes = start.b.map(b => b.slice()); pl = start.p.slice(); draw(); };
      $('#dp').onclick = e => { const bt = e.target.closest('button'); if (!bt) return; const d = D[+bt.dataset.d], t = [pl[0] + d[0], pl[1] + d[1]]; if (walls.has(t[0] + ',' + t[1])) return;
        const bi = boxes.findIndex(b => b[0] === t[0] && b[1] === t[1]); if (bi >= 0) { const n = [t[0] + d[0], t[1] + d[1]]; if (walls.has(n[0] + ',' + n[1]) || boxes.some(b => b[0] === n[0] && b[1] === n[1])) return; boxes[bi] = n; }
        pl = t; if (draw()) setTimeout(() => c.alive() && c.done(), 300); };
      $('#rs').onclick = reset; gen(); draw();
    });
  };
  M.coolant = c => { // 밸브 휠 3바퀴 돌리기
    c.show('밸브 휠을 <b>시계 방향</b>으로 빙글빙글 돌려요! 멈추면 압력 때문에 되돌아가요. 3바퀴!', arena(240, 240) + stat(), () => {
      const { c: cv, g, P } = canvas(240, 240); let prog = 0, pa = null; const ang = p => Math.atan2(p.y - 120, p.x - 120) * 180 / Math.PI;
      cv.onpointerdown = e => { const p = P(e); if (Math.hypot(p.x - 120, p.y - 120) < 28) return; pa = ang(p); cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = e => { if (pa === null) return; const a = ang(P(e)); let d = a - pa; if (d > 180) d -= 360; if (d < -180) d += 360; prog = Math.max(0, prog + d); pa = a; };
      cv.onpointerup = cv.onpointercancel = () => pa = null;
      c.loop(() => { prog = Math.max(0, prog - (pa === null ? 4 : 2.2));
        g.fillStyle = '#1a1730'; g.fillRect(0, 0, 240, 240); g.strokeStyle = '#2a2548'; g.lineWidth = 10; g.beginPath(); g.arc(120, 120, 112, 0, 6.3); g.stroke();
        g.strokeStyle = '#7fb8ff'; g.beginPath(); g.arc(120, 120, 112, -Math.PI / 2, -Math.PI / 2 + Math.min(1, prog / 1080) * 6.283); g.stroke();
        g.save(); g.translate(120, 120); g.rotate(prog * Math.PI / 180); g.strokeStyle = '#07050f'; g.lineWidth = 22; g.beginPath(); g.arc(0, 0, 78, 0, 6.3); g.stroke(); g.strokeStyle = '#c8c0ff'; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, 78, 0, 6.3); g.stroke();
        for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.fillStyle = '#c8c0ff'; g.fillRect(-5, 0, 10, 78); } g.fillStyle = '#ff8fb1'; g.beginPath(); g.arc(0, 0, 16, 0, 6.3); g.fill(); g.restore();
        g.fillStyle = '#ffd75e'; g.beginPath(); g.moveTo(120, 30); g.lineTo(112, 16); g.lineTo(128, 16); g.fill();
        say('회전 ' + (prog / 360).toFixed(1) + ' / 3바퀴'); if (prog >= 1080) c.done(); }, 30);
    });
  };
  M.geiger = c => { // 온도계 눈금 맞추기 (슬라이더로 목표 온도에 맞추기)
    let round = 0, T = 0;
    c.show('목표 온도에 맞게 <b>슬라이더를 움직여</b> 온도계를 보정해요! 숫자가 목표와 거의 같으면 <b>보정하기</b>를 눌러요. (3번)', `<div class="mq" id="gb" style="font-size:22px">🎯 목표 <b id="gt2"></b></div><div class="mq" style="font-size:36px;height:70px">🌡️ <b id="gv">30.0</b>℃</div><div class="slr"><span>눈금</span><input type="range" id="gs2" min="300" max="450" value="300"></div>${stat()}<button class="b y" id="gok" style="width:100%;padding:18px">🔧 보정하기</button>`, () => {
      const next = () => { T = rI(350, 420) / 10; $('#gt2').textContent = T.toFixed(1) + '℃'; $('#gs2').value = 300; $('#gv').textContent = '30.0'; say('보정 ' + round + ' / 3'); };
      $('#gs2').oninput = () => { $('#gv').textContent = (+$('#gs2').value / 10).toFixed(1); };
      $('#gok').onclick = () => { const v = +$('#gs2').value / 10; if (Math.abs(v - T) <= .3) { round++; if (round >= 3) return c.done(); c.toast('좋아요! 다음 온도계'); next(); } else c.toast(v < T ? '아직 낮아요! 더 올려요' : '너무 높아요! 내려요'); };
      next();
    });
  };
  /* ===== 엔진실 ===== */
  M.engine = c => { // 과열되는 피스톤 식히기 (한 번에 하나만)
    c.show('피스톤 4개가 계속 과열돼요! <b>꾹 눌러서</b> 식혀요. 하나라도 100°가 되면 정지! 14초 버텨요.', `<div class="batg" id="ps"></div>${stat()}`, () => {
      const R = [0, 0, 0, 0].map(() => rI(55, 90) / 10), V = [20, 20, 20, 20]; let t = 0, hd = -1, sg = 2;
      $('#ps').innerHTML = V.map((_, i) => `<button class="bat" data-i="${i}"><i></i><b></b></button>`).join('');
      const Pn = $('#ps'); Pn.onpointerdown = e => { const b = e.target.closest('.bat'); if (b) { hd = +b.dataset.i; try { b.setPointerCapture(e.pointerId); } catch (_) {} } }; Pn.onpointerup = Pn.onpointercancel = () => hd = -1;
      c.loop(() => { t += .05; sg -= .05; if (sg <= 0) { sg = rI(18, 35) / 10; V[rI(0, 3)] += 14; }
        V.forEach((v, i) => { V[i] = Math.max(0, v + R[i] * .05 * (1 + t * .02) - (hd === i ? 1.8 : 0)); });
        $$('#ps .bat').forEach((b, i) => { const v = Math.min(100, V[i]); b.firstChild.style.height = v + '%'; b.firstChild.style.background = v > 75 ? '#ff5a6e' : v > 50 ? '#ffd75e' : '#7fb8ff'; b.lastChild.textContent = Math.round(v) + '°'; });
        if (V.some(v => v >= 100)) { c.toast('🔥 엔진이 과열됐어요! 처음부터'); V.fill(20); t = 0; } say('버티는 중 ' + t.toFixed(1) + ' / 14초'); if (t >= 14) c.done(); }, 50);
    });
  };
  M.toolbox = c => { // 번갈아 탭하기 (래칫 렌치)
    c.show('<b>왼쪽·오른쪽 버튼을 번갈아</b> 눌러 나사를 조여요! 같은 쪽을 연속으로 누르면 풀려요.', `<div class="mq" id="tw" style="font-size:64px;height:100px;display:flex;align-items:center;justify-content:center"><span id="tws" style="display:inline-block;line-height:1">🔩</span></div><div class="tbar2"><i class="fill" id="tf"></i></div>${stat()}<div class="row2"><button class="b p" id="tl2" style="padding:26px">◀ 왼쪽</button><button class="b p" id="tr2" style="padding:26px">오른쪽 ▶</button></div>`, () => {
      let p = 0, last = -1, rot = 0; const tap = s => { if (s === last) { p = Math.max(0, p - 12); c.toast('같은 쪽이에요!'); } else { p += 5; rot += 45; } last = s; if (p >= 100) c.done(); };
      $('#tl2').onpointerdown = () => tap(0); $('#tr2').onpointerdown = () => tap(1);
      c.loop(() => { p = Math.max(0, p - .2); $('#tf').style.width = Math.min(100, p) + '%'; $('#tws').style.transform = `rotate(${rot}deg)`; say('조임 ' + Math.round(p) + '%'); }, 30);
    });
  };
  M.turbine = c => { // 링 회전 퍼즐 (한 링을 돌리면 안쪽 링이 반대로)
    c.show('링을 눌러 돌려서 <b>모든 노란 점을 맨 위(▼)</b>로 맞춰요! 한 링을 돌리면 <b>안쪽 링이 반대로</b> 돌아요.', '<svg id="ts" class="wsv" viewBox="0 0 240 240" style="max-width:260px"></svg>' + stat(), () => {
      const RS = [100, 70, 40], ix = [0, 0, 0], tap = i => { ix[i] = (ix[i] + 1) % 8; const j = (i + 1) % 3; ix[j] = (ix[j] + 7) % 8; }; let mv = 0;
      for (let k = 0; k < 10; k++) tap(rI(0, 2)); if (ix.every(v => !v)) tap(0);
      const draw = () => { $('#ts').innerHTML = '<rect width="240" height="240" fill="#1a1730"/><path d="M120 6 l-9 -3 h18z" fill="#ff8fb1"/>' + RS.map((r, i) => `<circle class="rg" data-i="${i}" cx="120" cy="120" r="${r}" fill="none" stroke="#3a3560" stroke-width="22" style="cursor:pointer"/>`).join('') + RS.map((r, i) => { const a = ix[i] * Math.PI / 4; return `<circle cx="${120 + r * Math.sin(a)}" cy="${120 - r * Math.cos(a)}" r="9" fill="${ix[i] ? '#ffd75e' : '#7fd9b3'}" stroke="#07050f" stroke-width="3" pointer-events="none"/>`; }).join(''); say('움직임 ' + mv); };
      $('#ts').onclick = e => { const r = e.target.closest('.rg'); if (!r) return; tap(+r.dataset.i); mv++; draw(); if (ix.every(v => !v)) setTimeout(() => c.alive() && c.done(), 300); };
      draw();
    });
  };
  M.pipeleak = c => { // 구멍과 같은 크기의 패치 끌어다 붙이기
    c.show('새는 구멍과 <b>같은 크기의 패치</b>를 끌어다 막아요! 크기가 다르면 돌아가고 시간이 줄어요. 25초 안에!', arena(300, 210) + stat(), () => {
      const { c: cv, g, P } = canvas(300, 210), RS = [10, 13, 16, 19, 22]; let tm, holes, patches, drag = null;
      const gen = () => { holes = sh(RS).slice(0, 3).map((r, i) => ({ x: 60 + i * 90, y: 70, r, ok: 0 })); patches = sh(RS).map((r, i) => ({ x: 30 + i * 60, y: 170, r, hx: 30 + i * 60, hy: 170, used: 0 })); tm = 25; drag = null; };
      cv.onpointerdown = e => { const p = P(e), q = patches.find(q => !q.used && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 8); if (q) { drag = q; cv.setPointerCapture(e.pointerId); } };
      cv.onpointermove = e => { if (drag) { const p = P(e); drag.x = p.x; drag.y = p.y; } };
      cv.onpointerup = cv.onpointercancel = () => { if (!drag) return; const d = drag; drag = null; const h = holes.find(h => !h.ok && Math.hypot(h.x - d.x, h.y - d.y) < h.r + 12);
        if (h && h.r === d.r) { h.ok = 1; d.used = 1; d.x = h.x; d.y = h.y; if (holes.every(x => x.ok)) setTimeout(() => c.alive() && c.done(), 300); return; } if (h) { c.toast('크기가 달라요! -3초'); tm -= 3; } d.x = d.hx; d.y = d.hy; };
      gen(); let t = 0;
      c.loop(() => { tm -= .03; t += .1; g.fillStyle = '#1a1730'; g.fillRect(0, 0, 300, 210); g.fillStyle = '#6a648a'; g.fillRect(0, 50, 300, 40); g.fillStyle = '#8a84ac'; g.fillRect(0, 50, 300, 6);
        holes.forEach(h => { g.fillStyle = h.ok ? '#7fd9b3' : '#07050f'; g.beginPath(); g.arc(h.x, h.y, h.r, 0, 6.3); g.fill(); if (!h.ok) { g.fillStyle = '#7fb8ff'; for (let k = 0; k < 3; k++) g.fillRect(h.x - 2 + Math.sin(t + k) * 5, 92 + ((t * 20 + k * 25) % 50), 4, 8); } });
        patches.forEach(q => { g.fillStyle = q.used ? '#7fd9b3' : '#ffd75e'; g.strokeStyle = '#07050f'; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.3); g.fill(); g.stroke(); });
        g.fillStyle = '#7fb8ff'; g.fillRect(0, 206, 300 * Math.max(0, tm) / 25, 4); say('막은 구멍 ' + holes.filter(h => h.ok).length + '/3 · 남은 시간 ' + Math.max(0, Math.ceil(tm)) + '초');
        if (tm <= 0) { c.toast('물이 넘쳤어요! 다시'); gen(); } }, 30);
    });
  };

  /* ===== 보안실 ===== */
  M.cctv = c => { // 섞이는 카메라 중 빨간 불 추적 (야바위)
    c.show('빨간 불(🔴)이 켜진 카메라를 눈으로 따라가요! 섞인 뒤 그 카메라를 눌러요. (3라운드)', arena(300, 140) + stat(), () => {
      const a = $('#mga'), SX = [8, 38, 68], SW = [7, 10, 13], DU = [340, 270, 210]; let r = 0, pos = [0, 1, 2], ball = 0, lock = 1, tok = 0;
      a.innerHTML = [0, 1, 2].map(i => `<button class="cam" data-i="${i}" style="left:${SX[i]}%">📹</button>`).join('');
      const cams = () => $$('#mga .cam'), place = () => cams().forEach((e, i) => e.style.left = SX[pos[i]] + '%');
      const round = () => { const tk = ++tok; pos = [0, 1, 2]; cams().forEach(e => e.style.transition = 'none'); place(); ball = rI(0, 2); lock = 1; cams().forEach((e, i) => e.classList.toggle('lit', i === ball)); say('잘 보세요… (' + (r + 1) + '/3)');
        setTimeout(() => { if (!c.alive() || tk !== tok) return; cams().forEach(e => e.classList.remove('lit')); let n = 0;
          const sw = () => { if (!c.alive() || tk !== tok) return; if (n++ >= SW[r]) { lock = 0; say('빨간 불 카메라는 어디?'); return; } const i = rI(0, 2); let j = rI(0, 2); while (j === i) j = rI(0, 2); [pos[i], pos[j]] = [pos[j], pos[i]]; cams().forEach(e => e.style.transition = `left ${DU[r] * .8}ms`); place(); setTimeout(sw, DU[r]); }; sw(); }, 1400); };
      a.onclick = e => { const b = e.target.closest('.cam'); if (!b || lock) return; lock = 1; cams()[ball].classList.add('lit');
        if (+b.dataset.i === ball) { if (++r >= 3) return setTimeout(() => c.alive() && c.done(), 500); c.toast('정답!'); setTimeout(() => c.alive() && round(), 900); } else { c.toast('틀렸어요! 처음부터'); r = 0; setTimeout(() => c.alive() && round(), 1000); } };
      round();
    });
  };
  M.keypad = c => { // 숫자 야구 (3자리 비밀번호 추리)
    c.show('3자리 비밀번호(숫자는 <b>모두 다름</b>)를 추리해요! 🟢=숫자·자리 모두 맞음, 🟡=숫자만 맞음. 8번 안에 맞춰요!', `<div class="kdisp" id="kd"></div><div class="mhist" id="mh"></div>${stat()}${keys()}`, () => {
      let sec, v = '', tries = 0, hist = [];
      const draw = () => { $('#kd').textContent = (v + '_'.repeat(3 - v.length)).split('').join(' '); $('#mh').innerHTML = hist.map(h => `<div>${h[0].split('').join(' ')} → 🟢${h[1]} 🟡${h[2]}</div>`).join(''); say('남은 기회 ' + (8 - tries)); $('#mh').scrollTop = 999; };
      const gen = () => { sec = sh([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).join(''); v = ''; tries = 0; hist = []; draw(); };
      $('#kp').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; if (k === 'C') v = ''; else if (k === '⌫') v = v.slice(0, -1); else if (v.length < 3 && !v.includes(k)) v += k;
        if (v.length === 3) { let gr = 0, y = 0; v.split('').forEach((ch, i) => { if (sec[i] === ch) gr++; else if (sec.includes(ch)) y++; }); hist.push([v, gr, y]); tries++; if (gr === 3) return c.done(); v = ''; if (tries >= 8) { c.toast('실패! 새 비밀번호가 설정됐어요'); return gen(); } } draw(); };
      gen();
    });
  };
  M.logserver = c => { // 구슬 굴리기: 구멍을 피해 목표로
    c.show('화면을 누르고 있으면 구슬이 <b>손가락 쪽으로 굴러가요</b>! 검은 구멍을 피해 🏁 데이터 포트에 도착해요.', arena(300, 220) + stat(), () => {
      const { c: cv, g, P } = canvas(300, 220); let b, v, holes, tp = null, st = 0;
      const gen = () => { b = { x: 28, y: 110 }; v = { x: 0, y: 0 }; holes = []; let n = 0; while (holes.length < 6 && n++ < 200) { const h = { x: rI(70, 240), y: rI(24, 196), r: rI(14, 19) }; if (holes.every(o => Math.hypot(o.x - h.x, o.y - h.y) > o.r + h.r + 26) && Math.hypot(h.x - 28, h.y - 110) > 50 && Math.hypot(h.x - 272, h.y - 110) > 50) holes.push(h); } };
      cv.onpointerdown = e => { tp = P(e); cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (tp) tp = P(e); }; cv.onpointerup = cv.onpointercancel = () => tp = null;
      gen(); c.loop(() => { if (tp) { const dx = tp.x - b.x, dy = tp.y - b.y, d = Math.hypot(dx, dy) || 1, f = Math.min(.5, d / 120); v.x += dx / d * f; v.y += dy / d * f; } v.x *= .95; v.y *= .95; b.x += v.x; b.y += v.y;
        if (b.x < 8) { b.x = 8; v.x *= -.5; } if (b.x > 292) { b.x = 292; v.x *= -.5; } if (b.y < 8) { b.y = 8; v.y *= -.5; } if (b.y > 212) { b.y = 212; v.y *= -.5; }
        if (holes.some(h => Math.hypot(h.x - b.x, h.y - b.y) < h.r - 2)) { c.toast('🕳 구멍에 빠졌어요!'); b = { x: 28, y: 110 }; v = { x: 0, y: 0 }; }
        if (Math.hypot(272 - b.x, 110 - b.y) < 16) return c.done();
        g.fillStyle = '#1f1b38'; g.fillRect(0, 0, 300, 220); g.fillStyle = '#7fd9b3'; g.beginPath(); g.arc(272, 110, 18, 0, 6.3); g.fill(); g.font = '20px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🏁', 272, 110);
        holes.forEach(h => { g.fillStyle = '#07050f'; g.beginPath(); g.arc(h.x, h.y, h.r, 0, 6.3); g.fill(); g.strokeStyle = '#4a4278'; g.lineWidth = 3; g.stroke(); });
        g.fillStyle = '#ffd75e'; g.beginPath(); g.arc(b.x, b.y, 8, 0, 6.3); g.fill(); g.strokeStyle = '#07050f'; g.stroke(); say('🗄️ 구슬을 포트까지 굴려요'); }, 30);
    });
  };
  M.camera = c => { // 십자선 두 번 멈춰 조준 (가로 → 세로)
    c.show('십자선이 움직여요! <b>① 탭: 가로 고정 → ② 탭: 세로 고정</b>. 피사체에 맞춰 <b>3번 연속</b> 성공!', arena(300, 220) + stat(), () => {
      const { c: cv, g } = canvas(300, 220); let ok = 0, ph = 0, t = 0, sx = 0, tg, em = pk(['🐱', '🐶', '🦊', '🐰']);
      const sp = () => 1.8 + ok * .5, X = () => 150 + Math.sin(t * sp() * 1.6) * 135, Y = () => 110 + Math.sin(t * sp() * 2.1) * 95;
      const nw = () => { tg = [rI(40, 260), rI(40, 180)]; ph = 0; t = 0; em = pk(['🐱', '🐶', '🦊', '🐰']); };
      cv.onpointerdown = () => { if (ph === 0) { sx = X(); ph = 1; t = 0; } else { const d = Math.hypot(sx - tg[0], Y() - tg[1]); if (d <= 20) { ok++; c.toast('찰칵! 📸 ' + ok + '/3'); if (ok >= 3) return c.done(); } else { c.toast('빗나갔어요 (거리 ' + Math.round(d) + ') 처음부터'); ok = 0; } nw(); } };
      nw(); c.loop(() => { t += .03; g.fillStyle = '#2a2548'; g.fillRect(0, 0, 300, 220); g.fillStyle = '#322c5a'; for (let i = 0; i < 6; i++) g.fillRect(i * 50 + (i % 2) * 8, 0, 25, 220);
        g.font = '36px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(em, tg[0], tg[1]);
        g.strokeStyle = '#ff5a6e'; g.lineWidth = 3; const x = ph === 0 ? X() : sx; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 220); g.stroke(); if (ph === 1) { const y = Y(); g.beginPath(); g.moveTo(0, y); g.lineTo(300, y); g.stroke(); g.beginPath(); g.arc(x, y, 20, 0, 6.3); g.stroke(); }
        say((ph === 0 ? '① 가로 맞추기' : '② 세로 맞추기') + ' · 성공 ' + ok + '/3'); }, 30);
    });
  };

  /* ===== 휴게실 ===== */
  M.bunk = c => { // 화살표 방향 스와이프 (빨간색은 반대로!)
    const AR = ['▲', '▶', '▼', '◀'];
    c.show('화면에 뜬 화살표 방향으로 <b>쓸어요(스와이프)</b>! <b style="color:#ff5a6e">빨간 화살표는 반대 방향!</b> 8번 연속 (시간 제한)', `<div class="mga" id="mga" style="max-width:300px;height:170px;display:flex;align-items:center;justify-content:center;font-size:90px"></div><div class="tbar2" style="height:14px"><i class="fill" id="tf" style="background:var(--yl)"></i></div>${stat()}`, () => {
      let n = 0, need = 0, tm = 2, tmax = 2.2, sx = 0, sy = 0, dn = 0; const a = $('#mga');
      const nx = () => { const d = rI(0, 3), rev = Math.random() < .35; need = rev ? (d + 2) % 4 : d; a.textContent = AR[d]; a.style.color = rev ? '#ff5a6e' : '#f1eeff'; tmax = Math.max(1.1, 2.2 - n * .12); tm = tmax; say('연속 ' + n + '/8'); };
      a.onpointerdown = e => { dn = 1; sx = e.clientX; sy = e.clientY; a.setPointerCapture(e.pointerId); };
      a.onpointerup = e => { if (!dn) return; dn = 0; const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return; const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
        if (d === need) { if (++n >= 8) return c.done(); } else { c.toast('방향이 달라요! 처음부터'); n = 0; } nx(); };
      nx(); c.loop(() => { tm -= .03; $('#tf').style.width = Math.max(0, tm / tmax * 100) + '%'; if (tm <= 0) { c.toast('시간 초과! 처음부터'); n = 0; nx(); } });
    });
  };
  M.laundry = c => { // 저울 두 번으로 무거운 빨래 찾기
    const IC = ['👕', '👖', '🧦', '🧥', '👗', '🧣', '🧢', '👚', '🩳'];
    c.show('빨래 9벌 중 <b>딱 하나만 더 무거워요!</b> 빨래를 눌러 ◀왼쪽/오른쪽▶ 접시에 올리고 저울에 <b>5번까지</b> 재서 찾아요. 찾았으면 "답 고르기"!', `<div class="mq" id="bal"></div><div class="opts" id="lg"></div>${stat()}<div class="row2"><button class="b" id="wg">⚖️ 무게 재기</button><button class="b y" id="gs">🙋 답 고르기</button></div>`, () => {
      let hv, sel, left, guess;
      const init = () => { hv = rI(0, 8); sel = Array(9).fill(0); left = 5; guess = 0; $('#bal').textContent = '저울: 빨래를 올려보세요'; draw(); };
      const draw = () => { $('#lg').innerHTML = IC.map((e, i) => `<button class="opt big" data-i="${i}" style="background:${sel[i] === 1 ? '#2a5588' : sel[i] === 2 ? '#6b2340' : ''}">${e}<small>${sel[i] === 1 ? '◀' : sel[i] === 2 ? '▶' : ''}</small></button>`).join(''); say(guess ? '무거운 빨래를 고르세요!' : '남은 측정 ' + left + '번'); };
      $('#lg').onclick = e => { const b = e.target.closest('.opt'); if (!b) return; const i = +b.dataset.i; if (guess) { if (i === hv) return c.done(); c.toast('틀렸어요! 새로 섞었어요'); return init(); } sel[i] = (sel[i] + 1) % 3; draw(); };
      $('#wg').onclick = () => { if (guess) return; if (left <= 0) return c.toast('측정 기회를 다 썼어요! 답을 골라요'); let L = 0, R = 0, nl = 0, nr = 0; sel.forEach((s, i) => { const w = i === hv ? 2 : 1; if (s === 1) { L += w; nl++; } else if (s === 2) { R += w; nr++; } });
        if (!nl || !nr) return c.toast('양쪽 접시에 하나 이상 올려요'); left--; $('#bal').textContent = L > R ? '⚖️ ◀ 왼쪽이 더 무거워요' : R > L ? '⚖️ 오른쪽이 더 무거워요 ▶' : '⚖️ 양쪽이 같아요'; draw(); };
      $('#gs').onclick = () => { guess = 1; draw(); };
      init();
    });
  };
  M.tv = c => { // 안테나 가로·세로 맞추기 (잡음이 줄어드는 쪽 찾기)
    c.show('안테나 <b>가로·세로 방향</b>을 돌려 화면의 잡음을 없애요! 신호가 선명해지면 1초 유지.', arena(240, 180) + `<div class="slr"><span>가로 방향</span><input type="range" id="tx" min="0" max="100" value="5" style="--t:-50"></div><div class="slr"><span>세로 각도</span><input type="range" id="ty" min="0" max="100" value="95" style="--t:-50"></div>` + stat(), () => {
      const { g } = canvas(240, 180), T = [rI(15, 85), rI(15, 85)]; let hd = 0;
      c.loop(() => { const x = +$('#tx').value, y = +$('#ty').value, d = Math.hypot(x - T[0], y - T[1]), q = Math.max(0, 1 - d / 45);
        const gr = g.createLinearGradient(0, 0, 0, 180); gr.addColorStop(0, '#3a5a8a'); gr.addColorStop(1, '#2a3a5a'); g.fillStyle = gr; g.fillRect(0, 0, 240, 180);
        ['#ff5a6e', '#ffd75e', '#7fd9b3', '#7fb8ff', '#c89cff'].forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 48, 150, 48, 30); }); g.font = '70px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🐻', 120, 80);
        g.globalAlpha = Math.pow(1 - q, .6); for (let i = 0; i < 40; i++) for (let j = 0; j < 30; j++) { const s = rI(0, 255); g.fillStyle = `rgb(${s},${s},${s})`; g.fillRect(i * 6, j * 6, 6, 6); } g.globalAlpha = 1;
        if (d <= 5) hd += .03; else hd = 0; say('📺 신호 ' + Math.round(q * 100) + '%' + (hd > 0 ? ' · 유지 ' + hd.toFixed(1) + '/1초' : '')); if (hd >= 1) c.done(); }, 40);
    });
  };
  M.lockers = c => { // 단서 추리 비밀번호
    c.show('단서를 <b>모두 만족하는 3자리 숫자</b>를 찾아요! (1~9, 세 숫자는 모두 달라요)', `<div class="mq" id="lc" style="text-align:left;font-size:15px;line-height:1.7"></div><div class="kdisp" id="kd"></div>${stat()}${keys()}`, () => {
      const all = []; for (let a = 1; a < 10; a++) for (let b = 1; b < 10; b++) for (let d = 1; d < 10; d++) if (a !== b && b !== d && a !== d) all.push([a, b, d]);
      let sec, clues, v = '';
      const mk = s => { const i = rI(0, 2); let j = rI(0, 2); while (j === i) j = rI(0, 2); const n = ['첫째', '둘째', '셋째'], pool = [
        [`세 숫자의 합은 ${s[0] + s[1] + s[2]}`, x => x[0] + x[1] + x[2] === s[0] + s[1] + s[2]],
        [`가장 큰 숫자는 ${n[s.indexOf(Math.max(...s))]} 자리`, x => x.indexOf(Math.max(...x)) === s.indexOf(Math.max(...s))],
        [`가장 작은 숫자는 ${n[s.indexOf(Math.min(...s))]} 자리`, x => x.indexOf(Math.min(...x)) === s.indexOf(Math.min(...s))],
        [`${n[i]} 자리는 ${s[i] % 2 ? '홀수' : '짝수'}`, x => x[i] % 2 === s[i] % 2],
        [`${n[i]} 자리는 3의 배수${s[i] % 3 ? '가 아니에요' : ''}`, x => (x[i] % 3 === 0) === (s[i] % 3 === 0)],
        [`${n[i]} 자리가 ${n[j]} 자리보다 ${s[i] > s[j] ? '커요' : '작아요'}`, x => (x[i] > x[j]) === (s[i] > s[j])],
        [`${n[i]}와 ${n[j]}의 차는 ${Math.abs(s[i] - s[j])}`, x => Math.abs(x[i] - x[j]) === Math.abs(s[i] - s[j])],
        [`${n[i]}와 ${n[j]}의 합은 ${s[i] + s[j]}`, x => x[i] + x[j] === s[i] + s[j]]]; return pk(pool); };
      const gen = () => { for (;;) { sec = pk(all); let cand = all.slice(); clues = []; for (let k = 0; k < 7 && cand.length > 1; k++) { const q = mk(sec), nc = cand.filter(q[1]); if (nc.length < cand.length && !clues.some(z => z[0] === q[0])) { cand = nc; clues.push(q); } } if (cand.length === 1) break; }
        v = ''; $('#lc').innerHTML = clues.map((q, i) => `${i + 1}. ${q[0]}`).join('<br>'); draw(); };
      const draw = () => { $('#kd').textContent = (v + '_'.repeat(3 - v.length)).split('').join(' '); say('단서를 모두 만족하는 숫자는?'); };
      $('#kp').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; if (k === 'C') v = ''; else if (k === '⌫') v = v.slice(0, -1); else if (v.length < 3 && k !== '0') v += k;
        if (v.length === 3) { if (v === sec.join('')) return setTimeout(() => c.alive() && c.done(), 200); c.toast('단서와 맞지 않아요!'); v = ''; } draw(); };
      gen();
    });
  };
})();

/* ===== MimiGames adapter: 예전 미니게임 48종을 현재 게임의 open/close 흐름에 연결해요. ===== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./missions.js'));
  else root.MimiGames = factory(root.MimiMissions);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (missions) {
  'use strict';
  var active = null, token = 0, toastTimer = 0;
  function toast(text) {
    if (typeof document === 'undefined') return;
    var t = document.getElementById('mmg-toast');
    if (!t) { t = document.createElement('div'); t.id = 'mmg-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = text; t.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = ''; }, 1600);
  }
  function close() {
    if (!active) return;
    var s = active; active = null;
    clearInterval(s.iv); document.removeEventListener('keydown', s.keyboard, true);
    s.root.remove(); document.body.style.overflow = s.overflow;
    if (!s.closed) { s.closed = true; if (typeof s.onClose === 'function') s.onClose(); }
  }
  function open(id, onComplete, onClose) {
    id = Number(id);
    var m = missions && missions[id], games = typeof window !== 'undefined' && window.MINIGAMES, G = m && games && games[m.kind];
    if (!Number.isInteger(id) || !G || typeof document === 'undefined') return false;
    close();
    var tok = ++token, root = document.createElement('div'); root.className = 'mmg';
    root.innerHTML = '<section class="mmg-dialog" role="dialog" aria-modal="true" tabindex="-1"><h2></h2><p class="mgd"></p><div id="mgb"></div><button type="button" class="b s mmg-close">닫기</button></section>';
    var dialog = root.firstChild, shell = { root: root, id: id, onComplete: onComplete, onClose: onClose, overflow: document.body.style.overflow, closed: false, completed: false, iv: 0 };
    dialog.querySelector('h2').textContent = (m.icon || '') + ' ' + m.title;
    dialog.querySelector('.mgd').textContent = m.description;
    dialog.querySelector('.mmg-close').onclick = close;
    root.addEventListener('pointerdown', function (e) { if (e.target === root) close(); });
    shell.keyboard = function (e) { if (active !== shell) return; if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } };
    document.addEventListener('keydown', shell.keyboard, true);
    document.body.style.overflow = 'hidden'; document.body.appendChild(root); active = shell;
    var alive = function () { return active === shell && token === tok && root.isConnected; };
    var c = {
      t: { id: id, name: m.title, key: m.kind, ic: m.icon, kind: m.kind, room: m.room },
      show: function (tip, body, mount) {
        if (!alive()) return;
        dialog.querySelector('.mgd').innerHTML = tip; dialog.querySelector('#mgb').innerHTML = body;
        if (typeof mount === 'function') mount();
      },
      done: function () {
        if (!alive() || shell.completed) return;
        shell.completed = true; toast('✅ 미션 완료!');
        try { if (typeof onComplete === 'function') onComplete(id); } finally { if (active === shell) close(); }
      },
      alive: alive, toast: toast,
      loop: function (fn, ms) { clearInterval(shell.iv); shell.iv = setInterval(function () { if (!alive()) return clearInterval(shell.iv); fn(); }, ms || 30); }
    };
    try { G(c); } catch (error) { console.error(error); close(); return false; }
    try { dialog.focus({ preventScroll: true }); } catch (ignore) {}
    return true;
  }
  return { open: open, close: close };
}));
