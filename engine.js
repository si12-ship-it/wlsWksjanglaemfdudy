/* MIMI MAFIA authoritative rules. No DOM or Socket.IO implementation dependency. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./world.js'), function () {
      // missions.js may be delivered after this module has been required.
      try { return require('./missions.js'); } catch (error) {
        if (error.code === 'MODULE_NOT_FOUND' && /missions\.js/.test(error.message)) return null;
        throw error;
      }
    }, require('crypto'));
  } else {
    root.MimiEngine = factory(root.MimiWorld, function () { return root.MimiMissions || null; }, null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (World, loadMissions, nodeCrypto) {
  'use strict';

  var C = Object.freeze({
    TICK_MS: 40, MIN_PLAYERS: 4, MAX_PLAYERS: 12, MAX_ROOMS: 64,
    MAX_SESSIONS: 2048, MAX_MESSAGES: 48, TASKS: 12, TASK_MIN_MS: 700,
    TASK_MAX_MS: 180000, SPEED: 195, GHOST_SPEED: 225, VISION: 320,
    MAFIA_VISION: 400, LIGHT_VISION: 115, USE_RANGE: 100, REPORT_RANGE: 115, KILL_RANGE: 82,
    KILL_MS: 35000, SPOIL_MS: 10000, POLICE_USES: 2, DISCUSSION_MS: 25000, VOTE_MS: 25000,
    SABOTAGE_MS: 45000, REACTOR_MS: 25000, PANEL_LATCH_MS: 1800,
    VENT_MS: 3000, DISCONNECT_MS: 15000, EMPTY_MS: 120000,
    SESSION_MS: 600000, INPUT_STALE_MS: 900, GRID: 40
  });
  var BOT_NAMES = ['토리', '모카', '밤비', '루루', '코코', '보리', '누리', '두부', '소미', '라떼', '구름'];
  // 경찰 힌트: 정답을 알려 주지 않고 분위기만 전해요. (정확 55% / 애매 25% / 빗나감 20%)
  var HINT_TRUE = 0.55, HINT_UNSURE = 0.80;
  var HINTS = {
    warn: ['그 친구에게서 어딘가 서늘한 기운이 느껴져요.', '발소리가 유난히 조용했다는 소문이 있어요.', '미션을 하는 모습이 어딘가 연기처럼 보였어요.', '눈이 마주치면 자꾸 시선을 피하는 것 같아요.', '손끝에 낯선 그림자가 스친 듯해요.'],
    calm: ['그 친구의 행동에서는 이상한 점을 찾지 못했어요.', '미션에 집중하는 모습이 자연스러워 보였어요.', '떳떳한 눈빛이었어요. 숨기는 건 없어 보여요.', '주변 친구들을 챙기던 흔적이 있어요.', '발걸음이 가볍고 솔직했어요.'],
    unsure: ['단서가 엇갈려요. 조금 더 지켜봐야겠어요.', '뭔가 있는 듯도 하고, 없는 듯도 해요.', '애매한 흔적만 남아 있어요.', '아직은 확신할 수 없는 단서예요.']
  };
  var CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function object(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {}; }
  function cleanName(value) {
    if (typeof value !== 'string') return '미미';
    return Array.from(value.slice(0, 64).replace(/[\u0000-\u001f\u007f-\u009f<>\u202a-\u202e\u2066-\u2069]/g, '').trim()).slice(0, 12).join('') || '미미';
  }
  function cleanColor(value) { return Number.isInteger(value) && value >= 0 && value < 12 ? value : 0; }
  function randomHex(bytes) {
    if (nodeCrypto) return nodeCrypto.randomBytes(bytes).toString('hex');
    var data = new Uint8Array(bytes);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(data);
    else for (var i = 0; i < bytes; i += 1) data[i] = Math.floor(Math.random() * 256);
    return Array.from(data, function (n) { return n.toString(16).padStart(2, '0'); }).join('');
  }
  function shuffled(values, random) {
    var result = values.slice();
    for (var i = result.length - 1; i > 0; i -= 1) {
      var j = Math.floor(random() * (i + 1));
      var temp = result[i]; result[i] = result[j]; result[j] = temp;
    }
    return result;
  }
  function lineClear(a, b) {
    var steps = Math.max(1, Math.ceil(distance(a, b) / 14));
    for (var i = 1; i < steps; i += 1) {
      var t = i / steps;
      if (!World.pointWalkable(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
    }
    return true;
  }

  // 시야 판정: 가구나 문턱 모서리에 가려지지 않고, 저택의 벽(바닥이 아닌 곳)만 시야를 막아요.
  function sightClear(a, b) {
    var steps = Math.max(1, Math.ceil(distance(a, b) / 14)), pad = 16;
    for (var i = 1; i < steps; i += 1) {
      var t = i / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      if (!World.floorAt(x, y) && !World.floorAt(x + pad, y) && !World.floorAt(x - pad, y) && !World.floorAt(x, y + pad) && !World.floorAt(x, y - pad)) return false;
    }
    return true;
  }

  // 봇은 우연히 계단 칸을 밟아 다른 층으로 끌려가지 않도록, 길찾기에서 계단 칸을 피해요.
  function onStair(x, y, pad) {
    for (var i = 0; i < World.stairs.length; i += 1) {
      var ends = [World.stairs[i].low, World.stairs[i].high];
      for (var j = 0; j < 2; j += 1) {
        var r = ends[j];
        if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad) return true;
      }
    }
    return false;
  }
  function routeClear(a, b) {
    var steps = Math.max(1, Math.ceil(distance(a, b) / 8));
    for (var i = 0; i <= steps; i += 1) {
      var t = i / steps, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      if (!World.walkable(x, y) || onStair(x, y, World.playerRadius)) return false;
    }
    return true;
  }

  // A small precomputed grid is shared across rooms; individual BFS paths are
  // bounded by this grid's 2,580 cells. No unbounded recursive pathfinding.
  var nav = null;
  function navigation() {
    if (nav) return nav;
    var cols = Math.ceil(World.width / C.GRID);
    var rows = Math.ceil(World.height / C.GRID);
    var cells = new Uint8Array(cols * rows);
    for (var y = 0; y < rows; y += 1) {
      for (var x = 0; x < cols; x += 1) cells[y * cols + x] = World.walkable(x * C.GRID + C.GRID / 2, y * C.GRID + C.GRID / 2) ? 1 : 0;
    }
    var grid = { cols: cols, rows: rows, cells: cells, edges: new Uint8Array(cells.length) };
    // 층마다 출발점이 하나씩 필요해요: 1층은 스폰, 2층은 각 계단의 2층 도착 지점.
    var origins = [{ point: World.spawn, index: -1, closest: Infinity }];
    (World.stairs || []).forEach(function (st) { origins.push({ point: st.high.arrive, index: -1, closest: Infinity }); });
    for (var i = 0; i < cells.length; i += 1) {
      if (!cells[i]) continue;
      var point = nodePoint(i, grid);
      origins.forEach(function (o) {
        var d = distance(point, o.point);
        if (d < o.closest && routeClear(o.point, point)) { o.index = i; o.closest = d; }
      });
      if (i % cols + 1 < cols && cells[i + 1] && routeClear(point, nodePoint(i + 1, grid))) {
        grid.edges[i] |= 2; grid.edges[i + 1] |= 1;
      }
      if (i + cols < cells.length && cells[i + cols] && routeClear(point, nodePoint(i + cols, grid))) {
        grid.edges[i] |= 8; grid.edges[i + cols] |= 4;
      }
    }
    // Furniture can leave a valid grid point in a tiny corner pocket even
    // though the continuous floor is connected. Do not select those isolated
    // raster cells as endpoints; select a visible node in the main component.
    var component = new Uint8Array(cells.length);
    var queue = new Int32Array(cells.length), head = 0, tail = 0;
    origins.forEach(function (o) { if (o.index >= 0 && !component[o.index]) { component[o.index] = 1; queue[tail++] = o.index; } });
    while (head < tail) {
      var at = queue[head++];
      var adjacent = [at - 1, at + 1, at - cols, at + cols];
      for (var n = 0; n < 4; n += 1) {
        var next = adjacent[n];
        if ((grid.edges[at] & (1 << n)) && !component[next]) { component[next] = 1; queue[tail++] = next; }
      }
    }
    grid.cells = component;
    nav = grid;
    return nav;
  }
  function nodePoint(index, grid) {
    return { x: (index % grid.cols) * C.GRID + C.GRID / 2, y: Math.floor(index / grid.cols) * C.GRID + C.GRID / 2 };
  }
  function nearestNode(point, grid) {
    var best = -1;
    var score = Infinity;
    for (var i = 0; i < grid.cells.length; i += 1) {
      if (!grid.cells[i]) continue;
      var candidate = nodePoint(i, grid);
      var d = distance(point, candidate);
      if (d < score && routeClear(point, candidate)) { score = d; best = i; }
    }
    return best;
  }
  // 계단 칸 위에 서 있으면 길찾기를 시작할 수 없어서(계단 칸은 경로 계산에서 제외돼요) 봇이 영영 멈춰요.
  // 이럴 땐 들어온 쪽 바깥 지점으로 먼저 걸어 나온 뒤 거기서부터 길을 찾아요.
  function stairExit(x, y) {
    for (var i = 0; i < World.stairs.length; i += 1) {
      var ends = [World.stairs[i].low, World.stairs[i].high];
      for (var j = 0; j < 2; j += 1) {
        var r = ends[j];
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.arrive;
      }
    }
    return null;
  }
  function findPath(from, to) {
    if (!World.walkable(to.x, to.y)) to = World.approachPoint(to, from);
    if (!to) return [];
    var exit = stairExit(from.x, from.y);
    if (exit) {
      var out = { x: exit.x, y: exit.y }, rest = findPath(out, to);
      return rest.length ? [out].concat(rest) : [];
    }
    // 다른 층이면 가장 가까운 계단까지 걷고(들어가면 이동), 반대편에서 이어서 걸어요.
    if (World.floorOf(from.y) !== World.floorOf(to.y)) {
      var fromLow = World.floorOf(from.y) === 1, best = null, bestCost = Infinity;
      World.stairs.forEach(function (st) {
        var near = fromLow ? st.low : st.high, far = fromLow ? st.high : st.low;
        var cost = distance(from, { x: near.x + near.w / 2, y: near.y + near.h / 2 }) + distance(far.arrive, to);
        if (cost < bestCost) { bestCost = cost; best = { near: near, far: far }; }
      });
      if (!best) return [];
      // near.arrive는 계단 바로 바깥쪽이에요: 거기까지 길을 찾고, 마지막 한 걸음만 계단 칸으로 들어가요.
      var enter = { x: best.near.x + best.near.w / 2, y: fromLow ? best.near.y + World.playerRadius : best.near.y + best.near.h - World.playerRadius };
      var outside = { x: best.near.arrive.x, y: best.near.arrive.y };
      var first = distance(from, outside) < 20 ? [] : findPath(from, outside);
      var second = findPath(best.far.arrive, to);
      if ((distance(from, outside) >= 20 && !first.length) || !second.length) return [];
      return first.concat([enter, { x: best.far.arrive.x, y: best.far.arrive.y }], second);
    }
    if (routeClear(from, to)) return [{ x: to.x, y: to.y }];
    var grid = navigation();
    var start = nearestNode(from, grid);
    var end = nearestNode(to, grid);
    if (start < 0 || end < 0) return [];
    var parents = new Int32Array(grid.cells.length).fill(-2);
    var queue = new Int32Array(grid.cells.length);
    var head = 0, tail = 0;
    parents[start] = -1; queue[tail++] = start;
    while (head < tail && parents[end] === -2) {
      var current = queue[head++];
      var col = current % grid.cols;
      var neighbors = [col > 0 ? current - 1 : -1, col + 1 < grid.cols ? current + 1 : -1, current - grid.cols, current + grid.cols];
      for (var n = 0; n < neighbors.length; n += 1) {
        var next = neighbors[n];
        if (next < 0 || next >= grid.cells.length || !grid.cells[next] || parents[next] !== -2) continue;
        if (!(grid.edges[current] & (1 << n))) continue;
        parents[next] = current; queue[tail++] = next;
      }
    }
    if (parents[end] === -2) return [];
    var path = [];
    for (var at = end; at !== -1; at = parents[at]) path.push(nodePoint(at, grid));
    path.reverse();
    path.push({ x: to.x, y: to.y });
    return path;
  }

  function attach(io, options) {
    if (!World) throw new Error('MimiWorld must be loaded before MimiEngine.');
    if (!io || typeof io.on !== 'function') throw new TypeError('A Socket.IO-compatible io object is required.');
    options = options || {};
    var now = typeof options.now === 'function' ? options.now : Date.now;
    var generateNpcReply = options.generateNpcReply;
    var random = typeof options.random === 'function' ? options.random : Math.random;
    var rooms = new Map();
    var sessions = new Map();
    var connections = new Set();
    var previousTick = now();
    var closed = false;
    var timer = null;

    function emit(session, event, payload) {
      if (session && session.socket && typeof session.socket.emit === 'function') session.socket.emit(event, payload);
    }
    function playerSession(player) { return player.bot ? null : sessions.get(player.token); }
    function tell(player, event, payload) { emit(playerSession(player), event, payload); }
    function error(session, message) { emit(session, 'errorMsg', message); return false; }
    function notice(room, message) { room.players.forEach(function (p) { tell(p, 'notice', message); }); }
    function connected(player) {
      var session = playerSession(player);
      return !!(session && session.socket);
    }
    function humansOnline(room) {
      return Array.from(room.players.values()).some(function (p) { return !p.bot && connected(p); });
    }
    function progress(room) {
      var total = 0, done = 0;
      room.players.forEach(function (p) {
        if (p.role === 'citizen') { total += p.tasks.length; done += p.done.size; }
      });
      return total ? Math.min(1, done / total) : 0;
    }
    function visible(viewer, target, room) {
      if (viewer.id === target.id || !viewer.alive) return true;
      var range = viewer.role === 'mafia' ? C.MAFIA_VISION : room.sabotage && room.sabotage.type === 'lights' ? C.LIGHT_VISION : C.VISION;
      return distance(viewer, target) <= range && sightClear(viewer, target);
    }
    function spoilableIds(room) {
      var ids = Object.create(null);
      room.players.forEach(function (v) { if (v.role === 'citizen') v.done.forEach(function (id) { ids[id] = true; }); });
      return Object.keys(ids).map(Number).sort(function (a, b) { return a - b; });
    }
    function snapshot(room, viewer, time) {
      time = time === undefined ? now() : time;
      var reveal = room.phase === 'ended';
      var inWorld = room.phase === 'playing';
      var players = [];
      room.players.forEach(function (p) {
        if (inWorld && viewer.alive && p.id !== viewer.id) {
          if (!p.alive) return;
          viewer.seenAt = viewer.seenAt || Object.create(null);
          if (visible(viewer, p, room)) viewer.seenAt[p.id] = time;
          else if (!(time - (viewer.seenAt[p.id] || -1e9) < 450)) return;
        }
        var item = { id: p.id, name: p.name, color: p.color, x: p.x, y: p.y, alive: p.alive, bot: p.bot, connected: p.bot || connected(p) };
        if (p.role && (reveal || p.id === viewer.id || (viewer.role === 'mafia' && p.role === 'mafia'))) item.role = p.role;
        if (p.job && (reveal || p.id === viewer.id)) item.job = p.job;
        players.push(item);
      });
      var meeting = null;
      if (room.meeting) {
        meeting = {
          reason: room.meeting.reason,
          remaining: Math.max(0, (room.meeting.until - time) / 1000),
          votes: Object.assign({}, room.meeting.votes),
          messages: room.meeting.messages.filter(function (m) { return !!m.ghost === !viewer.alive; }).map(function (m) { return Object.assign({}, m); })
        };
      }
      var sab = room.sabotage;
      var result = {
        code: room.code, host: room.host, phase: room.phase, public: room.public,
        players: players,
        me: {
          id: viewer.id, name: viewer.name, color: viewer.color,
          x: viewer.x, y: viewer.y, alive: viewer.alive, role: viewer.role || 'citizen', job: viewer.job || null,
          hintLog: viewer.job === 'police' ? viewer.hintLog.map(function (h) { return Object.assign({}, h); }) : [],
          pick: room.meeting ? viewer.pick || null : null, hint: room.meeting && viewer.hint ? Object.assign({}, viewer.hint) : null,
          tasks: viewer.tasks.slice(), done: Array.from(viewer.done),
          spoilable: viewer.role === 'mafia' ? spoilableIds(room) : [],
          killCooldown: Math.max(0, (viewer.killUntil - time) / 1000),
          emergency: viewer.emergency,
          sabotageCooldown: Math.max(0, (room.sabotageUntil - time) / 1000),
          ventCooldown: Math.max(0, (viewer.ventUntil - time) / 1000),
          spoilCooldown: Math.max(0, (viewer.spoilUntil - time) / 1000)
        },
        bodies: room.bodies.filter(function (b) { return !inWorld || visible(viewer, b, room); }).map(function (b) { return Object.assign({}, b); }),
        progress: progress(room), sabotage: sab ? sab.type : null,
        sabotageLeft: sab && sab.type === 'reactor' ? Math.max(0, (sab.until - time) / 1000) : 0,
        meeting: meeting, winner: room.winner, time: time, seq: room.seq,
        messages: room.messages.map(function (m) { return Object.assign({}, m); }),
        reactorPanels: sab && sab.type === 'reactor' ? sab.panels.map(function (p) { return { held: p.until > time, by: p.until > time ? p.by : null }; }) : []
      };
      return result;
    }
    function broadcast(room, time) {
      room.seq += 1;
      room.players.forEach(function (p) { if (!p.bot && connected(p)) tell(p, 'snap', snapshot(room, p, time)); });
    }
    function hostTransfer(room) {
      var current = room.players.get(room.host);
      if (current && !current.bot && connected(current)) return;
      var next = Array.from(room.players.values()).find(function (p) { return !p.bot && connected(p); });
      if (!next) next = Array.from(room.players.values()).find(function (p) { return !p.bot; });
      if (!next) next = room.players.values().next().value;
      room.host = next ? next.id : null;
    }
    function deleteRoom(room) {
      room.players.forEach(function (p) {
        var session = playerSession(p);
        if (session && session.room === room.code) { session.room = null; emit(session, 'notice', '빈 방이 정리되었어요. 새 방을 만들어 주세요.'); }
      });
      rooms.delete(room.code);
    }
    function checkWin(room) {
      if (room.phase === 'lobby' || room.phase === 'ended') return;
      var mafia = 0, citizens = 0;
      room.players.forEach(function (p) {
        if (!p.alive) return;
        if (p.role === 'mafia') mafia += 1; else citizens += 1;
      });
      if (!mafia) endGame(room, 'citizen', '가라지가 모두 추방되었어요.');
      else if (mafia >= citizens) endGame(room, 'mafia', '가라지가 저택을 장악했어요.');
      else if (progress(room) >= 1) endGame(room, 'citizen', '모든 미션을 완수했어요!');
    }
    function endGame(room, winner, message) {
      room.phase = 'ended'; room.winner = winner; room.sabotage = null; room.meeting = null;
      room.players.forEach(function (p) { p.input = { x: 0, y: 0 }; p.attempt = null; });
      notice(room, message);
      broadcast(room, now());
    }
    function removePlayer(room, id) {
      var p = room.players.get(id);
      if (!p) return;
      var session = playerSession(p);
      if (session) session.room = null;
      room.players.delete(id);
      if (room.shield === id) room.shield = null;
      if (room.meeting) {
        delete room.meeting.votes[id];
        Object.keys(room.meeting.votes).forEach(function (voter) {
          if (room.meeting.votes[voter] === id) room.meeting.votes[voter] = 'skip';
        });
      }
      hostTransfer(room);
      if (!room.players.size || (room.phase === 'lobby' && !humansOnline(room))) {
        deleteRoom(room); return;
      }
      notice(room, p.name + ' 님이 나갔어요.');
      checkWin(room);
      broadcast(room, now());
    }
    function newPlayer(session, bot, room) {
      var occupied = new Set(Array.from(room.players.values()).map(function (p) { return p.color; }));
      var color = session ? session.color : 0;
      if (occupied.has(color)) for (var c = 0; c < 12; c += 1) if (!occupied.has(c)) { color = c; break; }
      var p = {
        id: session ? session.id : 'b_' + randomHex(6), token: session ? session.token : null,
        name: session ? session.name : BOT_NAMES[room.botSerial++ % BOT_NAMES.length], color: color,
        bot: !!bot, alive: true, role: null, job: null, pick: null, hint: null, hintLog: [], ventCount: 0, nearKills: 0, tasks: [], done: new Set(),
        x: World.spawn.x, y: World.spawn.y, input: { x: 0, y: 0 }, lastInput: 0,
        killUntil: 0, spoilUntil: 0, ventUntil: 0, emergency: true, attempt: null,
        ai: { nextThink: 0, goal: null, path: [], pathAt: 0, suspicion: Object.create(null), taskUntil: 0, fakeUntil: 0, lastSeen: Object.create(null), lastTarget: null, patrolAt: 0 }
      };
      room.players.set(p.id, p);
      if (session) { session.room = room.code; session.color = color; }
      return p;
    }
    function roomCode() {
      var code;
      do {
        code = '';
        // Cryptographic room codes remain unpredictable even with deterministic AI tests.
        var entropy = randomHex(6);
        for (var i = 0; i < 6; i += 1) code += CODE_ALPHABET[parseInt(entropy.slice(i * 2, i * 2 + 2), 16) % CODE_ALPHABET.length];
      } while (rooms.has(code));
      return code;
    }
    function createRoom(session, data) {
      if (session.room) return error(session, '먼저 현재 방에서 나가 주세요.');
      if (rooms.size >= C.MAX_ROOMS) return error(session, '방이 가득 찼어요. 잠시 후 다시 시도해 주세요.');
      session.name = cleanName(data.name === undefined ? session.name : data.name);
      session.color = cleanColor(data.color === undefined ? session.color : data.color);
      var room = {
        code: roomCode(), host: session.id, public: data.public !== false && !data.solo,
        phase: 'lobby', players: new Map(), bodies: [], messages: [], meeting: null,
        winner: null, sabotage: null, sabotageUntil: 0, seq: 0, botSerial: 0, shield: null,
        created: now(), emptySince: null
      };
      rooms.set(room.code, room);
      newPlayer(session, false, room);
      if (data.solo === true) {
        for (var i = 0; i < 5; i += 1) newPlayer(null, true, room);
      }
      broadcast(room, now());
      return room;
    }
    function joinRoom(session, data) {
      if (session.room) return error(session, '먼저 현재 방에서 나가 주세요.');
      var code = typeof data.code === 'string' ? data.code.slice(0, 12).trim().toUpperCase() : '';
      var room = rooms.get(code);
      if (!room) return error(session, '방 코드를 확인해 주세요.');
      if (room.phase !== 'lobby') return error(session, '이미 게임이 시작된 방이에요.');
      var bot = Array.from(room.players.values()).find(function (p) { return p.bot; });
      if (room.players.size >= C.MAX_PLAYERS && !bot) return error(session, '최대 12명까지 입장할 수 있어요.');
      session.name = cleanName(data.name === undefined ? session.name : data.name);
      session.color = cleanColor(data.color === undefined ? session.color : data.color);
      if (bot) room.players.delete(bot.id);
      var p = newPlayer(session, false, room);
      room.emptySince = null;
      hostTransfer(room);
      notice(room, p.name + ' 님이 들어왔어요.');
      broadcast(room, now());
      return room;
    }
    function missionIds() {
      var definitions = loadMissions();
      if (Array.isArray(definitions)) {
        var ids = Array.from(new Set(definitions.filter(function (m) {
          return m && Number.isInteger(m.id) && m.id >= 0 && m.id < 48 && World.stations.some(function (s) { return s.id === m.id; });
        }).map(function (m) { return m.id; })));
        if (ids.length >= C.TASKS) return ids;
      }
      return World.stations.map(function (station) { return station.id; });
    }
    function spawnPlayers(room) {
      Array.from(room.players.values()).forEach(function (p, index) {
        var angle = index * Math.PI * 2 / room.players.size;
        var point = { x: World.meeting.x + Math.cos(angle) * 110, y: World.meeting.y + Math.sin(angle) * 110 };
        if (!World.walkable(point.x, point.y)) point = World.spawn;
        p.x = point.x; p.y = point.y; p.input = { x: 0, y: 0 };
      });
    }
    function startGame(room) {
      var time = now();
      var order = shuffled(Array.from(room.players.values()), random);
      var mafiaCount = Math.floor(order.length / 4);
      var ids = missionIds();
      order.forEach(function (p, index) {
        p.role = index < mafiaCount ? 'mafia' : 'citizen';
        p.alive = true; p.done = new Set(); p.emergency = true;
        p.tasks = p.role === 'citizen' ? shuffled(ids, random).slice(0, C.TASKS) : [];
        p.killUntil = time + C.KILL_MS; p.spoilUntil = time + 10000; p.ventUntil = 0; p.attempt = null;
        p.ai = { nextThink: time + 500 + random() * 1800, goal: null, path: [], pathAt: 0, suspicion: Object.create(null), taskUntil: 0, fakeUntil: 0, lastSeen: Object.create(null), reason: Object.create(null), fleeUntil: 0, lastPlace: null, witnessOf: null, alarm: null };
      });
      // 특수 직업은 알곡 팀 안에서만 생겨요. 5명부터 의사, 6명부터 경찰이 함께해요.
      var citizenOrder = order.slice(mafiaCount);
      order.forEach(function (p) { p.job = null; p.pick = null; p.hint = null; p.hintLog = []; p.ventCount = 0; p.nearKills = 0; });
      if (order.length >= 5 && citizenOrder[0]) citizenOrder[0].job = 'doctor';
      if (order.length >= 6 && citizenOrder[1]) citizenOrder[1].job = 'police';
      room.shield = null;
      room.phase = 'playing'; room.winner = null; room.bodies = []; room.messages = [];
      room.meeting = null; room.sabotage = null; room.sabotageUntil = time + 15000;
      spawnPlayers(room);
      notice(room, '저택의 비밀을 밝혀 주세요. 직업은 나만 볼 수 있어요.');
    }
    function resetLobby(room) {
      room.phase = 'lobby'; room.winner = null; room.sabotage = null; room.meeting = null;
      room.bodies = []; room.messages = []; room.sabotageUntil = 0; room.shield = null;
      room.players.forEach(function (p) {
        p.role = null; p.job = null; p.pick = null; p.hint = null; p.hintLog = []; p.ventCount = 0; p.nearKills = 0; p.alive = true; p.tasks = []; p.done.clear(); p.killUntil = 0; p.spoilUntil = 0;
        p.ventUntil = 0; p.emergency = true; p.attempt = null; p.input = { x: 0, y: 0 };
      });
      spawnPlayers(room);
      broadcast(room, now());
    }
    function stationFor(id) { return World.stations.find(function (station) { return station.id === id; }); }
    function beginTask(room, p, station, time) {
      if ((p.role !== 'mafia' && (p.role !== 'citizen' || p.tasks.indexOf(station.id) < 0 || p.done.has(station.id))) || distance(p, station) > C.USE_RANGE) return false;
      if (!p.attempt || p.attempt.id !== station.id || time - p.attempt.started > C.TASK_MAX_MS) {
        p.attempt = { id: station.id, started: time };
      }
      tell(p, 'mission', { id: station.id });
      return true;
    }
    function completeTask(room, p, id, time, session) {
      var station = Number.isInteger(id) ? stationFor(id) : null;
      if (room.phase !== 'playing' || !station || (p.role !== 'mafia' && (p.role !== 'citizen' || p.tasks.indexOf(id) < 0 || p.done.has(id)))) return session ? error(session, '완료할 수 없는 미션이에요.') : false;
      if (!p.attempt || p.attempt.id !== id || time - p.attempt.started < C.TASK_MIN_MS || time - p.attempt.started > C.TASK_MAX_MS || distance(p, station) > C.USE_RANGE) {
        return session ? error(session, '미션 장소에서 충분히 플레이한 뒤 완료해 주세요.') : false;
      }
      if (p.role === 'mafia') {
        var spoiling = !!p.attempt.spoil;
        p.attempt = null;
        if (spoiling) { if (!applySpoil(room, p, station, time)) tell(p, 'notice', '이 미션은 이미 다시 해야 하는 상태예요.'); return true; }
        tell(p, 'notice', '가짜 미션 완료! 알곡들의 미션 진행도에는 반영되지 않아요.');
        if (p.bot && p.spoilUntil <= time && random() < 0.5) spoil(room, p, time, null);
        return true;
      }
      p.done.add(id); p.attempt = null; p.ai.goal = null; p.ai.taskUntil = 0;
      tell(p, 'notice', '미션 완료! 저택이 조금 더 안전해졌어요.');
      checkWin(room);
      return true;
    }
    // 미션 망치기: 가라지가 알곡이 끝낸 미션 장소에서 G를 누르면 같은 미니게임이 열려요.
    // 가라지도 그 미니게임을 직접 완수해야 방해가 적용돼요. (AI 가라지는 가짜 미션을 끝낼 때 바로 적용)
    function spoil(room, p, time, session) {
      if (room.phase !== 'playing' || !p.alive || p.role !== 'mafia') return session ? error(session, '지금은 미션을 망칠 수 없어요.') : false;
      if (p.spoilUntil > time) return session ? error(session, '미션 망치기 재사용 시간을 기다려 주세요.') : false;
      var station = World.stations.filter(function (s) { return distance(p, s) <= C.USE_RANGE; })
        .sort(function (a, b) { return distance(p, a) - distance(p, b); })[0];
      if (!station) return session ? error(session, '미션 장소 가까이 가 주세요.') : false;
      var victims = Array.from(room.players.values()).filter(function (v) { return v.role === 'citizen' && v.done.has(station.id); });
      if (!victims.length) return session ? error(session, '아직 알곡이 끝낸 미션이 아니에요. (완료된 미션에는 표시가 떠요)') : false;
      if (p.bot) return applySpoil(room, p, station, time);
      p.attempt = { id: station.id, started: time, spoil: true };
      tell(p, 'notice', '미션을 직접 완수하면 알곡들의 진행도를 망칠 수 있어요!');
      tell(p, 'mission', { id: station.id });
      return true;
    }
    function applySpoil(room, p, station, time) {
      var victims = Array.from(room.players.values()).filter(function (v) { return v.role === 'citizen' && v.done.has(station.id); });
      if (!victims.length) return false;
      var defs = loadMissions(), mission = defs && defs[station.id] ? defs[station.id].title : '미션';
      var place = World.roomAt(station.x, station.y);
      victims.forEach(function (v) {
        v.done.delete(station.id);
        tell(v, 'notice', '누군가 [' + mission + ']을(를) 망쳐놓았어요' + (place ? ' (' + place.name + ')' : '') + '! 다시 해야 해요.');
      });
      p.spoilUntil = time + C.SPOIL_MS; p.attempt = null;
      tell(p, 'notice', '[' + mission + ']을(를) 망쳐놓았어요! (' + victims.length + '명의 진행도가 사라졌어요)');
      // 현장을 본 알곡은 의심해요.
      room.players.forEach(function (o) {
        if (o.id === p.id || !o.alive || o.role === 'mafia') return;
        if (visible(o, p, room)) addSuspicion(o, p.id, 4, '다 한 미션을 망치는 걸 봤어요');
      });
      broadcast(room, time);
      return true;
    }
    function panelValid(room, hold, index, time) {
      var holder = room.players.get(hold.by);
      return hold.until > time && holder && holder.alive && distance(holder, World.systems.reactor[index]) <= C.USE_RANGE;
    }
    function repairReactor(room, time) {
      var sab = room.sabotage;
      if (!sab || sab.type !== 'reactor') return false;
      for (var i = 0; i < 2; i += 1) if (!panelValid(room, sab.panels[i], i, time)) sab.panels[i] = { by: null, until: 0 };
      if (sab.panels[0].by && sab.panels[1].by && sab.panels[0].by !== sab.panels[1].by) {
        room.sabotage = null; notice(room, '두 제어판이 연결되어 원자로가 안정되었어요.'); return true;
      }
      return false;
    }
    function use(room, p, time, session) {
      if (room.phase !== 'playing') return false;
      if (p.alive && room.sabotage) {
        if (room.sabotage.type === 'lights' && distance(p, World.systems.lights) <= C.USE_RANGE) {
          room.sabotage = null; p.attempt = null; notice(room, '전기실에서 조명을 복구했어요.'); return true;
        }
        if (room.sabotage.type === 'reactor') {
          for (var i = 0; i < World.systems.reactor.length; i += 1) {
            if (distance(p, World.systems.reactor[i]) <= C.USE_RANGE) {
              room.sabotage.panels[i] = { by: p.id, until: time + C.PANEL_LATCH_MS };
              p.attempt = null; repairReactor(room, time); return true;
            }
          }
        }
      }
      var nearest = World.stations.filter(function (s) { return (p.role === 'mafia' || (p.tasks.indexOf(s.id) >= 0 && !p.done.has(s.id))) && distance(p, s) <= C.USE_RANGE; })
        .sort(function (a, b) { return distance(p, a) - distance(p, b); })[0];
      if (nearest && beginTask(room, p, nearest, time)) return true;
      if (p.alive && distance(p, World.meeting) <= C.USE_RANGE) {
        if (!p.emergency) return session ? error(session, '긴급회의는 한 게임에 한 번만 열 수 있어요.') : false;
        if (room.sabotage) return session ? error(session, '방해 상황을 먼저 해결해 주세요.') : false;
        p.emergency = false;
        openMeeting(room, p.name + ' 님의 긴급회의', time, p.id);
        return true;
      }
      return session ? error(session, '미션, 수리 제어판 또는 긴급 종 가까이 가 주세요.') : false;
    }
    function kill(room, killer, time, session) {
      if (room.phase !== 'playing' || !killer.alive || killer.role !== 'mafia') return session ? error(session, '지금은 킬을 할 수 없어요.') : false;
      if (killer.killUntil > time) return session ? error(session, '킬 재사용 시간을 기다려 주세요.') : false;
      var victims = Array.from(room.players.values()).filter(function (p) {
        return p.alive && p.role !== 'mafia' && distance(killer, p) <= C.KILL_RANGE && lineClear(killer, p);
      }).sort(function (a, b) { return distance(killer, a) - distance(killer, b); });
      var victim = victims[0];
      if (!victim) return session ? error(session, '가까이에 대상이 없어요.') : false;
      if (room.shield && room.shield === victim.id) {
        // 의사의 보호: 이번 라운드(다음 회의 전까지) 공격을 한 번 막아 줘요.
        room.shield = null;
        killer.killUntil = time + C.KILL_MS;
        tell(killer, 'notice', '대상이 보호받고 있었어요! 공격이 막혔어요.');
        tell(victim, 'notice', '누군가 당신을 노렸지만 의사의 보호로 무사했어요!');
        room.players.forEach(function (d) { if (d.job === 'doctor' && d.alive && d.id !== victim.id) tell(d, 'notice', '당신의 보호가 가라지의 공격을 막아냈어요!'); });
        return true;
      }
      room.players.forEach(function (observer) {
        if (observer.id === victim.id || observer.id === killer.id || !observer.alive || observer.role === 'mafia') return;
        if (visible(observer, killer, room) && visible(observer, victim, room)) {
          // 살인 현장을 직접 본 목격자: 범인을 확신해요. (봇은 회의에서 증언하고 다른 봇들도 그 말을 믿어요.)
          if (random() < 0.75) { addSuspicion(observer, killer.id, 100, '살인 현장을 직접 봤어요'); observer.ai.witnessOf = killer.id; }
          else addSuspicion(observer, killer.id, 6, '누군가 쓰러뜨리는 걸 얼핏 본 것 같아요');
        }
      });
      // 경찰 단서: 쓰러진 친구 근처(320 이내)에 있었던 사람은 흔적이 남아요. 범인도, 지나가던 알곡도 포함돼요.
      room.players.forEach(function (o) { if (o.id !== victim.id && o.alive && distance(o, victim) <= 320) o.nearKills += 1; });
      victim.alive = false; victim.input = { x: 0, y: 0 }; victim.attempt = null;
      victim.ai.goal = null; victim.ai.path = [];
      room.bodies.push({ id: victim.id, x: victim.x, y: victim.y, color: victim.color, t: time });
      killer.killUntil = time + C.KILL_MS;
      tell(victim, 'died', { cause: 'kill' });
      tell(victim, 'notice', '유령이 되었어요. 남은 미션으로 친구들을 도와주세요.');
      checkWin(room);
      return true;
    }
    function report(room, p, time, session) {
      if (room.phase !== 'playing' || !p.alive) return false;
      var body = room.bodies.find(function (b) { return distance(p, b) <= C.REPORT_RANGE && lineClear(p, b); });
      if (!body) return session ? error(session, '신고할 수 있는 시신이 가까이에 없어요.') : false;
      var location = World.roomAt(body.x, body.y);
      openMeeting(room, p.name + ' 님의 시신 신고' + (location ? ' · ' + location.name : ''), time, p.id);
      return true;
    }
    function openMeeting(room, reason, time, reporter) {
      aiReview(room, time, reporter);
      aiConfuse(room);
      room.phase = 'discussion'; room.sabotage = null; room.bodies = [];
      room.meeting = { reason: reason, until: time + C.DISCUSSION_MS, votes: Object.create(null), messages: [], reporter: reporter, heat: Object.create(null) };
      room.shield = null;
      room.players.forEach(function (p) {
        p.pick = null; p.hint = null;
        p.input = { x: 0, y: 0 }; p.attempt = null; p.ai.goal = null; p.ai.path = [];
        var eyewitness = p.ai.witnessOf && room.players.get(p.ai.witnessOf);
        p.ai.chatAt = time + (eyewitness && eyewitness.alive ? 600 + random() * 1200 : 1500 + random() * 7500); p.ai.chatted = false;
        p.ai.chat2At = time + 12000 + random() * 8000; p.ai.chatted2 = false; p.ai.alarm = null;
        // 경찰은 투표 시작 직후 조사 결과를 알리고, 나머지는 그 말을 들은 뒤에 표를 던져요.
        p.ai.voteAt = time + C.DISCUSSION_MS + (p.job === 'police' ? 300 + random() * 1500 : 3500 + random() * 14000);
      });
      spawnPlayers(room);
      notice(room, reason + ' — 25초 동안 이야기해 주세요.');
      broadcast(room, time);
    }
    function finishMeeting(room, time) {
      var counts = Object.create(null);
      Object.keys(room.meeting.votes).forEach(function (id) {
        var p = room.players.get(id), target = room.meeting.votes[id];
        if (!p || !p.alive) return;
        if (target !== 'skip' && (!room.players.has(target) || !room.players.get(target).alive)) return;
        counts[target] = (counts[target] || 0) + 1;
      });
      var skips = counts.skip || 0;
      var ranked = Object.keys(counts).filter(function (id) { return id !== 'skip'; }).sort(function (a, b) { return counts[b] - counts[a]; });
      var winner = ranked[0];
      var summary = ranked.map(function (id) { return room.players.get(id).name + ' ' + counts[id] + '표'; });
      if (skips) summary.push('건너뛰기 ' + skips + '표');
      if (summary.length) notice(room, '투표 결과: ' + summary.join(' · '));
      if (winner && counts[winner] >= skips && (!ranked[1] || counts[winner] > counts[ranked[1]])) {
        var ejected = room.players.get(winner);
        ejected.alive = false; ejected.attempt = null; ejected.ai.goal = null;
        tell(ejected, 'died', { cause: 'vote' });
        notice(room, ejected.name + ' 님이 추방되었어요. 직업은 게임이 끝나면 공개됩니다.');
      } else if (!winner) notice(room, '아무도 투표하지 않았거나 모두 건너뛰어서 추방자가 없어요.');
      else if (counts[winner] < skips) notice(room, '건너뛰기가 가장 많아 아무도 추방되지 않았어요.');
      else notice(room, '최다 득표가 동률이라 아무도 추방되지 않았어요.');
      var doctor = Array.from(room.players.values()).find(function (p) { return p.job === 'doctor' && p.alive && p.pick; });
      var guarded = doctor && room.players.get(doctor.pick);
      room.shield = guarded && guarded.alive ? guarded.id : null;
      if (doctor && doctor.pick) {
        if (guarded && guarded.alive) tell(doctor, 'notice', guarded.name + ' 님을 보호 대상으로 지정했어요. 다음 회의 전까지 한 번 지켜 줘요.');
        else if (guarded) tell(doctor, 'notice', guarded.name + ' 님은 이번 투표에서 추방되어 보호할 수 없어요.');
      }
      room.meeting = null; room.phase = 'playing';
      room.players.forEach(function (p) {
        p.pick = null; p.hint = null;
        p.killUntil = time + C.KILL_MS; p.spoilUntil = Math.max(p.spoilUntil || 0, time + 10000); p.input = { x: 0, y: 0 }; p.ai.path = []; p.ai.goal = null;
        p.ai.witnessOf = null; p.ai.alarm = null; p.ai.fleeUntil = 0; p.ai.lastSeen = Object.create(null);
      });
      room.sabotageUntil = Math.max(room.sabotageUntil, time + 10000);
      checkWin(room);
    }
    function sabotage(room, p, type, time, session) {
      if (room.phase !== 'playing' || !p.alive || p.role !== 'mafia' || (type !== 'lights' && type !== 'reactor')) return session ? error(session, '사용할 수 없는 방해예요.') : false;
      if (room.sabotage || room.sabotageUntil > time) return session ? error(session, '방해 재사용 시간을 기다려 주세요.') : false;
      room.sabotage = { type: type, until: type === 'reactor' ? time + C.REACTOR_MS : 0, panels: [{ by: null, until: 0 }, { by: null, until: 0 }] };
      room.sabotageUntil = time + C.SABOTAGE_MS;
      notice(room, type === 'lights' ? '정전! 전기실 제어판에서 조명을 복구해 주세요.' : '원자로 위기! 25초 안에 보일러실과 작업실 제어판을 동시에 눌러 주세요.');
      return true;
    }
    function vent(room, p, time, session) {
      if (room.phase !== 'playing' || !p.alive || p.role !== 'mafia' || p.ventUntil > time) return session ? error(session, '지금은 벤트를 사용할 수 없어요.') : false;
      var index = World.vents.findIndex(function (v) { return distance(p, v) <= 80; });
      if (index < 0) return session ? error(session, '벤트 가까이 가 주세요.') : false;
      var destination = World.vents[(index + 1) % World.vents.length];
      room.players.forEach(function (o) {
        if (o.id === p.id || !o.alive || o.role === 'mafia' || !visible(o, p, room)) return;
        addSuspicion(o, p.id, 7, '벤트로 몰래 이동하는 걸 봤어요');
        if (random() < 0.5) o.ai.alarm = p.id;
      });
      p.x = destination.x; p.y = destination.y; p.input = { x: 0, y: 0 };
      p.ventUntil = time + C.VENT_MS; p.ventCount += 1;
      return true;
    }
    // 경찰 조사: 대상이 가라지인지 아닌지 정확하게 알려줘요. 결과는 조사한 경찰 본인에게만 보여요.
    function makeHint(target) {
      var mafia = target.role === 'mafia';
      return { target: target.id, tone: mafia ? 'warn' : 'calm', text: target.name + ' 님은 ' + (mafia ? '가라지예요!' : '가라지가 아니에요. 알곡 편이에요.') };
    }
    function ability(room, p, target, session) {
      if (room.phase !== 'voting' || !p.alive || (p.job !== 'doctor' && p.job !== 'police')) return session ? error(session, '지금은 능력을 사용할 수 없어요.') : false;
      if (p.pick) return session ? error(session, '이번 회의에서는 이미 능력을 사용했어요.') : false;
      if (p.job === 'police' && p.hintLog.length >= C.POLICE_USES) return session ? error(session, '조사는 한 게임에 ' + C.POLICE_USES + '번만 할 수 있어요.') : false;
      var other = typeof target === 'string' ? room.players.get(target) : null;
      if (!other || !other.alive || (p.job === 'police' && other.id === p.id)) return session ? error(session, '올바른 대상을 선택해 주세요.') : false;
      p.pick = other.id;
      if (p.job === 'police') {
        p.hint = makeHint(other);
        p.hintLog.push({ target: other.id, name: other.name, tone: p.hint.tone, text: p.hint.text });
        if (p.hintLog.length > 12) p.hintLog.shift();
      }
      return true;
    }
    function vote(room, p, target, session) {
      if (room.phase !== 'voting' || !p.alive) return session ? error(session, '투표 시간이 아니거나 투표할 수 없는 상태예요.') : false;
      var other = typeof target === 'string' ? room.players.get(target) : null;
      if (target !== 'skip' && (!other || !other.alive)) return session ? error(session, '올바른 투표 대상을 선택해 주세요.') : false;
      room.meeting.votes[p.id] = target;
      return true;
    }
    function chat(room, p, text, time, session) {
      if (typeof text !== 'string' || text.length > 300) return session ? error(session, '메시지는 120자 이내로 입력해 주세요.') : false;
      text = Array.from(text.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>]/g, ' ').trim()).slice(0, 120).join('');
      if (!text) return false;
      if (room.phase !== 'discussion' && room.phase !== 'voting') return session ? error(session, '이야기는 회의 중에 나눠 주세요.') : false;
      if (session && session.lastChat !== undefined && time - session.lastChat < 700) return false;
      if (session) session.lastChat = time;
      var message = { name: p.name, text: text, ghost: !p.alive };
      var messages = room.meeting ? room.meeting.messages : room.messages;
      messages.push(message);
      if (messages.length > C.MAX_MESSAGES) messages.splice(0, messages.length - C.MAX_MESSAGES);
      if (session && room.meeting && p.alive) aiHearHuman(room, p, text, time);
      return true;
    }

    function move(p, vector, dt) {
      var length = Math.hypot(vector.x, vector.y);
      if (!Number.isFinite(length) || !length) return;
      var speed = C.SPEED; // 영혼도 살아 있을 때처럼 똑같이 걸어요.
      var dx = vector.x / Math.max(1, length) * speed * dt;
      var dy = vector.y / Math.max(1, length) * speed * dt;
      // Substeps prevent crossing a thin wall during a delayed server tick;
      // separate axes make collision slide along furniture instead of sticking.
      var steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
      for (var i = 0; i < steps; i += 1) {
        if (World.walkable(p.x + dx / steps, p.y)) p.x += dx / steps;
        if (World.walkable(p.x, p.y + dy / steps)) p.y += dy / steps;
      }
      // Keep authoritative positions finite and inside the mansion even if a
      // stale AI waypoint or unusually large server tick slips through.
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) ||
          p.x < World.playerRadius || p.y < World.playerRadius ||
          p.x > World.width - World.playerRadius || p.y > World.height - World.playerRadius) {
        p.x = World.spawn.x; p.y = World.spawn.y;
        if (p.ai) { p.ai.path = []; p.ai.goal = null; p.ai.pathAt = 0; }
      }
    }
    // 계단을 끝까지 걸어 오르내리면 같은 높이의 반대편 토막으로 이어져요. (잠깐의 재사용 대기가 있어요.)
    function useStairs(p, time) {
      if ((p.stairUntil || 0) > time) return;
      var hit = World.stairAt(p.x, p.y);
      if (!hit) return;
      p.x = hit.to.x; p.y = hit.to.y; p.stairUntil = time + 200;
      if (p.attempt) p.attempt = null;
      if (p.ai) {
        var floor = World.floorOf(p.y);
        p.ai.path = (p.ai.path || []).filter(function (point) { return World.floorOf(point.y) === floor; });
        p.ai.checkAt = 0;
      }
    }
    function setGoal(p, goal) {
      if (!p.ai.goal || p.ai.goal.key !== goal.key || distance(p.ai.goal, goal) > 90) {
        p.ai.path = []; p.ai.pathAt = 0; p.ai.taskUntil = 0;
      }
      p.ai.goal = goal;
    }
    function followGoal(p, time, dt) {
      var goal = p.ai.goal;
      if (!goal || distance(p, goal) < 25) { p.ai.checkAt = 0; return; }
      // Stuck check: if barely moved for ~0.8 s while far from the goal, rebuild the path.
      if (!p.ai.checkAt || !p.ai.checkPos) { p.ai.checkAt = time; p.ai.checkPos = { x: p.x, y: p.y }; }
      else if (time - p.ai.checkAt >= 800) {
        if (distance(p, p.ai.checkPos) < 8) { p.ai.path = []; p.ai.pathAt = 0; p.ai.stuck = (p.ai.stuck || 0) + 1; }
        else p.ai.stuck = 0;
        p.ai.checkAt = time; p.ai.checkPos = { x: p.x, y: p.y };
      }
      if (!p.ai.path.length || time - p.ai.pathAt > 12000) {
        p.ai.path = findPath(p, goal); p.ai.pathAt = time;
      }
      while (p.ai.path.length && distance(p, p.ai.path[0]) < 20) p.ai.path.shift();
      // Pull the string: skip waypoints we can already reach in a straight, clear line.
      while (p.ai.path.length > 1 && routeClear(p, p.ai.path[1])) p.ai.path.shift();
      var next = p.ai.path[0];
      if (!next) return;
      var vx = next.x - p.x, vy = next.y - p.y;
      if (p.ai.stuck) { var side = p.ai.stuck % 2 ? 0.7 : -0.7, ox = vx; vx += -vy * side; vy += ox * side; }
      var bx = p.x, by = p.y;
      move(p, { x: vx, y: vy }, dt);
      // Slide along walls if the diagonal step was blocked.
      if (p.x === bx && p.y === by) { move(p, { x: next.x - p.x, y: 0 }, dt); move(p, { x: 0, y: next.y - p.y }, dt); }
    }
    // ================= AI 봇 두뇌 =================
    // 봇은 (1) 본 사람의 위치를 기억하고, (2) 시신·벤트·미션 방해 같은 증거로 의심을 쌓고,
    // (3) 회의에서 증거를 말하거나 거짓 알리바이를 대고, (4) 다른 사람의 말(사람 플레이어 포함)을 듣고 표를 정해요.
    function placeName(point) {
      var r = World.roomAt(point.x, point.y);
      return r ? r.name : (World.floorOf(point.y) === 2 ? '2층 복도' : '저택 복도');
    }
    function aiEnsure(p) {
      var ai = p.ai;
      if (!ai.lastSeen) ai.lastSeen = Object.create(null);
      if (!ai.reason) ai.reason = Object.create(null);
      if (!ai.suspicion) ai.suspicion = Object.create(null);
      return ai;
    }
    function addSuspicion(p, id, amount, reason) {
      var ai = aiEnsure(p);
      ai.suspicion[id] = (ai.suspicion[id] || 0) + amount;
      if (reason && amount > 0) ai.reason[id] = reason;
    }
    function aiObserve(room, p, time) {
      var ai = aiEnsure(p);
      ai.lastPlace = placeName(p);
      room.players.forEach(function (q) {
        if (q.id === p.id || !q.alive) return;
        if (visible(p, q, room)) ai.lastSeen[q.id] = { x: q.x, y: q.y, t: time };
      });
    }
    // 시신이 발견된 순간: 죽기 직전 시신 근처에서 마지막으로 본 사람은 의심하고, 멀리서 본 사람은 알리바이로 인정해요.
    function aiReview(room, time, reporterId) {
      room.players.forEach(function (p) {
        if (!p.bot || !p.alive || p.role === 'mafia') return;
        var ai = aiEnsure(p);
        room.bodies.forEach(function (b) {
          if (!b.t) return;
          room.players.forEach(function (q) {
            if (q.id === p.id || q.id === b.id || !q.alive) return;
            var seen = ai.lastSeen[q.id];
            if (!seen) return;
            var d = distance(seen, b);
            if (seen.t >= b.t - 20000 && seen.t <= b.t + 8000 && d <= 320) { if (random() < 0.75) addSuspicion(p, q.id, seen.t >= b.t - 6000 ? 3 : 2, '시신 근처에서 마지막으로 봤어요'); }
            else if (seen.t >= b.t - 2500 && seen.t <= b.t + 4000 && d > 650) ai.suspicion[q.id] = (ai.suspicion[q.id] || 0) - 4;
          });
        });
        if (reporterId && reporterId !== p.id && room.players.has(reporterId) && room.bodies.length) addSuspicion(p, reporterId, 1, null);
      });
    }
    function aiScore(room, p, q) {
      var heat = room.meeting && room.meeting.heat ? (room.meeting.heat[q.id] || 0) : 0;
      return ((p.ai.suspicion && p.ai.suspicion[q.id]) || 0) + heat * 1.5;
    }
    function aiSuspect(room, p) {
      var best = null, bestScore = 0;
      room.players.forEach(function (q) {
        if (!q.alive || q.id === p.id || (p.role === 'mafia' && q.role === 'mafia')) return;
        var score = aiScore(room, p, q);
        if (score > bestScore) { best = q; bestScore = score; }
      });
      return bestScore >= 3 ? best : null;
    }
    // 가라지 봇이 함께 몰아갈 '미끼': 이미 의심받는 알곡이 있으면 그 친구, 없으면 무작위 알곡 한 명.
    function aiDecoy(room) {
      var meeting = room.meeting;
      if (!meeting) return null;
      var decoy = meeting.decoy && room.players.get(meeting.decoy);
      if (!decoy || !decoy.alive) {
        var citizens = Array.from(room.players.values()).filter(function (q) { return q.alive && q.role !== 'mafia'; });
        citizens.sort(function (a, b) { return ((meeting.heat[b.id] || 0) - (meeting.heat[a.id] || 0)) || (random() - 0.5); });
        decoy = citizens[0] || null; meeting.decoy = decoy ? decoy.id : null;
      }
      return decoy;
    }
    function aiCrowd(room, p) {
      if (p.role !== 'mafia') return null;
      var decoy = aiDecoy(room);
      return decoy && random() < 0.65 ? decoy : null;
    }
    // 알곡 수가 가라지 수에 바짝 다가오면 건너뛰기는 곧 패배예요. 이때는 가장 수상한 사람이라도 찍어요.
    function aiDesperate(room, p) {
      if (p.role === 'mafia') return null;
      var alive = Array.from(room.players.values()).filter(function (q) { return q.alive; });
      var mafia = alive.filter(function (q) { return q.role === 'mafia'; }).length;
      if (alive.length - mafia > mafia * 2 + 1) return null;
      var pool = alive.filter(function (q) { return q.id !== p.id && aiScore(room, p, q) > -3; });
      pool.sort(function (a, b) { return (aiScore(room, p, b) - aiScore(room, p, a)) || (random() - 0.5); });
      return pool[0] || null;
    }
    1.

function aiReplyToHuman(room, speaker, text, time) {
  var bots = Array.from(room.players.values()).filter(function (q) {
    return q.bot && q.alive && q.id !== speaker.id &&
      (!q.ai.lastHumanReplyAt || time - q.ai.lastHumanReplyAt > 6500) &&
      !q.ai.replyPending;
  });

  if (!bots.length) return;

  var addressed = bots.filter(function (q) {
    return text.indexOf(q.name) >= 0;
  });

  var candidates = addressed.length ? addressed : bots;
  var selected = candidates[Math.floor(random() * candidates.length)];
  var ai = aiEnsure(selected);

  var fallback = '지금은 단서가 부족해요. 다른 사람들의 이야기도 들어 봐요.';
  var personality = selected.ai.personality || '차분하고 신중하며 논리적인 말투';

  if (typeof generateNpcReply !== 'function') {
    ai.lastHumanReplyAt = time;
    chat(room, selected, fallback, time, null);
    return;
  }

  ai.replyPending = true;
  ai.lastHumanReplyAt = time;

  var meeting = room.meeting;
  var recentMessages = meeting.messages.slice(-12).map(function (message) {
    return {
      name: message.name,
      text: message.text
    };
  });

  Promise.resolve(generateNpcReply({
    npcName: selected.name,
    playerName: speaker.name,
    playerText: text,
    recentMessages: recentMessages,
    personality: personality
  })).then(function (reply) {
    ai.replyPending = false;

    if (closed || !room.meeting || room.meeting !== meeting ||
        (room.phase !== 'discussion' && room.phase !== 'voting') ||
        !selected.alive || room.players.get(selected.id) !== selected) {
      return;
    }

    var line = typeof reply === 'string'
      ? reply.replace(/[\u0000-\u001f\u007f<>]/g, ' ').trim()
      : '';

    if (!line) line = fallback;

    line = Array.from(line).slice(0, 100).join('');
    chat(room, selected, line, now(), null);
  }).catch(function (error) {
    ai.replyPending = false;
    console.error('Gemini NPC 응답 오류:', error.message);

    if (!closed && room.meeting === meeting && selected.alive &&
        room.players.get(selected.id) === selected) {
      chat(room, selected, fallback, now(), null);
    }
  });
}
    function aiHearHuman(room, speaker, text, time) {
      var meeting = room.meeting;
      if (!meeting) return;
      if (!meeting.heat) meeting.heat = Object.create(null);
      if (aiParseHumanClaim(room, speaker, text, time)) { aiReplyToHuman(room, speaker, text, time); return; }
      if (/수상|의심|가라지|범인|마피아|봤|죽였|투표/.test(text) && !/아니|결백|억울|안 ?했/.test(text)) {
        room.players.forEach(function (target) {
          if (!target.alive || target.id === speaker.id || text.indexOf(target.name) < 0) return;
          meeting.heat[target.id] = (meeting.heat[target.id] || 0) + 1.5;
          room.players.forEach(function (q) {
            if (q.bot && q.alive && q.role !== 'mafia' && q.id !== target.id) addSuspicion(q, target.id, 1.5, null);
          });
        });
      }
      aiReplyToHuman(room, speaker, text, time);
    }
    // ===== 경찰 주장 (진짜일 수도, 가짜일 수도 있어요) =====
    // 경찰 조사 결과는 '주장'일 뿐이에요. 가라지도 경찰인 척 거짓 결과를 말할 수 있어서,
    // 알곡 봇은 말을 그대로 믿지 않고 자기가 직접 본 것과 맞춰 보고, 경찰이 둘이면 한 명은 거짓이라고 의심해요.
    function aiClaims(room) {
      if (!room.meeting.claims) room.meeting.claims = [];
      return room.meeting.claims;
    }
    function aiClaimLine(name, verdict) {
      var bad = ['경찰이에요! 조사해 보니 N 님이 가라지가 맞아요. 모두 N 님에게 투표해요!', '제가 경찰이고요, 조사 결과 N 님은 가라지였어요. 믿어 주세요!', '경찰로서 말씀드려요. N 님이 가라지예요. 투표는 N 님에게 해 주세요.'];
      var good = ['경찰이에요. 조사해 보니 N 님은 가라지가 아니에요. 믿어도 돼요.', '제가 경찰인데요, N 님은 알곡이 맞아요. 의심은 거둬 주세요.', '경찰로서 확인했어요. N 님은 결백해요.'];
      var list = verdict === 'mafia' ? bad : good;
      return list[Math.floor(random() * list.length)].replace(/N/g, name);
    }
    function aiClaimAgree(room, q, claim) {
      var t = room.players.get(claim.target);
      if (!t) return 0;
      var score = aiScore(room, q, t);
      return claim.verdict === 'mafia' ? score : -score;
    }
    function aiApplyClaim(q, claim, k) {
      if (q.id === claim.target) return;
      addSuspicion(q, claim.target, (claim.verdict === 'mafia' ? 8 : -6) * k, claim.verdict === 'mafia' ? '경찰이 가라지라고 했어요' : null);
    }
    function aiJudgeClaim(room, claim, time) {
      var meeting = room.meeting;
      var claimant = room.players.get(claim.by), target = room.players.get(claim.target);
      if (!claimant || !target) return;
      var rivals = aiClaims(room).filter(function (c) { return c !== claim && c.by !== claim.by; });
      if (!meeting.defended) meeting.defended = Object.create(null);
      room.players.forEach(function (q) {
        if (!q.bot || !q.alive || q.id === claim.by) return;
        if (q.role === 'mafia') {
          // 가라지 봇: 자기 편을 가라지라고 한 '경찰'은 가만두지 않아요.
          if (claimant.role !== 'mafia' && claim.verdict === 'mafia' && target.role === 'mafia') addSuspicion(q, claim.by, 8, '경찰이라는 말을 믿기 어려워요');
          return;
        }
        // 진짜 경찰 본인은 자기 말고 경찰이라고 하는 사람이 가짜라는 걸 알아요.
        if (q.job === 'police') { addSuspicion(q, claim.by, 100, '진짜 경찰은 저인데 가짜 경찰이에요'); return; }
        // 아무 잘못 없는 알곡이 가라지로 몰리면 그 '경찰'은 거짓말쟁이예요.
        if (q.id === claim.target) {
          if (claim.verdict === 'mafia') {
            addSuspicion(q, claim.by, 10, '저를 가라지라고 해서 거짓말이에요');
            if (!meeting.defended[q.id]) { meeting.defended[q.id] = true; chat(room, q, '저는 가라지가 아니에요! ' + claimant.name + ' 님이 정말 경찰인지 믿기 어려워요.', time, null); }
          }
          return;
        }
        var mine = aiClaimAgree(room, q, claim);
        if (rivals.length) {
          var rivalBest = Math.max.apply(null, rivals.map(function (c) { return aiClaimAgree(room, q, c); }));
          if (mine >= rivalBest + 1) {
            rivals.forEach(function (c) { addSuspicion(q, c.by, 5, '경찰이 둘이라 한 명은 거짓이에요'); });
            aiApplyClaim(q, claim, 1);
          } else if (mine <= rivalBest - 1) {
            addSuspicion(q, claim.by, 5, '경찰이 둘이라 한 명은 거짓이에요');
          } else {
            addSuspicion(q, claim.by, 3, '경찰이 둘이라 한 명은 거짓이에요');
            rivals.forEach(function (c) { addSuspicion(q, c.by, 3, '경찰이 둘이라 한 명은 거짓이에요'); });
            aiApplyClaim(q, claim, 0.5);
          }
        } else if (mine < -3) {
          addSuspicion(q, claim.by, 4, '제가 본 것과 달라서 경찰 말이 의심스러워요');
        } else {
          aiApplyClaim(q, claim, 1);
        }
      });
    }
    function aiPoliceClaim(room, p, target, verdict, time, text) {
      var claims = aiClaims(room);
      if (claims.some(function (c) { return c.by === p.id; })) return false;
      if (!chat(room, p, text || aiClaimLine(target.name, verdict), time, null)) return false;
      var claim = { by: p.id, target: target.id, verdict: verdict };
      claims.push(claim);
      aiJudgeClaim(room, claim, time);
      return true;
    }
    // 사람이 채팅으로 "경찰이에요, ○○ 님은 가라지예요"라고 하면 봇들도 하나의 경찰 주장으로 듣고 판단해요.
    function aiParseHumanClaim(room, speaker, text, time) {
      if (!/경찰(이에요|입니다|이야|임|인데|로서|으로서)/.test(text) || /[?？]/.test(text)) return false;
      var target = null, at = Infinity;
      room.players.forEach(function (q) {
        var i = text.indexOf(q.name);
        if (q.alive && q.id !== speaker.id && i >= 0 && i < at) { target = q; at = i; }
      });
      if (!target) return false;
      var verdict = /가라지(가|는|예요|이)?\s*(아니|아냐)|알곡|결백|안전|믿어/.test(text) ? 'clean' : /가라지|마피아|범인/.test(text) ? 'mafia' : null;
      if (!verdict) return false;
      var claims = aiClaims(room);
      if (claims.some(function (c) { return c.by === speaker.id; })) return false;
      var claim = { by: speaker.id, target: target.id, verdict: verdict };
      claims.push(claim);
      aiJudgeClaim(room, claim, time);
      return true;
    }
    // 가라지 봇의 속임수: 경찰인 척 거짓 조사 결과를 말해요.
    //  - 진짜 경찰이 자기 편을 가라지라고 하면 "제가 진짜 경찰이에요, 저쪽이 가짜예요" 하고 맞불을 놓아요.
    //  - 아무도 경찰을 자처하지 않으면 가끔 먼저 나서서 알곡 한 명을 가라지로 몰거나, 의심받는 자기 편을 결백하다고 보증해요.
    function aiFakeCop(room, p, time) {
      var meeting = room.meeting;
      if (p.role !== 'mafia' || !p.alive || meeting.fakeBy) return false;
      var claims = aiClaims(room);
      var exposed = null;
      claims.forEach(function (c) {
        var t = room.players.get(c.target);
        if (!exposed && c.by !== p.id && c.verdict === 'mafia' && t && t.alive && t.role === 'mafia') exposed = { claim: c, target: t };
      });
      var target = null, verdict = 'mafia', text = null;
      if (exposed) {
        var real = room.players.get(exposed.claim.by);
        if (!real || !real.alive || random() > (exposed.target.id === p.id ? 0.9 : 0.6)) return false;
        target = real;
        text = '아니에요, 경찰은 저예요! 조사해 보니 ' + real.name + ' 님이 가라지였어요. 방금 경찰이라는 말은 거짓이에요!';
      } else {
        if (claims.length || random() > 0.3) return false;
        var mate = Array.from(room.players.values()).find(function (q) { return q.alive && q.role === 'mafia' && q.id !== p.id && (meeting.heat[q.id] || 0) >= 3; });
        if (mate && random() < 0.6) { target = mate; verdict = 'clean'; }
        else { target = aiDecoy(room); if (!target || target.id === p.id) return false; }
      }
      meeting.fakeBy = p.id;
      if (verdict === 'mafia') meeting.decoy = target.id;
      return aiPoliceClaim(room, p, target, verdict, time, text);
    }
    // ===== 가라지 봇의 추가 속임수 =====
    // 거짓 알리바이 / 거짓 목격담 / 위기의 동료 버리기. 알곡 봇은 자기가 본 것과 맞춰 보지만, 늘 들통나지는 않아요.
    function aiConfuse(room) {
      // 회의 직전, 알곡 봇의 기억이 조금 흐려져요. (벤트를 직접 본 확신은 그대로 남아요.)
      room.players.forEach(function (q) {
        if (!q.bot || !q.alive || q.role === 'mafia' || !q.ai || !q.ai.suspicion) return;
        Object.keys(q.ai.suspicion).forEach(function (id) {
          var v = q.ai.suspicion[id];
          if (Math.abs(v) >= 50) return;
          q.ai.suspicion[id] = v * 0.85 + (random() - 0.5) * 3;
        });
      });
    }
    function aiMafiaDeceive(room, p, time, defending) {
      var meeting = room.meeting;
      if (!meeting.lied) meeting.lied = Object.create(null);
      if ((meeting.lied[p.id] || 0) >= 2) return false;
      var all = Array.from(room.players.values());
      var citizens = all.filter(function (q) { return q.alive && q.role !== 'mafia' && q.id !== p.id; });
      var mates = all.filter(function (q) { return q.alive && q.role === 'mafia' && q.id !== p.id; });
      if (!citizens.length) return false;
      var place = p.ai.lastPlace || '저택', roll = random();
      var hotMate = mates.find(function (q) { return (meeting.heat[q.id] || 0) >= 4; });
      var tactic = hotMate && roll < 0.5 ? 'sacrifice' : defending ? (roll < 0.7 ? 'alibi' : 'witness') : (roll < 0.3 ? 'alibi' : roll < 0.65 ? 'witness' : null);
      if (!tactic) return false;
      var bots = all.filter(function (q) { return q.bot && q.alive && q.role !== 'mafia'; });
      if (tactic === 'alibi') {
        var A = citizens[Math.floor(random() * citizens.length)];
        if (!chat(room, p, '저는 ' + A.name + ' 님이랑 ' + place + ' 쪽에서 같이 미션하고 있었어요. 그렇죠, ' + A.name + ' 님?', time, null)) return false;
        var seen = A.bot && A.ai.lastSeen && A.ai.lastSeen[p.id];
        var denies = A.bot && !(seen && time - seen.t < 40000) && random() < 0.6;
        bots.forEach(function (q) {
          if (denies) addSuspicion(q, p.id, q.id === A.id ? 8 : 4, '같이 있었다는 말이 거짓이에요');
          else if ((q.ai.suspicion[p.id] || 0) < 5) addSuspicion(q, p.id, -3, null);
        });
        if (denies) chat(room, A, '저는 ' + p.name + ' 님이랑 같이 있지 않았어요. 거짓말하는 것 같아요.', time, null);
      } else if (tactic === 'witness') {
        var D = aiDecoy(room);
        if (!D || D.id === p.id || D.role === 'mafia') return false;
        var lines = [D.name + ' 님이 ' + place + ' 쪽에서 벤트 근처로 가는 걸 봤어요!', D.name + ' 님이 시신 근처에서 급히 도망가는 걸 봤어요.'];
        if (!chat(room, p, lines[Math.floor(random() * lines.length)], time, null)) return false;
        meeting.decoy = D.id;
        if (!meeting.defended) meeting.defended = Object.create(null);
        bots.forEach(function (q) {
          if (q.id === D.id) { addSuspicion(q, p.id, 8, '저를 몰아가서 거짓말이에요'); return; }
          if ((q.ai.suspicion[p.id] || 0) >= 5) addSuspicion(q, p.id, 2, null);
          else if (aiScore(room, q, D) <= -3) addSuspicion(q, p.id, 3, '제가 아는 것과 달라요');
          else addSuspicion(q, D.id, 5, '벤트를 봤다는 말이 있어요');
        });
        if (D.bot && !meeting.defended[D.id]) { meeting.defended[D.id] = true; chat(room, D, '저 벤트 근처에도 안 갔어요! ' + p.name + ' 님이 거짓말하는 거예요.', time, null); }
      } else {
        if (!chat(room, p, hotMate.name + ' 님 솔직히 좀 수상해 보여요. 저도 그쪽에 투표할 생각이에요.', time, null)) return false;
        bots.forEach(function (q) {
          addSuspicion(q, hotMate.id, 3, '같은 편이 의심해요');
          if ((q.ai.suspicion[p.id] || 0) < 5) addSuspicion(q, p.id, -2, null);
        });
      }
      meeting.lied[p.id] = (meeting.lied[p.id] || 0) + 1;
      return true;
    }
    function aiAccuse(room, p, target, amount, message, time) {
      if (!room.meeting || !p.alive || !target || !target.alive) return false;
      if (p.id === target.id) return false;

      var meeting = room.meeting;
      if (!meeting.heat) meeting.heat = Object.create(null);

      if (!chat(room, p, message, time, null)) return false;

      meeting.heat[target.id] = (meeting.heat[target.id] || 0) + amount;
      addSuspicion(p, target.id, amount, message);

      return true;
    }

    function aiMafiaTalk(room, p, time) {
      var meeting = room.meeting, ai = p.ai;
      if (aiMafiaDeceive(room, p, time, false)) return;
      var hot = null, hotHeat = 1.5;
      room.players.forEach(function (q) {
        if (!q.alive || q.role === 'mafia' || q.id === p.id) return;
        if ((meeting.heat[q.id] || 0) > hotHeat) { hot = q; hotHeat = meeting.heat[q.id]; }
      });
      if (hot) { aiAccuse(room, p, hot, 1.5, hot.name + ' 님이 수상하다는 말에 저도 동의해요. 동선이 이상했어요.', time); return; }
      var decoy = aiDecoy(room);
      if (decoy && random() < 0.75) aiAccuse(room, p, decoy, 2, decoy.name + ' 님이 시신 근처에서 보였던 것 같아요.', time);
      else chat(room, p, '저는 ' + (ai.lastPlace || '저택') + ' 근처에서 미션을 하고 있었어요. 아직 단서가 없네요.', time, null);
    }
    function aiMeeting(room, p, time) {
      var meeting = room.meeting, ai = aiEnsure(p);
      if (!meeting.heat) meeting.heat = Object.create(null);
      if (room.phase === 'discussion' && !ai.chatted && time >= ai.chatAt) {
        ai.chatted = true;
        var eyewitness = ai.witnessOf && room.players.get(ai.witnessOf);
        var suspect = aiSuspect(room, p);
        if (!p.alive) chat(room, p, '유령이 되어도 남은 미션을 도울게요.', time, null);
        else if (p.role !== 'mafia' && eyewitness && eyewitness.alive) aiAccuse(room, p, eyewitness, 8, eyewitness.name + ' 님이 공격하는 걸 제 눈으로 봤어요! 이 친구가 가라지예요.', time);
        else if (p.role === 'mafia') aiMafiaTalk(room, p, time);
        else if (suspect) aiAccuse(room, p, suspect, 3, suspect.name + ' 님이 수상해요. ' + (ai.reason[suspect.id] || '행동이 어딘가 이상했어요') + '.', time);
        else chat(room, p, '저는 ' + (ai.lastPlace || '저택') + ' 근처에서 미션하고 있었어요. 수상한 건 아직 못 봤어요.', time, null);
      }
      if (room.phase === 'discussion' && p.alive && !ai.chatted2 && time >= ai.chat2At) {
        ai.chatted2 = true;
        if ((meeting.heat[p.id] || 0) >= 2) {
          if (!(p.role === 'mafia' && aiMafiaDeceive(room, p, time, true))) chat(room, p, '저 아니에요! 저는 ' + (ai.lastPlace || '저택') + '에서 미션 중이었어요. 억울해요.', time, null);
        } else if (p.role === 'mafia') {
          var mateHeated = Array.from(room.players.values()).some(function (q) { return q.alive && q.role === 'mafia' && q.id !== p.id && (meeting.heat[q.id] || 0) >= 3; });
          var decoy = mateHeated ? aiDecoy(room) : null;
          if (decoy) aiAccuse(room, p, decoy, 2, decoy.name + ' 님 쪽이 더 수상한데요? 아까부터 혼자 돌아다녔어요.', time);
        } else {
          var top = aiSuspect(room, p);
          if (top && (meeting.heat[top.id] || 0) >= 3) chat(room, p, '저도 ' + top.name + ' 님에게 투표할 생각이에요.', time, null);
        }
      }
      if (room.phase === 'voting' && p.alive && meeting.votes[p.id] === undefined && time >= ai.voteAt) {
        if (p.job && !p.pick) {
          var pool = Array.from(room.players.values()).filter(function (q) { return q.alive && (p.job === 'doctor' || q.id !== p.id); });
          var chosen = null;
          if (p.job === 'police') {
            var checked = Object.create(null);
            p.hintLog.forEach(function (h) { checked[h.target] = true; });
            var fresh = pool.filter(function (q) { return !checked[q.id]; });
            var sus = aiSuspect(room, p);
            chosen = sus && !checked[sus.id] && random() < 0.6 ? sus : fresh[Math.floor(random() * fresh.length)];
          } else {
            var safe = pool.filter(function (q) { return aiScore(room, p, q) <= 0; });
            chosen = random() < 0.25 ? p : (safe.length ? safe : pool)[Math.floor(random() * (safe.length ? safe : pool).length)];
          }
          if (chosen) ability(room, p, chosen.id, null);
          if (p.job === 'police' && p.hint) {
            var tgt = p.hint.target, tp = room.players.get(tgt);
            if (tp) {
              var warn = p.hint.tone === 'warn';
              if (warn) addSuspicion(p, tgt, 100, '경찰 조사로 가라지임이 밝혀졌어요');
              else p.ai.suspicion[tgt] = Math.min(p.ai.suspicion[tgt] || 0, -50);
              // 경찰은 정체가 드러나면 가라지에게 노려져요. 그래서 조사 결과를 항상 알리지 않고, 상황을 보고 말해요.
              var aliveList = Array.from(room.players.values()).filter(function (q) { return q.alive; });
              var mafiaLeft = aliveList.filter(function (q) { return q.role === 'mafia'; }).length;
              var tight = aliveList.length - mafiaLeft <= mafiaLeft * 2 + 1;
              if (warn && (tight || random() < 0.4)) aiPoliceClaim(room, p, tp, 'mafia', time);
              else if (warn && random() < 0.6) aiAccuse(room, p, tp, 3, tp.name + ' 님이 계속 마음에 걸려요. 제 느낌인데 투표는 그쪽이 맞는 것 같아요.', time);
              else if (!warn && random() < 0.15) aiPoliceClaim(room, p, tp, 'clean', time);
            }
          }
        }
        // 가라지 봇은 경찰인 척 거짓 결과를 말하기도 해요.
        if (p.role === 'mafia') aiFakeCop(room, p, time);
        var target = aiSuspect(room, p) || aiCrowd(room, p) || aiDesperate(room, p);
        if (p.role !== 'mafia' && p.job !== 'police' && !(target && aiScore(room, p, target) >= 20)) {
          var slip = random();
          if (slip < 0.15) target = null;
          else if (slip < 0.30) { var others = Array.from(room.players.values()).filter(function (q) { return q.alive && q.id !== p.id; }); target = others[Math.floor(random() * others.length)] || null; }
        }
        vote(room, p, target ? target.id : 'skip', null);
      }
    }
    // 의심하는 사람이 있으면 그 근처의 미션은 피해요.
    function aiThreats(room, p, time) {
      var list = [];
      room.players.forEach(function (q) {
        if (!q.alive || q.id === p.id || ((p.ai.suspicion[q.id] || 0) < 5)) return;
        var seen = p.ai.lastSeen && p.ai.lastSeen[q.id];
        if (seen && time - seen.t < 20000) list.push({ x: seen.x, y: seen.y, now: time - seen.t < 900 });
      });
      return list;
    }
    function aiNearestVent(p) {
      var best = null, bestD = Infinity, floor = World.floorOf(p.y);
      World.vents.forEach(function (v) {
        var d = distance(p, v);
        if (d < bestD && World.floorOf(v.y) === floor) { bestD = d; best = v; }
      });
      return best ? { vent: best, d: bestD } : null;
    }
    // 킬을 한 가라지는 시신에서 멀어져요: 가까운 벤트로 숨거나, 먼 미션 장소로 가서 일하는 척해요.
    function mafiaFlee(room, p, time, victim) {
      p.ai.fleeUntil = time + 7000;
      var near = aiNearestVent(p);
      if (near && near.d < 260 && random() < 0.55) { setGoal(p, { x: near.vent.x, y: near.vent.y, key: 'vent', kind: 'vent' }); return; }
      var floor = World.floorOf(p.y);
      var far = World.stations.filter(function (s) { return World.floorOf(s.y) === floor && distance(s, victim) > 900; });
      if (!far.length) far = World.stations;
      var fake = far[Math.floor(random() * far.length)];
      var approach = World.approachPoint(fake, p) || fake;
      setGoal(p, { x: approach.x, y: approach.y, key: 'fake:' + fake.id, kind: 'fake', id: fake.id });
      p.ai.fakeUntil = time + 6000 + random() * 5000;
    }
    function aiThink(room, p, time) {
      var goal = p.ai.goal;
      if (p.alive) {
        aiObserve(room, p, time);
        var body = room.bodies.filter(function (b) { return visible(p, b, room); }).sort(function (a, b) { return distance(p, a) - distance(p, b); })[0];
        // 가라지는 시신을 보고도 대부분 모른 척 지나가요. (가끔 먼저 신고해서 결백한 척해요.)
        if (body && p.role === 'mafia') {
          if (p.ai.bodyFor !== body.id) { p.ai.bodyFor = body.id; p.ai.bodyReport = random() < 0.3; }
          if (!p.ai.bodyReport) body = null;
        }
        if (body) {
          if (distance(p, body) <= C.REPORT_RANGE && lineClear(p, body)) { report(room, p, time, null); return; }
          setGoal(p, { x: body.x, y: body.y, key: 'body:' + body.id, kind: 'report' }); return;
        }
        if (room.sabotage && (p.role === 'citizen' || p.ai.helpRepair)) {
          if (room.sabotage.type === 'lights') {
            var panel = World.systems.lights;
            setGoal(p, { x: panel.x, y: panel.y, key: 'lights', kind: 'repair' });
            if (distance(p, panel) <= C.USE_RANGE - 15) use(room, p, time, null);
            return;
          }
          var panels = World.systems.reactor;
          var costs = panels.map(function (panel, index) {
            var assigned = 0;
            room.players.forEach(function (other) {
              if (other.id !== p.id && other.alive && other.ai.goal && other.ai.goal.key === 'reactor:' + index) assigned += 1;
            });
            var hold = room.sabotage.panels[index];
            return distance(p, panel) + assigned * 1600 + (hold.until > time && hold.by !== p.id ? 3000 : 0);
          });
          var chosen = costs[0] <= costs[1] ? 0 : 1;
          if (goal && goal.kind === 'repair' && goal.panel !== undefined) {
            var existingHold = room.sabotage.panels[goal.panel];
            // Stay on a panel already held by this bot; do not oscillate when
            // the other helper arrives at the distant second panel.
            if (existingHold.by === p.id && existingHold.until > time) chosen = goal.panel;
          }
          var control = panels[chosen];
          setGoal(p, { x: control.x, y: control.y, key: 'reactor:' + chosen, kind: 'repair', panel: chosen });
          if (distance(p, control) <= C.USE_RANGE - 15) use(room, p, time, null);
          return;
        }
      }
      if (p.role === 'mafia') {
        if (!p.alive) { p.ai.goal = null; return; }
        if (!room.sabotage && time >= room.sabotageUntil && random() < 0.12) {
          p.ai.helpRepair = random() < 0.2;
          sabotage(room, p, random() < 0.78 ? 'lights' : 'reactor', time, null);
        }
        // 도망 중에 벤트로 향하는 길: 아무도 안 볼 때만 들어가요.
        if (goal && goal.kind === 'vent') {
          if (time > p.ai.fleeUntil) { p.ai.goal = null; goal = null; }
          else if (distance(p, goal) > 70) return;
          else {
            var watched = Array.from(room.players.values()).some(function (q) { return q.alive && q.role !== 'mafia' && visible(q, p, room); });
            if (!watched && p.ventUntil <= time) vent(room, p, time, null);
            p.ai.goal = null; p.ai.path = []; goal = null;
          }
        }
        if (p.killUntil <= time && !(p.ai.fleeUntil > time)) {
          var targets = Array.from(room.players.values()).filter(function (q) { return q.alive && q.role !== 'mafia'; }).map(function (q) {
            var witnesses = 0, nearbyMafia = 0;
            room.players.forEach(function (observer) {
              if (!observer.alive || observer.id === p.id || observer.id === q.id) return;
              if (observer.role !== 'mafia' && visible(observer, p, room) && visible(observer, q, room)) witnesses += 1;
              if (observer.role === 'mafia' && distance(observer, q) < 420) nearbyMafia += 1;
            });
            return { player: q, score: distance(p, q) + witnesses * 520 + nearbyMafia * 520 };
          }).sort(function (a, b) { return a.score - b.score; });
          var victim = targets[0] && targets[0].player;
          if (victim) {
            var witnesses = Array.from(room.players.values()).some(function (q) {
              return q.alive && q.role === 'citizen' && q.id !== victim.id && visible(q, p, room) && visible(q, victim, room);
            });
            if (distance(p, victim) <= C.KILL_RANGE && lineClear(p, victim) && !witnesses) {
              kill(room, p, time, null); p.ai.goal = null; p.ai.path = [];
              mafiaFlee(room, p, time, victim);
              return;
            }
            if (!witnesses || distance(p, victim) > 130) {
              setGoal(p, { x: victim.x, y: victim.y, key: 'hunt:' + victim.id, kind: 'hunt' }); return;
            }
          }
        }
        // 일하는 척: 가짜 미션 장소에 도착하면 실제로 몇 초간 미션을 하는 모습을 보여요.
        if (goal && goal.kind === 'fake' && goal.id !== undefined && distance(p, goal) <= 65) {
          var fakeStation = stationFor(goal.id);
          if (fakeStation && distance(p, fakeStation) <= 95) {
            if (!p.attempt || p.attempt.id !== goal.id) {
              beginTask(room, p, fakeStation, time);
              p.ai.taskUntil = time + 4000 + random() * 5000; p.ai.fakeUntil = p.ai.taskUntil + 500;
            } else if (time >= p.ai.taskUntil) {
              completeTask(room, p, goal.id, time, null);
              p.ai.fakeUntil = 0; p.ai.goal = null; goal = null;
            }
          }
        }
        if (!goal || goal.kind !== 'fake' || (distance(p, goal) < 70 && time >= p.ai.fakeUntil)) {
          var fakeChoices = World.stations.map(function (station) {
            var nearby = 0;
            room.players.forEach(function (other) { if (other.id !== p.id && other.alive && other.role === 'mafia' && distance(other, station) < 520) nearby += 1; });
            return { station: station, score: distance(p, station) + nearby * 650 };
          }).sort(function (a, b) { return a.score - b.score; });
          var shortlist = fakeChoices.slice(0, Math.min(4, fakeChoices.length));
          var fake = shortlist[Math.floor(random() * shortlist.length)].station;
          var fakeApproach = World.approachPoint(fake, p) || fake;
          setGoal(p, { x: fakeApproach.x, y: fakeApproach.y, key: 'fake:' + fake.id, kind: 'fake', id: fake.id });
          p.ai.fakeUntil = time + 5000 + random() * 6000;
        }
        return;
      }
      // 알곡: 방금 의심스러운 장면(벤트 등)을 직접 봤다면 긴급회의를 열러 가요.
      if (p.alive && p.ai.alarm && p.emergency && !room.sabotage) {
        var culprit = room.players.get(p.ai.alarm);
        if (culprit && culprit.alive) {
          setGoal(p, { x: World.meeting.x, y: World.meeting.y, key: 'meeting', kind: 'meeting' });
          if (distance(p, World.meeting) <= C.USE_RANGE - 15) use(room, p, time, null);
          return;
        }
        p.ai.alarm = null;
      }
      var remaining = p.tasks.filter(function (id) { return !p.done.has(id); });
      if (!remaining.length) { p.ai.goal = null; return; }
      var threats = p.alive ? aiThreats(room, p, time) : [];
      // 수상한 사람이 곁에 다가오면 하던 일을 접고 다른 곳으로 피해요.
      if (goal && goal.kind === 'task' && threats.some(function (t) { return t.now && (distance(p, t) < 220 || distance(goal, t) < 200); })) { p.ai.goal = null; goal = null; }
      if (!goal || goal.kind !== 'task' || p.done.has(goal.id)) {
        var tasks = remaining.map(function (id) {
          var station = stationFor(id), crowd = 0, claimed = 0, danger = 0;
          room.players.forEach(function (other) {
            if (other.id === p.id || !other.alive) return;
            if (other.ai.goal && other.ai.goal.id === id) claimed += 1;
            if (distance(other, station) < 115) crowd += 1;
          });
          threats.forEach(function (t) { danger += Math.max(0, 600 - distance(station, t)) * 1.5; });
          // Nearby unfinished work is preferred, but teammates are distributed between rooms.
          return { station: station, score: distance(p, station) + claimed * 230 + Math.max(0, crowd - 1) * 42 + danger };
        }).sort(function (a, b) { return a.score - b.score; });
        var station = tasks[0] && tasks[0].station;
        var approach = World.approachPoint(station, p) || station;
        setGoal(p, { x: approach.x, y: approach.y, key: 'task:' + station.id, kind: 'task', id: station.id });
      }
      goal = p.ai.goal;
      if (distance(p, goal) <= 65 && distance(p, stationFor(goal.id)) <= 95) {
        if (!p.attempt || p.attempt.id !== goal.id) {
          beginTask(room, p, stationFor(goal.id), time);
          p.ai.taskUntil = time + 4000 + random() * 5000;
        }
        if (time >= p.ai.taskUntil) completeTask(room, p, goal.id, time, null);
      }
    }
    function tick() {
      if (closed) return;
      var time = now();
      var dt = Math.max(0, Math.min(0.15, (time - previousTick) / 1000));
      previousTick = time;
      sessions.forEach(function (session, token) {
        if (!session.socket && session.disconnectedAt !== null) {
          if (session.room && time - session.disconnectedAt >= C.DISCONNECT_MS) {
            var room = rooms.get(session.room);
            if (!room) session.room = null;
            else if (room.phase === 'lobby' || room.phase === 'ended') removePlayer(room, session.id);
          }
          if (!session.room && time - session.disconnectedAt >= C.SESSION_MS) sessions.delete(token);
        }
      });
      rooms.forEach(function (room) {
        if (!humansOnline(room)) {
          if (room.phase === 'lobby') { deleteRoom(room); return; }
          if (room.emptySince === null) room.emptySince = time;
          if (time - room.emptySince >= C.EMPTY_MS) deleteRoom(room);
          return;
        }
        room.emptySince = null;
        if (room.phase === 'discussion' && time >= room.meeting.until) {
          room.phase = 'voting'; room.meeting.until += C.VOTE_MS;
          notice(room, '투표 시간이에요. 의심되는 친구 또는 건너뛰기를 선택해 주세요.');
        }
        if (room.phase === 'voting' && time >= room.meeting.until) finishMeeting(room, time);
        if (room.phase === 'playing') {
          if (room.sabotage && room.sabotage.type === 'reactor') {
            repairReactor(room, time);
            if (room.sabotage && time >= room.sabotage.until) { endGame(room, 'mafia', '원자로를 제시간에 안정시키지 못했어요.'); return; }
          }
          room.players.forEach(function (p) {
            if (room.phase !== 'playing') return;
            if (p.bot) {
              if (time >= p.ai.nextThink) { p.ai.nextThink = time + 350 + random() * 200; aiThink(room, p, time); }
              if (room.phase === 'playing') followGoal(p, time, dt);
            } else if (connected(p) && time - p.lastInput <= C.INPUT_STALE_MS) move(p, p.input, dt);
            useStairs(p, time);
            if (p.attempt) {
              var station = stationFor(p.attempt.id);
              if (!station || distance(p, station) > C.USE_RANGE + 35 || time - p.attempt.started > C.TASK_MAX_MS) p.attempt = null;
            }
          });
        } else if (room.phase === 'discussion' || room.phase === 'voting') {
          room.players.forEach(function (p) { if (p.bot) aiMeeting(room, p, time); });
        }
        broadcast(room, time);
      });
    }

    function onConnection(socket) {
      if (closed) return;
      if (connections.size >= C.MAX_SESSIONS) {
        socket.emit('errorMsg', '접속자가 많아요. 잠시 후 다시 시도해 주세요.');
        if (typeof socket.disconnect === 'function') socket.disconnect(true);
        return;
      }
      var connection = { socket: socket, session: null, credit: 100, rateAt: now(), actions: Object.create(null) };
      connections.add(connection);
      function allowed(event) {
        // 이동 입력은 항상 최신 값 하나만 덮어쓰는 가벼운 처리예요. 12ms 간격 제한 때문에 '멈춤'이나 방향 전환 입력이 버려지면 캐릭터가 계속 미끄러져서 제한하지 않아요.
        if (event === 'input') return true;
        var time = now();
        connection.credit = Math.min(100, connection.credit + Math.max(0, time - connection.rateAt) * 0.05);
        connection.rateAt = time;
        var cost = event === 'input' ? 1 : 3;
        if (connection.credit < cost) return false;
        connection.credit -= cost;
        // A second small per-action bound prevents expensive game actions from
        // monopolizing the event loop. Repeated use still supports held panels.
        var gap = event === 'input' ? 12 : event === 'use' ? 100 : event === 'hello' ? 300 : 150;
        if (connection.actions[event] !== undefined && time - connection.actions[event] < gap) return false;
        connection.actions[event] = time;
        return true;
      }
      function ensureSession(data) {
        if (connection.session) return connection.session.socket === socket ? connection.session : null;
        if (sessions.size >= C.MAX_SESSIONS) { socket.emit('errorMsg', '접속자가 많아요. 잠시 후 다시 시도해 주세요.'); return null; }
        var session = {
          token: randomHex(24), id: 'p_' + randomHex(8), socket: socket,
          name: cleanName(data.name), color: cleanColor(data.color), room: null,
          disconnectedAt: null, lastChat: undefined
        };
        sessions.set(session.token, session); connection.session = session;
        emit(session, 'welcome', { token: session.token, id: session.id, room: null });
        return session;
      }
      function hello(data) {
        var token = typeof data.token === 'string' && /^[a-f0-9]{48}$/.test(data.token) ? data.token : null;
        var existing = token ? sessions.get(token) : null;
        if (existing && connection.session && connection.session !== existing) {
          // A socket cannot change identities after joining a room.
          return error(connection.session, '이미 연결된 플레이어예요. 새 연결에서 다시 시도해 주세요.');
        }
        if (existing) {
          var previous = existing.socket;
          if (previous && previous !== socket) previous.emit('notice', '새 연결로 게임을 이어갑니다.');
          existing.socket = socket; existing.disconnectedAt = null;
          connection.session = existing;
          var room = rooms.get(existing.room);
          emit(existing, 'welcome', { token: existing.token, id: existing.id, room: room && room.players.has(existing.id) ? room.code : null });
          if (room) { room.emptySince = null; hostTransfer(room); broadcast(room, now()); }
          return;
        }
        var session = ensureSession(data);
        if (!session) return;
        if (!session.room) { session.name = cleanName(data.name === undefined ? session.name : data.name); session.color = cleanColor(data.color === undefined ? session.color : data.color); }
        else {
          var joined = rooms.get(session.room);
          if (joined) broadcast(joined, now());
        }
      }
      var handlers = {
        hello: hello,
        create: function (data, session) { createRoom(session, data); },
        join: function (data, session) { joinRoom(session, data); },
        quick: function (data, session) {
          if (session.room) return error(session, '먼저 현재 방에서 나가 주세요.');
          var available = Array.from(rooms.values()).filter(function (room) { return room.public && room.phase === 'lobby' && (room.players.size < C.MAX_PLAYERS || Array.from(room.players.values()).some(function (p) { return p.bot; })) && humansOnline(room); });
          available.sort(function (a, b) { return b.players.size - a.players.size; });
          if (available[0]) joinRoom(session, Object.assign({}, data, { code: available[0].code }));
          else {
            var created = createRoom(session, Object.assign({}, data, { solo: false, public: true }));
            if (created) {
              for (var i = 0; i < 5; i += 1) newPlayer(null, true, created);
              broadcast(created, now());
            }
          }
        },
        leave: function (_, session, room) { if (room) removePlayer(room, session.id); },
        addAI: function (_, session, room) {
          if (room.host !== session.id || room.phase !== 'lobby') return error(session, '대기실의 방장만 AI를 추가할 수 있어요.');
          if (room.players.size >= C.MAX_PLAYERS) return error(session, '최대 12명까지 함께할 수 있어요.');
          newPlayer(null, true, room); broadcast(room, now());
        },
        removeAI: function (_, session, room) {
          if (room.host !== session.id || room.phase !== 'lobby') return error(session, '대기실의 방장만 AI를 제거할 수 있어요.');
          var bots = Array.from(room.players.values()).filter(function (p) { return p.bot; });
          if (bots.length) { room.players.delete(bots[bots.length - 1].id); broadcast(room, now()); }
        },
        start: function (_, session, room) {
          if (room.host !== session.id || room.phase !== 'lobby') return error(session, '대기실의 방장만 시작할 수 있어요.');
          if (room.players.size < C.MIN_PLAYERS || room.players.size > C.MAX_PLAYERS) return error(session, '4~12명이 모이면 시작할 수 있어요.');
          startGame(room); broadcast(room, now());
        },
        lobby: function (_, session, room) {
          if (room.host !== session.id || room.phase !== 'ended') return error(session, '게임이 끝나면 방장이 대기실로 돌아갈 수 있어요.');
          resetLobby(room);
        },
        input: function (data, session, room, p) {
          if (room.phase !== 'playing') return;
          if (typeof data.x !== 'number' || typeof data.y !== 'number' || !Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
          p.input = { x: Math.max(-1, Math.min(1, data.x)), y: Math.max(-1, Math.min(1, data.y)) };
          p.lastInput = now();
        },
        use: function (_, session, room, p) { use(room, p, now(), session); },
        missionDone: function (data, session, room, p) { completeTask(room, p, data.id, now(), session); },
        kill: function (_, session, room, p) { kill(room, p, now(), session); },
        report: function (_, session, room, p) { report(room, p, now(), session); },
        vent: function (_, session, room, p) { vent(room, p, now(), session); },
        spoil: function (_, session, room, p) { spoil(room, p, now(), session); },
        sabotage: function (data, session, room, p) { sabotage(room, p, data.type, now(), session); },
        vote: function (data, session, room, p) { vote(room, p, data.target, session); },
        pick: function (data, session, room, p) { ability(room, p, data.target, session); },
        chat: function (data, session, room, p) { chat(room, p, data.text, now(), session); }
      };
      Object.keys(handlers).forEach(function (event) {
        socket.on(event, function (payload) {
          if (closed || !allowed(event)) return;
          var data = object(payload);
          try {
            if (event === 'hello') { hello(data); return; }
            var session = ensureSession(data);
            if (!session || session.socket !== socket) return;
            var room = rooms.get(session.room);
            var p = room && room.players.get(session.id);
            if (!['create', 'join', 'quick', 'leave'].includes(event) && (!room || !p)) return error(session, '먼저 방에 입장해 주세요.');
            handlers[event](data, session, room, p);
          } catch (failure) {
            if (typeof options.onError === 'function') options.onError(failure);
            else if (typeof console !== 'undefined' && console.error) console.error('[MimiEngine]', failure);
            socket.emit('errorMsg', '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
          }
        });
      });
      socket.on('disconnect', function () {
        connections.delete(connection);
        var session = connection.session;
        if (!session || session.socket !== socket) return;
        session.socket = null; session.disconnectedAt = now();
        var room = rooms.get(session.room);
        if (room) {
          var p = room.players.get(session.id);
          if (p) p.input = { x: 0, y: 0 };
          hostTransfer(room);
          if (!humansOnline(room)) {
            if (room.phase === 'lobby') { deleteRoom(room); return; }
            if (room.emptySince === null) room.emptySince = now();
          }
          broadcast(room, now());
        }
      });
    }
    io.on('connection', onConnection);
    if (options.autoTick !== false) {
      timer = setInterval(tick, C.TICK_MS);
      if (timer && typeof timer.unref === 'function') timer.unref();
    }
    return {
      rooms: rooms, sessions: sessions, tick: tick,
      snapshot: function (code, id) {
        var room = rooms.get(code), player = room && room.players.get(id);
        return player ? snapshot(room, player, now()) : null;
      },
      close: function () {
        closed = true;
        if (timer) clearInterval(timer);
        if (typeof io.off === 'function') io.off('connection', onConnection);
        rooms.clear(); sessions.clear(); connections.clear();
      },
      constants: C
    };
  }
  // CommonJS stays callable exactly as the unchanged server.js expects.
  // The same function also supports window.MimiEngine.attach(localIO).
  attach.attach = attach;
  attach.constants = C;
  attach.world = World;
  attach.findPath = findPath;
  attach.lineClear = lineClear;
  return attach;
});
