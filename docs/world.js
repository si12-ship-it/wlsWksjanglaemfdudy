/* MIMI MAFIA mansion geometry. Shared by the renderer and authoritative engine. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MimiWorld = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var width = 3000; // 동쪽 마당(x 2330~2910)까지 포함해 넓혔어요.
  var height = 3500;
  // 2층은 같은 좌표계의 아래쪽(y + floorHeight) 별도 구역이에요. 1층과 2층은 계단으로만 이어져요.
  var floorHeight = 1800;
  var floorSpan = 1700;
  var F = floorHeight;
  var playerRadius = 14;
  // The order is also the mission room order: mission id % 11.
  var rooms = [
    { id: 'ballroom', name: '무도회장', x: 290, y: 990, w: 1230, h: 610, color: '#b79373' },
    { id: 'library', name: '서재', x: 1600, y: 470, w: 320, h: 310, color: '#8f7865' },
    { id: 'lounge', name: '응접실', x: 1970, y: 520, w: 320, h: 450, color: '#ac8987' },
    { id: 'security', name: '보안실', x: 1600, y: 1100, w: 620, h: 450, color: '#7b9494' },
    { id: 'electrical', name: '전기실', x: 1710, y: 100, w: 210, h: 340, color: '#b2a077' },
    { id: 'storage', name: '창고', x: 770, y: 700, w: 260, h: 260, color: '#a28d76' },
    { id: 'greenhouse', name: '온실', x: 1240, y: 340, w: 320, h: 320, color: '#8caa86' },
    { id: 'infirmary', name: '의무실', x: 1170, y: 700, w: 390, h: 260, color: '#b5beb1' },
    { id: 'garden', name: '정원', x: 150, y: 140, w: 540, h: 410, color: '#7f9b77' },
    { id: 'boiler', name: '보일러실', x: 290, y: 700, w: 450, h: 260, color: '#a98068' },
    { id: 'workshop', name: '작업실', x: 1970, y: 100, w: 320, h: 390, color: '#a69b80' }
  ];
  // Corridors overlap the rooms, not merely touch their walls. Their union is
  // the floor; there are no invisible door collisions or disconnected islands.
  var corridors = [
    { x: 110, y: 700, w: 150, h: 900 },
    { x: 740, y: 430, w: 480, h: 230 },
    { x: 450, y: 940, w: 100, h: 70 },
    { x: 920, y: 940, w: 100, h: 70 },
    { x: 1240, y: 940, w: 110, h: 70 },
    { x: 1500, y: 1270, w: 120, h: 110 },
    { x: 240, y: 1310, w: 70, h: 110 },
    { x: 170, y: 540, w: 80, h: 190 },
    { x: 240, y: 820, w: 80, h: 100 },
    { x: 720, y: 740, w: 70, h: 90 },
    { x: 1030, y: 760, w: 150, h: 110 },
    { x: 670, y: 440, w: 100, h: 110 },
    { x: 1190, y: 490, w: 90, h: 90 },
    { x: 870, y: 640, w: 90, h: 70 },
    { x: 1550, y: 530, w: 70, h: 90 },
    { x: 1550, y: 330, w: 180, h: 110 },
    { x: 1910, y: 120, w: 70, h: 120 },
    { x: 2090, y: 480, w: 100, h: 60 },
    { x: 1900, y: 650, w: 80, h: 120 },
    { x: 2070, y: 950, w: 150, h: 170 }
  ];
  // ---- 2층 복도 (회랑·발코니·침실·손님방·다락방·기록 보관실을 잇는 문턱) ----
  [
    { x: 860, y: 900, w: 140, h: 120 },
    { x: 480, y: 1240, w: 110, h: 110 },
    { x: 1000, y: 1240, w: 110, h: 110 },
    { x: 1285, y: 1240, w: 85, h: 110 },
    { x: 1500, y: 1080, w: 220, h: 100 }
  ].forEach(function (c) { corridors.push({ x: c.x, y: c.y + F, w: c.w, h: c.h }); });
  // ---- 마당 출입구: 응접실 동쪽 문, 보안실 동쪽 문 ----
  corridors.push({ x: 2280, y: 700, w: 70, h: 100 });
  corridors.push({ x: 2200, y: 1260, w: 150, h: 100 });
  var obstacles = [
    { x: 340, y: 1215, w: 100, h: 70, kind: 'piano' },
    { x: 1220, y: 1290, w: 100, h: 65, kind: 'table' },
    { x: 1712, y: 565, w: 90, h: 50, kind: 'bookshelf' },
    { x: 2080, y: 725, w: 100, h: 65, kind: 'sofa' },
    { x: 1870, y: 1305, w: 85, h: 65, kind: 'desk' },
    { x: 1765, y: 225, w: 100, h: 65, kind: 'generator' },
    { x: 880, y: 794, w: 40, h: 32, kind: 'crates' },
    { x: 1350, y: 478, w: 95, h: 56, kind: 'planter' },
    { x: 1315, y: 815, w: 100, h: 55, kind: 'bed' },
    { x: 370, y: 325, w: 100, h: 65, kind: 'fountain' },
    { x: 470, y: 810, w: 95, h: 60, kind: 'boiler' },
    { x: 2080, y: 275, w: 100, h: 65, kind: 'workbench' }
  ];
  // ---- 2층 가구 ----
  [
    { x: 560, y: 1015, w: 140, h: 55, kind: 'bookshelf' },
    { x: 620, y: 1170, w: 110, h: 60, kind: 'sofa' },
    { x: 700, y: 760, w: 115, h: 65, kind: 'planter' },
    { x: 1100, y: 760, w: 115, h: 65, kind: 'planter' },
    { x: 450, y: 1455, w: 110, h: 60, kind: 'bed' },
    { x: 1030, y: 1420, w: 90, h: 60, kind: 'desk' },
    { x: 1370, y: 1430, w: 90, h: 50, kind: 'crates' },
    { x: 1850, y: 1020, w: 140, h: 55, kind: 'bookshelf' },
    { x: 2000, y: 1180, w: 100, h: 65, kind: 'table' }
  ].forEach(function (o) { obstacles.push({ x: o.x, y: o.y + F, w: o.w, h: o.h, kind: o.kind }); });
  // ---- 마당 가구·조경 ----
  [
    { x: 2575, y: 962, w: 100, h: 65, kind: 'fountain' },
    { x: 2365, y: 372, w: 95, h: 56, kind: 'planter' },
    { x: 2770, y: 372, w: 95, h: 56, kind: 'planter' },
    { x: 2790, y: 1100, w: 95, h: 56, kind: 'planter' },
    { x: 2365, y: 1378, w: 95, h: 56, kind: 'planter' },
    { x: 2690, y: 560, w: 100, h: 65, kind: 'table' },
    { x: 2845, y: 770, w: 40, h: 32, kind: 'crates' }
  ].forEach(function (o) { obstacles.push(o); });
  var stationKinds = ['music', 'book', 'tea', 'security', 'electric', 'crate', 'plant', 'medical', 'garden', 'boiler', 'tool'];
  var stations = [];
  for (var id = 0; id < 48; id += 1) {
    var room = rooms[id % rooms.length];
    var slot = Math.floor(id / rooms.length);
    var points = [
      [room.x + 65, room.y + 65],
      [room.x + room.w - 65, room.y + 65],
      [room.x + 65, room.y + room.h - 65],
      [room.x + room.w - 65, room.y + room.h - 65],
      [room.x + room.w / 2, room.y + 60]
    ];
    stations.push({ id: id, x: points[slot][0], y: points[slot][1], room: room.id, kind: stationKinds[id % rooms.length] });
  }
  // 2층 방은 1층 방 11개 뒤에 붙여요. (위의 미션 장소 배치는 1층 방 기준이라 번호가 바뀌지 않아요.)
  [
    { id: 'gallery', name: '2층 회랑', x: 260, y: 980, w: 1290, h: 320, color: '#a98b70' },
    { id: 'balcony', name: '2층 발코니', x: 260, y: 675, w: 1290, h: 270, color: '#8aa07f' },
    { id: 'master', name: '2층 주인 침실', x: 270, y: 1315, w: 560, h: 300, color: '#b48f8a' },
    { id: 'guestroom', name: '2층 손님방', x: 860, y: 1315, w: 380, h: 300, color: '#a8977a' },
    { id: 'attic', name: '2층 다락방', x: 1270, y: 1315, w: 340, h: 300, color: '#9a8468' },
    { id: 'archive', name: '2층 기록 보관실', x: 1650, y: 980, w: 670, h: 500, color: '#8d9a8a' }
  ].forEach(function (r) { rooms.push({ id: r.id, name: r.name, x: r.x, y: r.y + F, w: r.w, h: r.h, color: r.color, floor: 2 }); });
  // 마당은 바깥이라 벽 대신 울타리가 둘러져 있어요. 방 목록 맨 끝에 붙여서 기존 미션 방 번호는 그대로예요.
  rooms.push({ id: 'yard', name: '마당', x: 2330, y: 330, w: 580, h: 1120, color: '#6f8f5c', outdoor: true });
  // 일부 미션을 2층으로 옮겨요. id는 그대로라 저장된 미션 배정은 안전해요.
  var upstairs = {
    44: ['gallery', 360, 1060], 45: ['gallery', 1450, 1060], 46: ['guestroom', 950, 1400], 47: ['archive', 1780, 1070],
    22: ['master', 360, 1400], 33: ['master', 740, 1535], 21: ['attic', 1520, 1520], 11: ['archive', 2240, 1070]
  };
  Object.keys(upstairs).forEach(function (key) {
    var st = stations[Number(key)], at = upstairs[key];
    st.room = at[0]; st.x = at[1]; st.y = at[2] + F; st.floor = 2;
  });
  // 일부 미션을 마당으로 옮겨요. id는 그대로라 저장된 미션 배정은 안전해요. (missions.js의 yardMissions와 같은 id)
  var yardStations = { 19: [2445, 500], 41: [2820, 520], 13: [2830, 1000], 43: [2420, 1030], 36: [2800, 1330] };
  Object.keys(yardStations).forEach(function (key) {
    var st = stations[Number(key)], at = yardStations[key];
    st.room = 'yard'; st.x = at[0]; st.y = at[1];
  });
  var stationColliders = stations.map(function (station) {
    return { x: station.x - 14, y: station.y - 12, w: 28, h: 24, kind: 'station', missionId: station.id };
  });
  var solids = obstacles.concat(stationColliders);
  var vents = [
    { x: 300, y: 270 },
    { x: 2130, y: 405 },
    { x: 185, y: 1520 },
    { x: 2100, y: 1410 }
  ];
  var spawn = { x: 905, y: 1322 };
  var meeting = { x: 905, y: 1322 };
  // Repair controls are separate from mission stations, so either role can use
  // them without a particular mission assignment. Both reactor panels are needed.
  var systems = {
    lights: { x: 1815, y: 335, room: 'electrical', kind: 'lights' },
    reactor: [
      { x: 515, y: 755, room: 'boiler', kind: 'reactor' },
      { x: 2130, y: 155, room: 'workshop', kind: 'reactor' }
    ]
  };

  // 계단: low는 1층 토막(남쪽에서 진입, 북쪽으로 오름), high는 2층 토막(북쪽에서 진입, 남쪽으로 내려감).
  // arrive는 계단 '바깥쪽' 출입 지점이에요. 계단 안쪽에서는 stairAt/stairLevel로 층이 이어져요.
  var stairs = [
    { id: 'grand', name: '중앙 계단',
      low: { x: 1380, y: 1210, w: 110, h: 80, arrive: { x: 1435, y: 1335 } },
      high: { x: 1380, y: 1210 + F, w: 110, h: 80, arrive: { x: 1435, y: 1165 + F } } },
    { id: 'east', name: '동쪽 계단',
      low: { x: 2060, y: 1330, w: 90, h: 90, arrive: { x: 2105, y: 1465 } },
      high: { x: 2060, y: 1330 + F, w: 90, h: 90, arrive: { x: 2105, y: 1285 + F } } }
  ];
  function floorOf(y) { return y >= floorHeight ? 2 : 1; }

  // ---- 입체 계단 ----
  // 계단은 1층 토막(low)과 2층 토막(high)이 이어진 한 계단이에요.
  // 걸어 올라가면 몸이 서서히 높아지고(stairLevel), 계단 끝(stairAt)에 닿으면 같은 높이의 반대편 토막으로 이어져요.
  // 1층 토막은 남쪽에서 들어가 북쪽으로 오르고, 2층 토막은 북쪽에서 들어가 남쪽으로 내려가는 계단통이에요.
  // T: 끝에서 이어지는 거리, D: 이어진 뒤 안쪽으로 들어가는 거리, SIDE: 옆 난간 두께, rise: 화면에서 보이는 전체 높이(px)
  var stairGeom = { T: 20, D: 8, SIDE: 8, rise: 44 };
  function stairClamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function stairLevel(x, y) {
    var T = stairGeom.T, D = stairGeom.D;
    for (var i = 0; i < stairs.length; i += 1) {
      var st = stairs[i], lo = st.low, hi = st.high, L = lo.h - T, tot = 2 * L - D;
      if (inRect(x, y, lo)) return { stair: st, end: 'low', e: stairClamp((lo.y + lo.h - y) / tot, 0, 1) };
      if (inRect(x, y, hi)) return { stair: st, end: 'high', e: stairClamp((L + (hi.y + hi.h - T - D - y)) / tot, 0, 1) };
    }
    return null;
  }
  // 계단 위에서 몸이 화면상 올라가/내려가 보이는 높이(px). 1층 토막은 위로(-), 2층 토막은 2층 바닥보다 아래로(+).
  function stairLift(x, y) {
    var lv = stairLevel(x, y);
    if (!lv) return 0;
    return lv.end === 'low' ? -lv.e * stairGeom.rise : (1 - lv.e) * stairGeom.rise;
  }
  // 계단 끝(이어지는 선)에 닿았는지 확인해요. 닿으면 같은 높이의 반대편 토막 안쪽으로 보내요.
  function stairAt(x, y) {
    var T = stairGeom.T, D = stairGeom.D;
    for (var i = 0; i < stairs.length; i += 1) {
      var st = stairs[i], lo = st.low, hi = st.high;
      if (x >= lo.x && x <= lo.x + lo.w && y >= lo.y && y <= lo.y + T) return { stair: st, end: 'low', to: { x: x, y: hi.y + hi.h - T - D } };
      if (x >= hi.x && x <= hi.x + hi.w && y >= hi.y + hi.h - T && y <= hi.y + hi.h) return { stair: st, end: 'high', to: { x: x, y: lo.y + T + D } };
    }
    return null;
  }
  // 계단 옆판과 막힌 끝은 벽이라, 옆에서 올라타거나 뒤로 돌아 들어갈 수 없어요.
  stairs.forEach(function (st) {
    var S = stairGeom.SIDE, lo = st.low, hi = st.high;
    [lo, hi].forEach(function (r) {
      solids.push({ x: r.x, y: r.y, w: S, h: r.h, kind: 'stairwall' });
      solids.push({ x: r.x + r.w - S, y: r.y, w: S, h: r.h, kind: 'stairwall' });
    });
    solids.push({ x: lo.x, y: lo.y - 12, w: lo.w, h: 12, kind: 'stairwall' });
    solids.push({ x: hi.x, y: hi.y + hi.h, w: hi.w, h: 12, kind: 'stairwall' });
  });

  function inRect(x, y, rect) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }
  // ---- 빠른 조회용 색인 ----
  // 방·복도·가구를 40px 칸별로 미리 나눠 두고, 점 하나를 확인할 때 그 칸에 걸친 것만 검사해요.
  // 결과는 예전의 전체 순회와 똑같아요. (경계 포함, 가구는 반지름만큼 넓혀서 칸에 등록)
  var IDX = 40;
  var idxCols = Math.ceil(width / IDX), idxRows = Math.ceil(height / IDX);
  var floorIdx = null, solidIdx = null;
  function buildIndex(list, pad) {
    var cells = new Array(idxCols * idxRows);
    for (var i = 0; i < list.length; i += 1) {
      var r = list[i];
      var c0 = Math.max(0, Math.floor((r.x - pad) / IDX)), c1 = Math.min(idxCols - 1, Math.floor((r.x + r.w + pad) / IDX));
      var r0 = Math.max(0, Math.floor((r.y - pad) / IDX)), r1 = Math.min(idxRows - 1, Math.floor((r.y + r.h + pad) / IDX));
      for (var cy = r0; cy <= r1; cy += 1) {
        for (var cx = c0; cx <= c1; cx += 1) {
          var k = cy * idxCols + cx;
          (cells[k] || (cells[k] = [])).push(r);
        }
      }
    }
    return cells;
  }
  function ensureIndex() {
    if (floorIdx) return;
    floorIdx = buildIndex(rooms.concat(corridors), 0);
    solidIdx = buildIndex(solids, playerRadius);
  }
  function cellOf(x, y) {
    var cx = Math.floor(x / IDX), cy = Math.floor(y / IDX);
    if (!(cx >= 0 && cy >= 0 && cx < idxCols && cy < idxRows)) return -1;
    return cy * idxCols + cx;
  }
  function floorAt(x, y) {
    if (!floorIdx) ensureIndex();
    var k = cellOf(x, y);
    if (k < 0) return false;
    var list = floorIdx[k];
    if (!list) return false;
    for (var i = 0; i < list.length; i += 1) if (inRect(x, y, list[i])) return true;
    return false;
  }
  // Point geometry is also used for line-of-sight. Unlike walkable(), it does
  // not inflate walls by a character radius.
  function pointWalkable(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !floorAt(x, y)) return false;
    if (!solidIdx) ensureIndex();
    var list = solidIdx[cellOf(x, y)];
    if (!list) return true;
    for (var i = 0; i < list.length; i += 1) if (inRect(x, y, list[i])) return false;
    return true;
  }
  function walkable(x, y, ghost) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (x < playerRadius || y < playerRadius || x > width - playerRadius || y > height - playerRadius) return false;
    if (ghost) return true;
    if (!solidIdx) ensureIndex();
    var r = playerRadius;
    var diagonal = r * Math.SQRT1_2;
    var offsets = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [diagonal, diagonal], [diagonal, -diagonal], [-diagonal, diagonal], [-diagonal, -diagonal]];
    for (var i = 0; i < offsets.length; i += 1) {
      if (!floorAt(x + offsets[i][0], y + offsets[i][1])) return false;
    }
    var list = solidIdx[cellOf(x, y)];
    if (!list) return true;
    for (var j = 0; j < list.length; j += 1) {
      var o = list[j];
      var nearX = Math.max(o.x, Math.min(x, o.x + o.w));
      var nearY = Math.max(o.y, Math.min(y, o.y + o.h));
      if ((x - nearX) * (x - nearX) + (y - nearY) * (y - nearY) <= r * r) return false;
    }
    return true;
  }
  function roomAt(x, y) {
    for (var i = 0; i < rooms.length; i += 1) if (inRect(x, y, rooms[i])) return rooms[i];
    return null;
  }
  function approachPoint(target, from) {
    // Objects themselves are solid. Choose a walkable spot within use range,
    // preferring the side nearest the approaching character when supplied.
    var offsets = [[0, 60], [0, -60], [-60, 0], [60, 0], [-48, 48], [48, 48], [-48, -48], [48, -48]];
    var candidates = offsets.map(function (offset) { return { x: target.x + offset[0], y: target.y + offset[1] }; })
      .filter(function (point) { return walkable(point.x, point.y); });
    if (from) candidates.sort(function (a, b) {
      return Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y);
    });
    return candidates[0] || null;
  }
  return {
    width: width, height: height, playerRadius: playerRadius,
    floorHeight: floorHeight, floorSpan: floorSpan, stairs: stairs, floorOf: floorOf, stairAt: stairAt,
    stairGeom: stairGeom, stairLevel: stairLevel, stairLift: stairLift,
    rooms: rooms, corridors: corridors, obstacles: obstacles, stations: stations,
    vents: vents, spawn: spawn, meeting: meeting, systems: systems,
    stationColliders: stationColliders, approachPoint: approachPoint,
    walkable: walkable, pointWalkable: pointWalkable, floorAt: floorAt, roomAt: roomAt
  };
});
