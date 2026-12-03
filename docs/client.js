(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const html = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const mansionArt = document.querySelector('.mansion-art');
  if (mansionArt) {
    const localArt = () => { mansionArt.onerror = null; mansionArt.src = 'assets/mansion.webp'; };
    mansionArt.onerror = localArt;
    if (mansionArt.complete && !mansionArt.naturalWidth) localArt();
  }
  const palette = ['#e8ac85','#97b7bd','#b398c4','#d99b9e','#d8bd74','#8eae8c','#b0a391','#7b91bd','#ca8c62','#b6bb8a','#ccb7ce','#91bcb0'];
  const storage = {
    get(key, fallback) { try { return localStorage.getItem('mimi:' + key) || fallback; } catch (_) { return fallback; } },
    set(key, val) { try { localStorage.setItem('mimi:' + key, String(val)); } catch (_) { /* Private browsing. */ } }
  };
  const tabStorage = {
    get() { try { return sessionStorage.getItem('mimi:token') || ''; } catch (_) { return ''; } },
    set(token) { try { sessionStorage.setItem('mimi:token', token); } catch (_) { /* In-memory seat only. */ } }
  };
  let color = Math.max(0, Math.min(11, Number(storage.get('color', '0')) || 0));
  const HATS = [['none', '없음'], ['cap', '야구모자'], ['beanie', '비니'], ['crown', '왕관'], ['party', '고깔'], ['bow', '리본'], ['flower', '꽃']];
  const EYES = [['none', '없음'], ['glasses', '안경'], ['sun', '선글라스']];
  const NECKS = [['none', '없음'], ['scarf', '목도리'], ['bowtie', '나비넥타이'], ['bell', '방울']];
  const SKINS = ['#e8ac85','#97b7bd','#b398c4','#d99b9e','#d8bd74','#8eae8c','#b0a391','#7b91bd','#ca8c62','#b6bb8a','#ccb7ce','#91bcb0','#d46a6a','#6a9fd4','#f2f2ea','#4a4a52'];
  const ACCENTS = ['#c77a70','#e2c27a','#9aaa7c','#7fb59a','#8fa9d6','#b398c4','#d99b9e','#e8ac85','#f2e7d2','#4a4a52','#d46a6a','#6a9fd4','#e2574c','#f0c65e','#7b91bd','#91bcb0'];
  const pickOf = (list, v) => list.some(o => o[0] === v) ? v : 'none';
  let style = { skin: '', hat: 'none', eyes: 'none', neck: 'none', accent: ACCENTS[0] };
  try { const s = JSON.parse(storage.get('style', '{}')); style = { skin: SKINS.includes(s.skin) ? s.skin : '', hat: pickOf(HATS, s.hat), eyes: pickOf(EYES, s.eyes), neck: pickOf(NECKS, s.neck), accent: ACCENTS.includes(s.accent) ? s.accent : ACCENTS[0] }; } catch (_) { /* default look */ }
  window.MimiStyle = style; window.MimiStyles = {};
  const saveStyle = () => { storage.set('style', JSON.stringify(style)); window.MimiStyle = style; };
  // 서버를 바꾸지 않고 꾸미기를 공유하는 방법: 닉네임 끝에 눈에 안 보이는 글자 2개를 붙여요.
  const TAG_BASE = 0xE0100, TAG_N = 240;
  const TAG_RE = /[\u{E0100}-\u{E01EF}]{2}$/u, TAG_ANY = /[\u{E0100}-\u{E01EF}]/gu;
  const isDefaultStyle = s => !s.skin && s.hat === 'none' && s.eyes === 'none' && s.neck === 'none' && s.accent === ACCENTS[0];
  function encodeStyle(s) {
    if (isDefaultStyle(s)) return '';
    const sk = s.skin ? SKINS.indexOf(s.skin) + 1 : 0;
    const n = (((sk * HATS.length + HATS.findIndex(o => o[0] === s.hat)) * EYES.length + EYES.findIndex(o => o[0] === s.eyes)) * NECKS.length + NECKS.findIndex(o => o[0] === s.neck)) * 16 + Math.max(0, ACCENTS.indexOf(s.accent));
    return String.fromCodePoint(TAG_BASE + Math.floor(n / TAG_N), TAG_BASE + n % TAG_N);
  }
  function decodeName(raw) {
    const text = String(raw == null ? '' : raw), m = text.match(TAG_RE);
    const clean = text.replace(TAG_ANY, '');
    if (!m) return { name: clean, style: null };
    const cps = Array.from(m[0]).map(ch => ch.codePointAt(0) - TAG_BASE);
    let n = cps[0] * TAG_N + cps[1];
    const accent = n % 16; n = Math.floor(n / 16);
    const neck = n % NECKS.length; n = Math.floor(n / NECKS.length);
    const eyes = n % EYES.length; n = Math.floor(n / EYES.length);
    const hat = n % HATS.length; n = Math.floor(n / HATS.length);
    if (n > SKINS.length) return { name: clean, style: null };
    return { name: clean, style: { skin: n ? SKINS[n - 1] : '', hat: HATS[hat][0], eyes: EYES[eyes][0], neck: NECKS[neck][0], accent: ACCENTS[accent] } };
  }
  const stripTags = s => typeof s === 'string' ? s.replace(TAG_ANY, '') : s;
  function cleanSnap(snap) {
    const styles = {};
    const fix = p => { if (!p || p.name === undefined) return; const d = decodeName(p.name); p.name = d.name; if (d.style && p.id) styles[p.id] = d.style; };
    (snap.players || []).forEach(fix); fix(snap.me);
    const m = snap.meeting;
    if (m) { if (m.reason) m.reason = stripTags(m.reason); (m.messages || []).forEach(x => { x.name = stripTags(x.name); }); }
    (snap.messages || []).forEach(x => { x.name = stripTags(x.name); });
    window.MimiStyles = styles;
    return snap;
  }
  const mineAttr = p => ' data-pid="' + String(p.id).replace(/[^\w-]/g, '') + '"' + (snapshot && snapshot.me && p.id === snapshot.me.id ? ' data-mine="1"' : '');
  let sound = storage.get('sound', 'false') === 'true';
  let socket = null;
  let snapshot = null;
  let currentPage = 'home';
  let mapOpen = false;
  let missionOpen = false;
  let practiceOpen = false;
  let renderer = null;
  let audioContext = null;
  let toastTimer;
  let pendingAction = null;
  let lastPhase = '';
  let lastUiAt = 0;
  let lobbySignature = '';
  let taskSignature = '';
  let meetingSignature = '';
  let chatSignature = '';
  let frameTime = 0;
  let repairButtonHeld = false;
  let lastRepairUse = 0;
  const keys = new Set();
  const tips = [
    '너무 조용한 친구가 있다면… 한 번쯤 의심해 보세요.',
    '영혼이 되어도 끝이 아니에요. 남은 미션으로 친구들을 도와주세요.',
    '노란 미션 표식을 따라가면 저택에서도 길을 잃지 않아요.',
    '아무도 보지 않았다고요? 작은 목격자가 있었을지도 몰라요.',
    '정전이 되면 전기실로! 혼자 움직일 때는 주위를 살펴보세요.',
    '의심은 신중하게, 투표는 확실하게. 동점이면 모두 살아남아요.'
  ];
  let tipIndex = 0;
  const JOB_NAMES = { doctor: '의사', police: '경찰' };
  const roleName = p => p.role === 'mafia' ? '가라지' : JOB_NAMES[p.job] || '알곡';
  $('nickname').value = storage.get('name', '미미 탐정');

  function toast(message) {
    $('toast').textContent = stripTags(String(message));
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3700);
  }
  function beep(kind) {
    if (!sound) return;
    try {
      audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();
      if (audioContext.state === 'suspended') audioContext.resume();
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(kind === 'success' ? 660 : kind === 'alert' ? 220 : 440, audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(kind === 'success' ? 990 : 330, audioContext.currentTime + .12);
      gain.gain.setValueAtTime(.045, audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + .2);
      oscillator.connect(gain); gain.connect(audioContext.destination);
      oscillator.start(); oscillator.stop(audioContext.currentTime + .21);
    } catch (_) { /* Audio is optional. */ }
  }
  function drawAvatar(canvas, index, mine) {
    if (!canvas || !window.MimiRenderer) return;
    const pid = canvas.dataset && canvas.dataset.pid, own = mine || (canvas.dataset && canvas.dataset.mine);
    const st = (pid && window.MimiStyles && window.MimiStyles[pid]) || (own ? window.MimiStyle : null);
    window.MimiRenderer.drawAvatar(canvas, Number(index) || 0, undefined, st);
  }
  function profile() {
    const tag = encodeStyle(style);
    const name = Array.from($('nickname').value.replace(TAG_ANY, '').trim()).slice(0, 10).join('') || '미미 탐정';
    $('nickname').value = name;
    storage.set('name', name);
    return { name: name + tag, color };
  }
  function stopInput() {
    keys.clear();
    repairButtonHeld = false;
    if (socket && socket.connected) socket.emit('input', { x: 0, y: 0 });
  }
  function showPage(page, writeHash = true) {
    if (!['home', 'journal', 'guide', 'lobby'].includes(page)) page = 'home';
    currentPage = page;
    document.querySelectorAll('.page').forEach(el => el.classList.toggle('hidden', el.id !== page + '-page'));
    document.querySelectorAll('.rail-item').forEach(el => el.classList.toggle('active', el.dataset.page === page));
    $('app-shell').classList.remove('hidden');
    $('game-screen').classList.add('hidden');
    if (writeHash && page !== 'lobby') history.replaceState(null, '', page === 'home' ? location.pathname + location.search : '#' + page);
    if (page === 'journal') renderJournal();
    stopInput();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => {
    if (snapshot && snapshot.phase !== 'lobby' && snapshot.phase !== 'ended') return;
    showPage(button.dataset.page);
  }));
  window.addEventListener('hashchange', () => { if (!snapshot) showPage(location.hash.slice(1) || 'home', false); });
  $('guide-play').onclick = () => showPage('home');
  $('next-tip').onclick = () => { tipIndex = (tipIndex + 1) % tips.length; $('tip-text').textContent = tips[tipIndex]; };
  $('nickname').addEventListener('change', profile);

  function dialog(content) {
    stopInput();
    $('dialog-content').innerHTML = content;
    if (!$('common-dialog').open) $('common-dialog').showModal();
  }
  function closeDialog() { $('common-dialog').close(); }
  $('dialog-close').onclick = closeDialog;
  $('common-dialog').addEventListener('click', event => { if (event.target === $('common-dialog')) closeDialog(); });
  function openCustomize() {
    const row = (key, list) => '<div class="cz-row" data-key="' + key + '">' + list.map(o => '<button type="button" class="cz-opt' + (style[key] === o[0] ? ' on' : '') + '" data-v="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';
    dialog('<h2 class="dialog-heading">내 캐릭터 꾸미기</h2><canvas class="customize-avatar" id="custom-avatar" width="160" height="144"></canvas>' +
      '<div class="cz-label">동물 · 기본 색</div><div class="color-options">' + palette.map((c, i) => '<button class="color-swatch ' + (i === color && !style.skin ? 'selected' : '') + '" data-color="' + i + '" style="background:' + c + '" aria-label="캐릭터 색상 ' + (i + 1) + '"></button>').join('') + '</div>' +
      '<div class="cz-label">털 색 바꾸기</div><div class="cz-sw" id="skin-sw">' + SKINS.map(h => '<button type="button" class="cz-color' + (style.skin === h ? ' on' : '') + '" data-h="' + h + '" style="background:' + h + '" aria-label="털 색 ' + h + '"></button>').join('') + '<button type="button" class="cz-opt" id="skin-reset">기본</button></div>' +
      '<div class="cz-label">모자</div>' + row('hat', HATS) + '<div class="cz-label">안경</div>' + row('eyes', EYES) + '<div class="cz-label">목</div>' + row('neck', NECKS) +
      '<div class="cz-label">포인트 색 (모자 · 목)</div><div class="cz-sw" id="accent-sw">' + ACCENTS.map(h => '<button type="button" class="cz-color' + (style.accent === h ? ' on' : '') + '" data-h="' + h + '" style="background:' + h + '" aria-label="포인트 색 ' + h + '"></button>').join('') + '</div>' +
      '<p class="cz-note">친구들 화면에도 보여요! (친구도 이번 업데이트를 적용해야 해요. 닉네임은 10글자까지예요.)</p>' +
      '<button class="btn btn-primary dialog-action" id="save-character">이 친구로 할게요 ' + icon('check') + '</button>');
    const redraw = () => { drawAvatar($('custom-avatar'), color, true); drawAvatar($('profile-avatar'), color, true); };
    const syncSwatches = () => $('dialog-content').querySelectorAll('[data-color]').forEach(b => b.classList.toggle('selected', !style.skin && Number(b.dataset.color) === color));
    redraw();
    $('dialog-content').querySelectorAll('[data-color]').forEach(button => button.onclick = () => {
      color = Number(button.dataset.color); storage.set('color', color); style.skin = ''; saveStyle();
      syncSwatches(); syncSkin(); redraw(); beep('click');
    });
    const syncSkin = () => $('skin-sw').querySelectorAll('[data-h]').forEach(b => b.classList.toggle('on', b.dataset.h === style.skin));
    $('skin-sw').querySelectorAll('[data-h]').forEach(b => b.onclick = () => { style.skin = b.dataset.h; saveStyle(); syncSkin(); syncSwatches(); redraw(); beep('click'); });
    $('skin-reset').onclick = () => { style.skin = ''; saveStyle(); syncSkin(); syncSwatches(); redraw(); beep('click'); };
    $('accent-sw').querySelectorAll('[data-h]').forEach(b => b.onclick = () => { style.accent = b.dataset.h; saveStyle(); $('accent-sw').querySelectorAll('[data-h]').forEach(x => x.classList.toggle('on', x === b)); redraw(); beep('click'); });
    $('dialog-content').querySelectorAll('.cz-row').forEach(rowEl => rowEl.querySelectorAll('[data-v]').forEach(button => button.onclick = () => {
      style[rowEl.dataset.key] = button.dataset.v; saveStyle();
      rowEl.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b === button)); redraw(); beep('click');
    }));
    $('save-character').onclick = closeDialog;
  }
  $('customize-btn').onclick = openCustomize;
  function syncSound() {
    $('sound-btn').style.opacity = sound ? '1' : '.5';
    $('sound-btn').setAttribute('aria-pressed', String(sound));
    $('sound-btn').title = sound ? '효과음 끄기' : '효과음 켜기';
    storage.set('sound', sound);
  }
  $('sound-btn').onclick = () => { sound = !sound; syncSound(); beep('click'); toast(sound ? '효과음을 켰어요.' : '효과음을 껐어요.'); };
  $('settings-btn').onclick = () => {
    dialog('<div class="eyebrow">YOUR LITTLE PREFERENCES</div><h2 class="dialog-heading">편안하게 즐겨요.</h2><label class="toggle-row">작은 효과음<input id="sound-toggle" type="checkbox" ' + (sound ? 'checked' : '') + '></label><label class="toggle-row">미션 목록 표시<input id="tasks-toggle" type="checkbox" ' + (storage.get('tasks', 'true') === 'true' ? 'checked' : '') + '></label><p class="settings-note">현재 연결: ' + (socket && socket.local ? '이 기기 안에서 AI와 플레이 (오프라인)' : '현재 페이지의 Socket.IO 서버') + '<br>계정 없이 플레이하며, 게임 방은 서버 메모리에 저장돼요.<br>사용자 Render 서버의 설정은 변경하지 않았습니다.</p><button class="btn btn-primary dialog-action" id="save-settings">저장하기</button>');
    $('save-settings').onclick = () => {
      sound = $('sound-toggle').checked; syncSound();
      storage.set('tasks', $('tasks-toggle').checked);
      $('task-list').classList.toggle('hidden', !$('tasks-toggle').checked);
      closeDialog();
    };
  };
  syncSound();
  drawAvatar($('profile-avatar'), color, true);

  function renderJournal() {
    if (!window.MimiMissions || !window.MimiWorld) return;
    const rooms = window.MimiWorld.rooms;
    if ($('room-filter').options.length === 1) rooms.forEach(r => $('room-filter').add(new Option(r.name, r.id)));
    const query = $('mission-search').value.trim().toLowerCase();
    const room = $('room-filter').value;
    const missions = window.MimiMissions.filter(m => (room === 'all' || m.room === room) && (m.title + m.description).toLowerCase().includes(query));
    const symbols = ['◇', '⌘', '✦', '◈', '⌁', '⊹', '⊞', '◉'];
    $('mission-grid').innerHTML = missions.map(m => '<button class="mission-card" data-mission="' + m.id + '"><span class="mission-card-number">NO. ' + String(m.id + 1).padStart(2, '0') + '</span><span class="mission-card-icon">' + symbols[m.id % symbols.length] + '</span><strong>' + html(m.title) + '</strong><small>' + html((rooms.find(r => r.id === m.room) || {}).name || m.room) + '</small><span class="practice-label">미리 연습하기 ' + icon('arrow') + '</span></button>').join('') || '<p class="empty-message">해당하는 미션이 없어요. 다른 단서로 찾아볼까요?</p>';
    $('mission-grid').querySelectorAll('[data-mission]').forEach(button => button.onclick = () => {
      practiceOpen = true;
      window.MimiGames.open(Number(button.dataset.mission), () => { practiceOpen = false; beep('success'); toast('연습 완료! 저택에서도 멋지게 해낼 거예요.'); }, () => { practiceOpen = false; });
    });
  }
  $('mission-search').addEventListener('input', renderJournal);
  $('room-filter').addEventListener('change', renderJournal);

  function emit(event, data) {
    if (!socket || !socket.connected) { toast('서버에 연결 중이에요. 잠시만 기다려 주세요.'); return; }
    beep('click');
    socket.emit(event, data || {});
  }
  function enterAction(type, extra) {
    const data = { ...profile(), ...(extra || {}) };
    if (!socket) { pendingAction = [type, data]; toast('연결을 준비하고 있어요.'); return; }
    emit(type, data);
  }
  $('quick-btn').onclick = () => enterAction('quick');
  $('solo-btn').onclick = () => enterAction('create', { solo: true, public: false });
  $('create-btn').onclick = () => {
    dialog('<div class="eyebrow">SEND AN INVITATION</div><h2 class="dialog-heading">새로운 비밀의 시작.</h2><p class="dialog-desc">친구들에게 방 코드를 알려주세요. 최소 4명부터 플레이할 수 있으며, AI로 빈자리를 채울 수 있어요.</p>' + (socket && socket.local ? '<p class="offline-notice">오프라인 상태예요. 이 방에는 다른 기기가 접속할 수 없어요. 온라인 플레이는 게임 파일을 적용한 서버 주소에서 열어주세요.</p>' : '') + '<label class="toggle-row">빠른 게임 목록에 공개<input id="public-room" type="checkbox" checked></label><button class="btn btn-primary dialog-action" id="confirm-create">방 만들기 ' + icon('arrow') + '</button>');
    $('confirm-create').onclick = () => { const isPublic = $('public-room').checked; closeDialog(); enterAction('create', { solo: false, public: isPublic }); };
  };
  $('join-btn').onclick = () => {
    if (socket && socket.local) { toast('오프라인에서는 코드 참가를 할 수 없어요. 서버 주소에서 열어주세요.'); return; }
    dialog('<div class="eyebrow">YOU HAVE BEEN INVITED</div><h2 class="dialog-heading">초대장을 받으셨나요?</h2><p class="dialog-desc">친구와 같은 서버 주소에 접속한 뒤, 방 코드를 입력하세요.</p><label class="dialog-field" for="join-code">초대 코드</label><input class="dialog-input" id="join-code" maxlength="8" placeholder="ABCDEF" autocomplete="off" spellcheck="false"><button class="btn btn-primary dialog-action" id="confirm-join">저택에 들어가기 ' + icon('arrow') + '</button>');
    const join = () => { const code = $('join-code').value.trim().toUpperCase(); if (!code) { toast('초대 코드를 입력해 주세요.'); return; } closeDialog(); enterAction('join', { code }); };
    $('confirm-join').onclick = join;
    $('join-code').onkeydown = event => { if (event.key === 'Enter') join(); };
    $('join-code').focus();
  };
  $('add-ai').onclick = () => emit('addAI');
  $('remove-ai').onclick = () => emit('removeAI');
  $('start-btn').onclick = () => emit('start');
  function leaveRoom(notify = true) {
    stopInput();
    if (socket && notify !== false) socket.emit('leave', {});
    if (window.MimiGames) window.MimiGames.close();
    missionOpen = false; mapOpen = false; snapshot = null; lastPhase = ''; lobbySignature = ''; taskSignature = ''; meetingSignature = ''; chatSignature = '';
    if ($('common-dialog').open) closeDialog();
    $('meeting-overlay').classList.add('hidden'); $('end-overlay').classList.add('hidden');
    showPage('home');
  }
  $('leave-lobby').onclick = leaveRoom;
  $('game-leave').onclick = () => {
    dialog('<div class="eyebrow">LEAVING SO SOON?</div><h2 class="dialog-heading">저택을 떠날까요?</h2><p class="dialog-desc">진행 중인 게임을 떠나면 이번 추리에는 돌아오지 못할 수 있어요.</p><div class="dialog-choice"><button class="btn btn-outline" id="cancel-leave">계속 플레이</button><button class="btn btn-primary" id="confirm-leave">나가기</button></div>');
    $('cancel-leave').onclick = closeDialog; $('confirm-leave').onclick = () => { closeDialog(); leaveRoom(); };
  };
  $('copy-code').onclick = async () => {
    if (!snapshot) return;
    try { await navigator.clipboard.writeText(snapshot.code); toast('방 코드를 복사했어요: ' + snapshot.code); }
    catch (_) { toast('친구에게 알려주세요: ' + snapshot.code); }
  };
  $('return-lobby').onclick = () => emit('lobby');
  const endLeave = document.createElement('button');
  endLeave.className = 'text-button end-leave';
  endLeave.textContent = '방을 나가고 처음으로';
  endLeave.onclick = () => leaveRoom();
  $('return-lobby').insertAdjacentElement('afterend', endLeave);

  function renderLobby(snap) {
    if (currentPage !== 'lobby' || $('app-shell').classList.contains('hidden')) showPage('lobby', false);
    const players = snap.players || [];
    const signature = JSON.stringify([players.map(p => [p.id, p.name, p.color, p.bot]), snap.host, snap.me.id]);
    if (signature !== lobbySignature) {
      lobbySignature = signature;
      $('lobby-count').textContent = players.length + ' / 12';
      $('lobby-players').innerHTML = players.map(p => '<div class="lobby-player' + (p.id === snap.me.id ? ' me' : '') + '">' + (p.id === snap.host ? '<span class="host-badge">👑 방장</span>' : '') + '<canvas width="120" height="108" data-avatar="' + p.color + '"' + mineAttr(p) + '></canvas><i class="stand"></i><strong>' + html(p.name) + '</strong><small>' + (p.id === snap.me.id ? '나' : p.bot ? 'AI 친구' : '탐정') + '</small></div>').join('') + Array.from({ length: Math.max(0, 8 - players.length) }, () => '<div class="lobby-player lobby-empty"><span>+</span><small>빈자리</small></div>').join('');
      $('lobby-players').querySelectorAll('[data-avatar]').forEach(c => drawAvatar(c, c.dataset.avatar));
      $('mafia-count').textContent = Math.max(1, Math.floor(players.length / 4)) + '명';
      if ($('job-count')) $('job-count').textContent = players.length >= 6 ? '의사 · 경찰' : players.length >= 5 ? '의사' : '없음';
    }
    $('copy-code').textContent = snap.code;
    $('room-share-note').textContent = socket && socket.local ? '오프라인 AI 방 · 다른 기기는 접속할 수 없어요.' : '같은 서버에 접속한 친구에게 코드를 알려주세요.';
    const host = snap.host === snap.me.id;
    $('start-btn').disabled = !host || players.length < 4;
    $('add-ai').disabled = !host || players.length >= 12;
    $('remove-ai').disabled = !host || !players.some(p => p.bot);
    $('lobby-status').textContent = !host ? '방장이 저택의 문을 열기를 기다려요.' : players.length < 4 ? '4명 이상 모이면 시작할 수 있어요. AI를 초대해 보세요.' : '모두 준비되었어요. 저택의 문을 열어주세요.';
  }
  function gameUI(snap) {
    const wasHidden = $('game-screen').classList.contains('hidden');
    $('app-shell').classList.add('hidden'); $('game-screen').classList.remove('hidden');
    if (wasHidden) renderer.resize();
    const me = snap.me;
    $('game-room').textContent = 'ROOM ' + snap.code + (socket && socket.local ? ' · OFFLINE' : ' · ONLINE');
    const progress = Math.round((snap.progress || 0) * 100);
    $('progress-label').textContent = progress + '%'; $('progress-fill').style.width = progress + '%';
    $('role-label').textContent = (me.alive === false ? '영혼 · ' : '') + roleName(me);
    $('role-label').classList.toggle('mafia', me.role === 'mafia');
    $('role-label').classList.toggle('doctor', me.job === 'doctor');
    $('role-label').classList.toggle('police', me.job === 'police');
    $('ghost-label').classList.toggle('hidden', me.alive !== false);
    document.body.classList.toggle('is-ghost', me.alive === false);
    const tasks = me.tasks || []; const done = me.done || [];
    const isMafia = me.role === 'mafia', spoilable = isMafia ? (me.spoilable || []) : [];
    $('task-count').textContent = isMafia ? '완료됨 ' + spoilable.length + '개' : done.length + ' / ' + tasks.length;
    const signature = JSON.stringify([tasks, done, me.role, me.job, spoilable]);
    if (taskSignature !== signature) {
      taskSignature = signature;
      if (isMafia) {
        const places = window.MimiWorld.stations || [];
        $('task-list').innerHTML = (spoilable.length
          ? '<p class="task-sub">✔ 알곡이 끝낸 미션 · 가까이에서 G로 망치기 (나도 직접 완수해야 해요)</p>' + spoilable.map(id => {
            const mission = window.MimiMissions.find(m => m.id === id), st = places.find(s => s.id === id), room = st && window.MimiWorld.roomAt(st.x, st.y);
            return mission ? '<button type="button" class="task-item spoil" data-task-id="' + id + '"><span>' + html(mission.title) + '</span><small>' + html(room ? room.name : '') + '</small></button>' : '';
          }).join('')
          : '<p class="task-sub">아직 알곡이 끝낸 미션이 없어요. 완료된 미션이 생기면 여기와 맵에 표시돼요.</p>');
        $('task-list').querySelectorAll('[data-task-id]').forEach(item => item.addEventListener('click', () => action('spoil')));
      } else {
        const left = tasks.filter(id => !done.includes(id));
        $('task-list').innerHTML = left.map(id => {
          const mission = window.MimiMissions.find(m => m.id === id);
          if (!mission) return '';
          return '<button type="button" class="task-item" data-task-id="' + id + '"><span>' + html(mission.title) + '</span></button>';
        }).join('') + (tasks.length && !left.length ? '<p class="task-clear">모든 임무 완료! ✨</p>' : '');
        $('task-list').querySelectorAll('[data-task-id]').forEach(item => item.addEventListener('click', () => action('use')));
      }
    }
    $('task-list').classList.toggle('hidden', storage.get('tasks', 'true') !== 'true');
    const mafia = me.role === 'mafia' && me.alive !== false;
    ['kill-btn', 'vent-btn', 'sabotage-btn', 'spoil-btn'].forEach(id => $(id).classList.toggle('hidden', !mafia));
    const cooldown = Math.ceil(me.killCooldown || 0);
    $('kill-btn').disabled = cooldown > 0;
    $('kill-btn').querySelector('strong').textContent = cooldown > 0 ? cooldown + '초' : '킬';
    const spoilCd = Math.ceil(me.spoilCooldown || 0);
    $('spoil-btn').disabled = spoilCd > 0;
    $('spoil-btn').querySelector('strong').textContent = spoilCd > 0 ? spoilCd + '초' : '망치기';
    const room = window.MimiWorld.roomAt(me.x, me.y);
    $('game-location').textContent = room ? (typeof room === 'string' ? room : room.name) : (window.MimiWorld.floorOf && window.MimiWorld.floorOf(me.y) === 2 ? '2층 복도' : '저택 복도');
    $('sabotage-alert').classList.toggle('hidden', !snap.sabotage);
    if (snap.sabotage) $('sabotage-alert').textContent = snap.sabotage === 'lights' ? '정전! 전기실 패널에서 E를 눌러 복구하세요.' : '원자로 위기 · ' + Math.max(0, Math.ceil(snap.sabotageLeft || 0)) + '초 · 보일러실·작업실에서 두 명이 E / 사용 버튼을 꾹 누르세요!';
  }
  const ROLE_INTRO = {
    mafia: { icon: '🔪', name: '가라지', cls: 'mafia', lines: ['알곡들 몰래 한 명씩 탈락시키세요.', 'Q 킬 · V 벤트 · F 방해 · G 미션 망치기를 쓸 수 있어요.', '알곡이 끝낸 미션 장소에서 G를 누르면 그 미션을 다시 해야 해요.', '미션은 연기일 뿐! 들키지 마세요.'] },
    doctor: { icon: '💊', name: '의사', cls: 'doctor', lines: ['당신은 알곡 편이에요. 미션을 완수하세요.', '투표 때 한 명을 [살리기]로 보호해요.', '살린 친구는 다음 회의 전까지 가라지가 공격해도 한 번은 죽지 않아요.'] },
    police: { icon: '🔍', name: '경찰', cls: 'police', lines: ['당신은 알곡 편이에요. 미션을 완수하세요.', '투표 때 한 명을 [조사]하면 그 사람이 가라지인지 정확히 알 수 있어요. (한 게임에 2번)', '결과는 나만 볼 수 있어요. 친구들을 설득할 때는 정체가 드러나지 않게 조심하세요.'] },
    citizen: { icon: '🧑', name: '알곡', cls: 'citizen', lines: ['저택의 미션 12개를 완수하세요.', '수상한 친구를 보면 신고하고 투표해요.', '가라지를 모두 찾아내면 승리!'] }
  };
  let roleTimer = 0;
  const roleOpen = () => !$('role-overlay').classList.contains('hidden');
  function hideRoleIntro() { clearInterval(roleTimer); $('role-overlay').classList.add('hidden'); }
  function showRoleIntro(snap) {
    const me = snap.me, key = me.role === 'mafia' ? 'mafia' : me.job || 'citizen', info = ROLE_INTRO[key];
    const mates = me.role === 'mafia' ? snap.players.filter(p => p.role === 'mafia' && p.id !== me.id).map(p => html(p.name)) : [];
    let left = 10;
    $('role-overlay').innerHTML = '<section class="role-card ' + info.cls + '"><div class="role-small">당신의 역할은</div><div class="role-icon">' + info.icon + '</div><h2 class="role-name">' + info.name + '</h2>' +
      '<ul class="role-lines">' + info.lines.map(l => '<li>' + l + '</li>').join('') + '</ul>' +
      (mates.length ? '<p class="role-mates">🤝 동료 가라지: <b>' + mates.join(', ') + '</b></p>' : '') +
      '<button type="button" class="b role-ok" id="role-ok">확인했어요 <small>(<span id="role-left">' + left + '</span>초)</small></button></section>';
    $('role-overlay').classList.remove('hidden');
    stopInput();
    $('role-ok').onclick = hideRoleIntro; $('role-ok').focus();
    clearInterval(roleTimer);
    roleTimer = setInterval(() => { left -= 1; const el = $('role-left'); if (el) el.textContent = left; if (left <= 0) hideRoleIntro(); }, 1000);
  }
  // 안내창 아무 곳이나 눌러도 닫혀요 (터치 화면에서 바로 이동 버튼을 쓸 수 있게).
  $('role-overlay').addEventListener('pointerdown', () => { if (roleOpen()) hideRoleIntro(); });
  function castVote(target) { emit('vote', { target }); }
  function renderMeeting(snap) {
    const active = snap.phase === 'discussion' || snap.phase === 'voting';
    $('meeting-overlay').classList.toggle('hidden', !active);
    if (!active || !snap.meeting) return;
    const meeting = snap.meeting;
    $('meeting-title').textContent = snap.phase === 'voting' ? '🗳️ 투표 · 누가 수상한가요?' : '💬 긴급회의 · 토론';
    $('meeting-timer').textContent = Math.max(0, Math.ceil(meeting.remaining || 0));
    $('meeting-reason').textContent = meeting.reason || '저택에 숨은 가라지를 찾아주세요.';
    const votes = meeting.votes || {};
    const voted = votes[snap.me.id];
    const job = snap.me.job || null, alive = snap.me.alive !== false, myPick = snap.me.pick || null, hint = snap.me.hint || null;
    const policeLeft = Math.max(0, 2 - (Array.isArray(snap.me.hintLog) ? snap.me.hintLog.length : 0));
    const canAbility = snap.phase === 'voting' && alive && !!job && !myPick && !(job === 'police' && policeLeft <= 0);
    const abilityTip = job === 'doctor' ? '💊 살리고 싶은 친구 아래 [살리기]를 눌러요.' : '🔍 조사하고 싶은 친구 아래 [조사]를 눌러요.';
    $('vote-help').textContent = !alive ? '영혼 채팅은 영혼 친구들에게만 보여요.' : snap.phase === 'discussion' ? (job ? '25초간 단서를 나눠요. 투표 때 능력도 쓸 수 있어요.' : '25초간 단서를 나누고, 이어서 투표해요.') : voted ? '투표를 마쳤어요. 다른 친구들을 기다려요.' : '의심스러운 친구를 눌러 투표하거나 기권하세요.' + (canAbility ? ' ' + abilityTip : '');
    $('skip-vote').disabled = snap.phase !== 'voting' || !alive || !!voted;
    const pickedPlayer = myPick ? snap.players.find(p => p.id === myPick) : null;
    const box = $('ability-box') || document.createElement('div');
    const hintLog = Array.isArray(snap.me.hintLog) ? snap.me.hintLog : [];
    if (alive && job && (snap.phase === 'voting' || (job === 'police' && hintLog.length))) {
      const toneIcon = { warn: '⚠️', calm: '🍀', unsure: '❔' };
      box.className = 'ability-box ' + job;
      if (job === 'doctor') {
        box.innerHTML = '<b>💊 의사</b><span>' + (pickedPlayer ? html(pickedPlayer.name) + ' 님을 보호해요. 다음 회의 전까지 가라지의 공격을 한 번 막아줘요.' : '살리고 싶은 친구 아래 [💊 살리기]를 눌러 보호할 사람을 정해요. 안 정해도 투표는 할 수 있어요.') + '</span>';
      } else {
        const current = pickedPlayer && hint
          ? '<div class="hint-now">' + (toneIcon[hint.tone] || '❔') + ' ' + html(hint.text) + '</div>'
          : '<div class="hint-now">' + (policeLeft <= 0 ? '조사 기회를 모두 사용했어요. 아래 기록으로 추리하세요.' : snap.phase === 'voting' ? '조사하고 싶은 친구 아래 [조사]를 눌러 가라지인지 확인하세요. (투표만 해도 기회는 줄지 않아요)' : '투표 시간에 [조사]로 한 명을 확인할 수 있어요. 아래는 지난 조사 기록이에요.') + '</div>';
        const past = hintLog.slice().reverse().filter((h, i) => !(i === 0 && pickedPlayer && hint && h.target === hint.target && h.text === hint.text)).slice(0, 5)
          .map(h => '<li>' + (toneIcon[h.tone] || '❔') + ' ' + html(h.text) + '</li>').join('');
        box.innerHTML = '<b>🔍 경찰 · 남은 조사 ' + policeLeft + '/2</b><div class="hint-wrap">' + current + (past ? '<ul class="hint-log"><li class="hint-title">📒 조사 기록</li>' + past + '</ul>' : '') + '</div>';
      }
    } else { box.className = 'ability-box hidden'; box.innerHTML = ''; }
    const signature = JSON.stringify([snap.phase, snap.players.map(p => [p.id, p.name, p.color, p.alive]), voted, votes, canAbility, myPick]);
    if (signature !== meetingSignature) {
      meetingSignature = signature;
      const blocked = p => snap.phase !== 'voting' || !alive || p.alive === false || !!voted;
      const abilityLabel = job === 'doctor' ? '💊 살리기' : '🔍 조사';
      $('vote-players').innerHTML = snap.players.map(p => {
        const status = p.alive === false ? '탈락 👻' : myPick === p.id ? (job === 'doctor' ? '보호 대상 💊' : '조사 대상 🔍') : voted === p.id ? '나의 선택 ✅' : snap.phase === 'voting' && votes[p.id] !== undefined ? '투표함' : p.id === snap.me.id ? '나' : '추리 중';
        const ability = canAbility && p.alive !== false && !(job === 'police' && p.id === snap.me.id) ? '<button type="button" class="vp-ability ' + job + '" data-pick="' + html(p.id) + '">' + abilityLabel + '</button>' : '';
        return '<div class="vp-wrap"><button type="button" class="vote-player ' + (p.alive === false ? 'dead' : '') + (voted === p.id ? ' chosen' : '') + (myPick === p.id ? ' picked' : '') + '" data-vote="' + html(p.id) + '" ' + (blocked(p) ? 'disabled' : '') + '><canvas width="100" height="90" data-avatar="' + p.color + '"' + mineAttr(p) + '></canvas><span><strong>' + html(p.name) + '</strong><small>' + status + '</small></span></button>' + ability + '</div>';
      }).join('');
      $('vote-players').querySelectorAll('[data-avatar]').forEach(cv => drawAvatar(cv, cv.dataset.avatar));
      $('vote-players').querySelectorAll('[data-vote]').forEach(b => b.onclick = () => castVote(b.dataset.vote));
      $('vote-players').querySelectorAll('[data-pick]').forEach(b => b.onclick = () => emit('pick', { target: b.dataset.pick }));
    }
    const messages = meeting.messages || [];
    const nextChatSignature = JSON.stringify(messages);
    if (nextChatSignature !== chatSignature) {
      chatSignature = nextChatSignature;
      const box = $('chat-messages'); const bottom = box.scrollHeight - box.scrollTop - box.clientHeight < 50;
      box.innerHTML = messages.map(m => '<div class="chat-line ' + (m.ghost ? 'ghost' : '') + '"><b>' + html(m.name) + (m.ghost ? ' · 영혼' : '') + '</b>' + html(m.ghost ? String(m.text).replace(/유령/g, '영혼') : m.text) + '</div>').join('');
      if (bottom) box.scrollTop = box.scrollHeight;
    }
    $('chat-input').placeholder = snap.me.alive === false ? '영혼 친구들과 이야기해요' : '어디에서 누구를 봤나요?';
  }
  $('chat-form').onsubmit = event => {
    event.preventDefault(); const text = $('chat-input').value.trim();
    if (text) { emit('chat', { text }); $('chat-input').value = ''; }
  };
  $('skip-vote').onclick = () => castVote('skip');
  function renderEnded(snap) {
    $('end-overlay').classList.remove('hidden');
    $('winner-title').textContent = snap.winner === 'mafia' ? '가라지의 승리!' : '알곡의 승리!';
    $('winner-desc').textContent = snap.winner === 'mafia' ? '마지막까지 숨겨진 비밀. 다음에는 알아챌 수 있을까요?' : '작은 단서들이 모여, 저택의 비밀을 밝혀냈어요.';
    $('reveal-players').innerHTML = snap.players.map(p => '<div class="reveal-player"><canvas width="120" height="108" data-avatar="' + p.color + '"' + mineAttr(p) + '></canvas><b>' + html(p.name) + '</b><small class="' + (p.role === 'mafia' ? 'mafia' : p.job || '') + '">' + roleName(p) + '</small></div>').join('');
    $('reveal-players').querySelectorAll('[data-avatar]').forEach(c => drawAvatar(c, c.dataset.avatar));
  }
  function handleSnapshot(snap) {
    if (!snap || !snap.me) return;
    snap = cleanSnap(snap);
    if (snapshot && snapshot.code === snap.code && snap.seq && snapshot.seq && snap.seq < snapshot.seq) return;
    const previousPhase = lastPhase;
    snapshot = snap;
    lastPhase = snap.phase;
    // 회의 채팅창 등에 포커스가 남아 있으면 WASD가 먹히지 않아서, 게임이 시작·재개될 때 포커스를 풀어요.
    if (snap.phase === 'playing' && previousPhase !== 'playing' && document.activeElement && document.activeElement !== document.body && document.activeElement.blur) document.activeElement.blur();
    if (snap.phase === 'lobby') {
      $('end-overlay').classList.add('hidden'); $('meeting-overlay').classList.add('hidden'); renderLobby(snap);
    } else {
      // 게임 중에는 HUD를 초당 10번 정도만 갱신해서 DOM 작업이 움직임을 방해하지 않게 해요.
      const uiNow = performance.now();
      if (!(snap.phase === 'playing' && previousPhase === 'playing' && uiNow - lastUiAt < 100)) { lastUiAt = uiNow; gameUI(snap); renderMeeting(snap); }
      if (snap.phase === 'ended' && previousPhase !== 'ended') { hideRoleIntro(); stopInput(); window.MimiGames.close(); missionOpen = false; renderEnded(snap); beep('success'); }
      if (snap.phase === 'ended') {
        const host = snap.host === snap.me.id;
        $('return-lobby').disabled = !host;
        $('return-lobby').textContent = host ? '대기실로 돌아가기' : '방장이 다음 게임을 준비하고 있어요';
      }
      if (snap.phase === 'playing' && previousPhase === 'lobby') {
        taskSignature = ''; renderer.resize(); beep('success');
        showRoleIntro(snap);
      }
      if (['discussion', 'voting'].includes(snap.phase) && previousPhase === 'playing') { hideRoleIntro(); stopInput(); window.MimiGames.close(); missionOpen = false; beep('alert'); }
    }
  }

  function bindSocket(transport) {
    socket = transport;
    socket.on('connect', () => {
      $('connection-tag').innerHTML = '<i></i>' + (socket.local ? '오프라인 · AI 모드' : '온라인 서버 연결됨');
      socket.emit('hello', { token: tabStorage.get(), ...profile() });
      if (pendingAction) { const [e, d] = pendingAction; pendingAction = null; setTimeout(() => emit(e, d), 80); }
    });
    socket.on('welcome', data => {
      if (data && data.token) tabStorage.set(data.token);
      if (data && data.room === null && snapshot) {
        leaveRoom(false);
        toast('이전 방을 복구할 수 없어요. 새 방에서 다시 시작해 주세요.');
      }
    });
    socket.on('snap', handleSnapshot);
    socket.on('died', data => showDeath(data && data.cause));
    socket.on('notice', message => { const note = typeof message === 'string' ? message : message.text || '저택에서 새로운 소식이 왔어요.'; toast(note.replace(/유령/g, '영혼')); });
    socket.on('errorMsg', message => toast(typeof message === 'string' ? message : message.text || '요청을 처리하지 못했어요.'));
    socket.on('mission', data => {
      if (!snapshot || snapshot.phase !== 'playing' || missionOpen) return;
      const id = typeof data === 'number' ? data : data.id;
      missionOpen = true; stopInput();
      const opened = window.MimiGames && window.MimiGames.open(id, () => {
        missionOpen = false; emit('missionDone', { id }); beep('success'); toast(snapshot && snapshot.me && snapshot.me.role === 'mafia' ? '미션 수행 완료!' : '미션 완료! 한 걸음 더 가까워졌어요.');
      }, () => { missionOpen = false; });
      if (!opened) { missionOpen = false; toast('미니게임을 불러오지 못했어요. 다시 가까이에서 눌러 주세요.'); }
    });
    socket.on('disconnect', () => {
      stopInput(); $('connection-tag').innerHTML = '<i style="background:#bd8561"></i>다시 연결 중';
      if (snapshot) toast('연결이 끊겼어요. 같은 자리로 다시 연결하고 있어요.');
    });
  }
  function startLocal() {
    if (socket && socket.connected) return;
    if (socket) socket.disconnect();
    bindSocket(window.createMimiLocalSocket());
  }
  function connect() {
    if (location.protocol === 'file:') { startLocal(); return; }
    const script = document.createElement('script'); script.src = '/socket.io/socket.io.js';
    script.onerror = startLocal;
    script.onload = () => {
      if (!window.io) { startLocal(); return; }
      const transport = window.io({ timeout: 4000, reconnection: true, reconnectionDelay: 800, reconnectionDelayMax: 4000, transports: ['websocket', 'polling'] });
      bindSocket(transport);
      let initial = true;
      transport.on('connect', () => { initial = false; });
      transport.on('connect_error', () => { if (initial && !snapshot) { initial = false; transport.disconnect(); startLocal(); } });
    };
    document.head.appendChild(script);
  }

  let deathTimer = 0;
  function showDeath(cause) {
    let box = document.getElementById('death-overlay');
    if (!box) { box = document.createElement('div'); box.id = 'death-overlay'; box.setAttribute('role', 'alert'); document.body.appendChild(box); }
    const killed = cause !== 'vote';
    box.innerHTML = '<div class="death-card"><span class="death-icon">💀</span><h2>' + (killed ? '당신은 탈락했어요!' : '당신은 추방되었어요!') + '</h2><p>' +
      (killed ? '가라지에게 당했어요.' : '투표 결과 추방되었어요.') + '<br>이제 영혼이에요. 벽을 통과하며 미션을 계속해 친구들을 도와주세요.</p></div>';
    box.className = 'show';
    try { beep('alert'); } catch (_) {}
    clearTimeout(deathTimer);
    deathTimer = setTimeout(() => { box.className = ''; }, 3800);
  }
  function action(event) {
    if (!snapshot || snapshot.phase !== 'playing' || missionOpen || roleOpen() || $('common-dialog').open) return;
    if (event === 'sabotage') {
      dialog('<div class="eyebrow">A LITTLE CHAOS</div><h2 class="dialog-heading">어떤 비밀을 꾸밀까요?</h2><p class="dialog-desc">알곡의 시선을 다른 곳으로 돌려보세요.</p><div class="dialog-choice"><button class="btn btn-outline" id="lights-sabotage">정전</button><button class="btn btn-primary" id="reactor-sabotage">원자로 위기</button></div>');
      $('lights-sabotage').onclick = () => { closeDialog(); emit('sabotage', { type: 'lights' }); };
      $('reactor-sabotage').onclick = () => { closeDialog(); emit('sabotage', { type: 'reactor' }); };
      return;
    }
    emit(event);
  }
  function toggleMap() { if (snapshot && snapshot.phase === 'playing') { mapOpen = !mapOpen; stopInput(); } }
  $('map-btn').onclick = toggleMap;
  $('use-btn').onclick = () => action('use'); $('kill-btn').onclick = () => action('kill'); $('report-btn').onclick = () => action('report'); $('vent-btn').onclick = () => action('vent'); $('sabotage-btn').onclick = () => action('sabotage'); $('spoil-btn').onclick = () => action('spoil');
  $('use-btn').addEventListener('pointerdown', event => {
    repairButtonHeld = true;
    if (event.pointerId !== undefined) $('use-btn').setPointerCapture(event.pointerId);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(event => $('use-btn').addEventListener(event, () => { repairButtonHeld = false; }));
  // 한글 입력 상태에서도 E/WASD가 동작하도록 물리 키(event.code) 기준으로 키 이름을 만들어요.
  function keyOf(event) {
    const code = event.code || '';
    if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
    if (code === 'Space') return ' ';
    if (code === 'Escape') return 'escape';
    if (code === 'Enter' || code === 'NumpadEnter') return 'enter';
    if (/^Arrow(Up|Down|Left|Right)$/.test(code)) return code.toLowerCase();
    return String(event.key || '').toLowerCase();
  }
  const moveKeys = ['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'];
  const keyActions = { e: 'use', ' ': 'use', q: 'kill', r: 'report', v: 'vent', f: 'sabotage', g: 'spoil' };
  document.addEventListener('keydown', event => {
    const key = keyOf(event);
    if (roleOpen()) {
      if (['enter', ' ', 'e', 'escape'].includes(key)) { event.preventDefault(); hideRoleIntro(); return; }
      // 역할 안내창이 떠 있어도 이동 키(WASD/방향키)를 누르면 안내를 닫고 바로 움직여요.
      if (!moveKeys.includes(key)) return;
      event.preventDefault(); hideRoleIntro();
    }
    if (['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName) || missionOpen || practiceOpen || $('common-dialog').open) return;
    if (!snapshot || snapshot.phase !== 'playing') return;
    if (moveKeys.includes(key) || keyActions[key] || key === 'm') event.preventDefault();
    if (moveKeys.includes(key) && !mapOpen) keys.add(key);
    if ((key === 'e' || key === ' ') && snapshot.sabotage) keys.add(key);
    if (event.repeat) return;
    if (key === 'm') toggleMap();
    else if (keyActions[key]) action(keyActions[key]);
    else if (key === 'escape' && mapOpen) mapOpen = false;
  });
  document.addEventListener('keyup', event => keys.delete(keyOf(event)));
  // 터치 화면용 방향 버튼: 키보드 WASD와 똑같이 처리해요.
  (function bindDpad() {
    const dpad = $('mobile-dpad');
    if (!dpad) return;
    const dirKey = { up: 'w', down: 's', left: 'a', right: 'd' };
    dpad.querySelectorAll('button[data-dir]').forEach(btn => {
      const key = dirKey[btn.dataset.dir];
      const release = () => keys.delete(key);
      btn.addEventListener('pointerdown', event => {
        event.preventDefault();
        if (btn.setPointerCapture && event.pointerId !== undefined) { try { btn.setPointerCapture(event.pointerId); } catch (_) { /* optional */ } }
        if (roleOpen()) hideRoleIntro();
        if (!snapshot || snapshot.phase !== 'playing' || missionOpen || practiceOpen || mapOpen || $('common-dialog').open) return;
        keys.add(key);
      });
      ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(name => btn.addEventListener(name, release));
      btn.addEventListener('contextmenu', event => event.preventDefault());
    });
  })();
  window.addEventListener('blur', stopInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopInput(); });
  let lastCanvasUse = 0;
  function canvasPoint(event) {
    const canvas = $('game-canvas'), rect = canvas.getBoundingClientRect();
    const sx = (event.clientX - rect.left) * (canvas.width / (rect.width || 1));
    const sy = (event.clientY - rect.top) * (canvas.height / (rect.height || 1));
    const offset = renderer && renderer._screenOffset ? renderer._screenOffset : { x: canvas.width / 2, y: canvas.height / 2 };
    const zoom = renderer && renderer.zoom ? renderer.zoom : 1;
    return { x: (sx - offset.x) / zoom, y: (sy - offset.y) / zoom };
  }
  $('game-canvas').addEventListener('click', event => {
    if (!snapshot || snapshot.phase !== 'playing' || missionOpen || mapOpen || roleOpen() || $('common-dialog').open || Date.now() - lastCanvasUse < 350) return;
    const me = snapshot.me, point = canvasPoint(event);
    if (!me || me.alive === false) return;
    const world = window.MimiWorld || {}, stations = Array.isArray(world.stations) ? world.stations : [];
    const allowed = me.role === 'mafia' ? stations : stations.filter(s => (me.tasks || []).map(String).includes(String(s.id)) && !(me.done || []).map(String).includes(String(s.id)));
    // Do not require a pixel-perfect click on the prop. The server remains authoritative,
    // while a click anywhere on the nearby task area behaves like the Among Us use button.
    const clicked = allowed.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    const systems = world.systems || {};
    const panel = (snapshot.sabotage === 'lights' && systems.lights ? [systems.lights] : snapshot.sabotage === 'reactor' ? (systems.reactor || []) : []).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
    if ((clicked && Math.hypot(clicked.x - me.x, clicked.y - me.y) <= 130) || (panel && Math.hypot(panel.x - me.x, panel.y - me.y) <= 130)) {
      lastCanvasUse = Date.now();
      action('use');
    }
  });
  // Inputs are sent at a steady 30Hz; render-side anticipation masks network quantization.
  let lastInput = '', lastInputAt = 0;
  setInterval(() => {
    // 미니게임 창이 이미 닫혔는데 상태값만 남아 있으면 이동이 막히므로 풀어줘요.
    if ((missionOpen || practiceOpen) && !document.querySelector('.mmg')) { missionOpen = false; practiceOpen = false; }
    if (!snapshot || snapshot.phase !== 'playing' || !socket || !socket.connected) return;
    if (snapshot.sabotage && snapshot.me.alive !== false && !missionOpen && !$('common-dialog').open && !mapOpen && (repairButtonHeld || keys.has('e') || keys.has(' ')) && Date.now() - lastRepairUse > 400) {
      const systems = window.MimiWorld.systems;
      const panels = snapshot.sabotage === 'lights' ? [systems.lights] : systems.reactor;
      if (panels.some(p => Math.hypot(p.x - snapshot.me.x, p.y - snapshot.me.y) <= 100)) {
        socket.emit('use', {});
        lastRepairUse = Date.now();
      }
    }
    let x = 0; let y = 0;
    if (!missionOpen && !$('common-dialog').open && !mapOpen) {
      x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    }
    const signature = x + ':' + y;
    // 방향이 바뀔 때만 보내고, 누르고 있는 동안은 0.12초마다 한 번씩만 보내요(서버는 0.9초 안에 입력이 오면 계속 이동시켜요).
    const sentAt = Date.now();
    if (signature !== lastInput || ((x || y) && sentAt - lastInputAt >= 120)) { socket.emit('input', { x, y }); lastInput = signature; lastInputAt = sentAt; }
  }, 32);
  renderer = new window.MimiRenderer($('game-canvas'));
  window.addEventListener('resize', () => renderer.resize());
  // 내 캐릭터는 서버 응답을 기다리지 않고 매 프레임 바로 움직여요(서버와 같은 속도·충돌 규칙).
  // 서버 위치와 크게 어긋날 때만(순간이동, 환풍구, 회의 등) 맞춰 줘서 끊김과 되감김이 없어요.
  const pred = { x: 0, y: 0, id: null, ready: false, stairUntil: 0, holdUntil: 0, errSince: 0 };
  function predictSelf(dt, drawSnap) {
    const me = snapshot.me, world = window.MimiWorld, nowMs = Date.now();
    if (!pred.ready || pred.id !== me.id) { pred.x = me.x; pred.y = me.y; pred.id = me.id; pred.ready = true; }
    const blocked = snapshot.phase !== 'playing' || missionOpen || mapOpen || roleOpen() || $('common-dialog').open;
    const ghost = me.alive === false;
    let ix = 0, iy = 0;
    if (!blocked) {
      ix = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
      iy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    }
    const moving = !!(ix || iy);
    if (blocked) { pred.x = me.x; pred.y = me.y; pred.errSince = 0; }
    else {
      if (moving) {
        const len = Math.hypot(ix, iy), speed = ghost ? 225 : 195;
        const dx = ix / len * speed * dt, dy = iy / len * speed * dt;
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
        for (let i = 0; i < steps; i += 1) {
          if (world.walkable(pred.x + dx / steps, pred.y, ghost)) pred.x += dx / steps;
          if (world.walkable(pred.x, pred.y + dy / steps, ghost)) pred.y += dy / steps;
        }
        if (!ghost && nowMs >= pred.stairUntil) {
          const hit = world.stairAt(pred.x, pred.y);
          if (hit) { pred.x = hit.to.x; pred.y = hit.to.y; pred.stairUntil = nowMs + 200; pred.holdUntil = nowMs + 600; }
        }
      }
      if (nowMs >= pred.holdUntil) {
        const err = Math.hypot(me.x - pred.x, me.y - pred.y);
        if (err > 120) { pred.x = me.x; pred.y = me.y; pred.errSince = 0; }
        else if (moving) {
          if (err > 70) { const k = 1 - Math.exp(-dt / .3); pred.x += (me.x - pred.x) * k; pred.y += (me.y - pred.y) * k; }
          pred.errSince = 0;
        } else if (err > 4) {
          // 멈춘 직후에는 서버가 따라잡을 시간을 주고, 0.4초 넘게 어긋나 있으면 부드럽게 맞춰요.
          if (!pred.errSince) pred.errSince = nowMs;
          if (nowMs - pred.errSince > 400) { const k = 1 - Math.exp(-dt / .1); pred.x += (me.x - pred.x) * k; pred.y += (me.y - pred.y) * k; }
        } else pred.errSince = 0;
      }
    }
    drawSnap.me.x = pred.x; drawSnap.me.y = pred.y;
  }
  // F2 키: 이동 문제 진단 표시 (키 입력, 막힘 상태, 서버/내 위치, FPS)
  let dbgBox = null, dbgTimer = 0, dbgFrames = 0, dbgLast = performance.now(), dbgFps = 0;
  document.addEventListener('keydown', event => {
    if (event.key !== 'F2') return;
    event.preventDefault();
    if (dbgBox) { dbgBox.remove(); dbgBox = null; clearInterval(dbgTimer); return; }
    dbgBox = document.createElement('pre');
    dbgBox.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;margin:0;padding:8px 10px;background:rgba(0,0,0,.8);color:#9f9;font:12px/1.5 monospace;pointer-events:none;white-space:pre';
    document.body.appendChild(dbgBox);
    dbgTimer = setInterval(() => {
      const t = performance.now(); dbgFps = Math.round(dbgFrames * 1000 / (t - dbgLast)); dbgFrames = 0; dbgLast = t;
      const s = snapshot, me = s && s.me;
      dbgBox.textContent = [
        'mode    : ' + (socket ? (socket.local ? 'OFFLINE' : 'ONLINE') + (socket.connected ? ' connected' : ' DISCONNECTED') : 'no socket'),
        'phase   : ' + (s ? s.phase : '-') + '  seq ' + (s ? s.seq : '-'),
        'keys    : [' + [...keys].join(',') + ']',
        'blocked : mission=' + missionOpen + ' map=' + mapOpen + ' role=' + roleOpen() + ' dialog=' + $('common-dialog').open + ' practice=' + practiceOpen,
        'server  : ' + (me ? Math.round(me.x) + ', ' + Math.round(me.y) : '-') + (me && me.alive === false ? ' (ghost)' : ''),
        'predict : ' + Math.round(pred.x) + ', ' + Math.round(pred.y),
        'focus   : ' + (document.activeElement ? document.activeElement.tagName : '-'),
        'fps     : ' + dbgFps
      ].join('\n');
    }, 200);
  });
  function frame(time) {
    dbgFrames += 1;
    if (snapshot && !$('game-screen').classList.contains('hidden')) {
      const dt = Math.min(.06, (time - frameTime) / 1000 || 0);
      const drawSnap = { ...snapshot, me: { ...snapshot.me } };
      predictSelf(dt, drawSnap);
      renderer.draw(drawSnap, { map: mapOpen, dt });
    }
    frameTime = time; requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  showPage(location.hash.slice(1) || 'home', false);
  connect();
})();
