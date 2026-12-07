/* MIMI MAFIA — shared mission catalogue. Keep ids stable for saved tasks. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MimiMissions = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var rooms = ['ballroom', 'library', 'lounge', 'security', 'electrical', 'storage', 'greenhouse', 'infirmary', 'garden', 'boiler', 'workshop'];
  var entries = [
    ['냉장고 정리', 'fridge', '냉장고를 찾아 유통기한이 빠른 순서대로 정리하기', '🧊'],
    ['우주선 소행성 피하기', 'helm', '장식장 속 우주선 모형을 움직여 소행성을 피하기', '🚀'],
    ['침대 정리', 'bunk', '이층 침대를 찾아 이불 정리 동작 따라하기', '🛏️'],
    ['초상화 감시 장치 확인', 'cctv', '복도 감시 장치의 표시등을 확인하기', '📹'],
    ['저택 전등 복구', 'fusebox', '퓨즈함의 전선을 같은 색끼리 이어 전등 켜기', '🔌'],
    ['여행 트렁크 정리', 'pallet', '여행 트렁크 안에 짐을 규칙대로 쌓기', '📦'],
    ['식물 표본 관찰', 'microscope', '식물 표본 관찰경의 초점을 맞추기', '🔬'],
    ['약탕 온도 재기', 'thermo', '약탕기의 온도를 알맞은 순간에 측정하기', '🌡️'],
    ['식물에 물 주기', 'spigot', '급수 밸브를 찾아 물길을 이어 식물에 물 주기', '💧'],
    ['보일러 압력 조절', 'rods', '지하 보일러의 압력 조절 장치를 고정하기', '☢️'],
    ['태엽 장치 정비', 'engine', '대형 태엽 장치의 회전축을 정비하기', '⚙️'],
    ['수프 끓이기', 'stove', '가스레인지를 찾아 수프 끓이기', '🍲'],
    ['가문의 문장 대조', 'starmap', '가문 문장 도감을 찾아 문양 순서를 기억해 입력하기', '✨'],
    ['빨래 무게 확인', 'laundry', '빨래 바구니를 찾아 무거운 빨래 가려내기', '👕'],
    ['금고 비밀번호 입력', 'keypad', '비밀 금고의 암호를 추리해 입력하기', '🔢'],
    ['샹들리에 밝기 조절', 'power', '샹들리에 조명 밝기를 알맞게 맞추기', '⚡'],
    ['수장고 물품 분류', 'scanner', '수장고 물품의 오래된 명패를 짝 맞추기', '🔍'],
    ['약병 색깔별 정리', 'beakers', '약제장의 유리병을 색깔별로 정리하기', '🧪'],
    ['약 제조', 'medcab', '약품 선반을 찾아 약병을 규칙대로 옮기기', '💊'],
    ['잡초 뽑기', 'weedbed', '화단을 찾아 잡초만 뽑기', '🌿'],
    ['벽난로 장작 채우기', 'fuel', '벽난로에 장작을 알맞게 채우기', '⛽'],
    ['나사 조이기', 'toolbox', '공구함을 찾아 나사 조이기', '🔧'],
    ['접시 닦기', 'sink', '싱크대를 찾아 더러운 접시 닦기', '🫧'],
    ['축음기 선율 맞추기', 'radio', '축음기의 다이얼을 맞춰 오래된 선율 재생하기', '📡'],
    ['오래된 라디오 주파수 맞추기', 'tv', '거실 라디오의 주파수를 맞추기', '📺'],
    ['방문 기록 정리', 'logserver', '비밀 경비실의 방문 기록을 정리하기', '🗄️'],
    ['보일러 상태 확인', 'genctl', '보일러 제어함의 표시등 순서를 확인하기', '🛠️'],
    ['골동품 목록 확인', 'shelf', '골동품 진열장의 물건 개수 세기', '🧮'],
    ['식물 기록 정리', 'datacomp', '온실 관찰 기록을 모아 정리하기', '💾'],
    ['환자 접수', 'reception', '접수대를 찾아 접수 카드의 짝 맞추기', '🪪'],
    ['온실 온도 맞추기', 'thermostat', '온실 온도 조절 장치의 눈금을 맞추기', '🌡️'],
    ['온실 급수 밸브 열기', 'coolant', '온실 급수관의 황동 밸브를 돌리기', '❄️'],
    ['환풍 장식 날개 정렬', 'turbine', '천장 환풍 장식의 날개를 정렬하기', '🌀'],
    ['쌀 계량하기', 'scale', '저울을 찾아 쌀 무게 맞추기', '⚖️'],
    ['태엽 오르골 수리', 'autopilot', '태엽 오르골의 작동 순서를 맞추기', '🛰️'],
    ['사물함 비밀번호 입력', 'lockers', '사물함을 찾아 단서로 비밀번호 추리하기', '🔐'],
    ['가족 초상화 촬영', 'camera', '가족 초상화의 구도를 맞춰 촬영하기', '📷'],
    ['비상 조명 유지', 'battery', '비상 조명의 밝기를 일정하게 유지하기', '🔋'],
    ['대형 서랍장 열기', 'forklift', '무거운 서랍장의 손잡이를 끝까지 당기기', '🚜'],
    ['희귀 표본 보관', 'freezer', '희귀 표본을 보관장 안에 순서대로 배치하기', '🧫'],
    ['의무실 촬영판 맞추기', 'xray', '옛날 진료용 촬영판의 위치를 맞추기', '🩻'],
    ['열매 수확', 'fruittree', '과일나무를 찾아 익은 열매만 따기', '🍎'],
    ['온도계 보정', 'geiger', '오래된 온도계의 눈금을 정확히 보정하기', '📟'],
    ['마당 수도관 수리', 'pipeleak', '새는 마당 수도관을 패치로 수리하기', '💧'],
    ['분리수거', 'trash', '쓰레기통을 찾아 분리수거하기', '🗑️'],
    ['식탁 닦기', 'stains', '얼룩진 식탁을 찾아 닦기', '🧽'],
    ['커피 내리기', 'coffee', '커피머신을 찾아 커피 내리기', '☕'],
    ['자판기 진열 점검', 'vending', '자판기를 찾아 다른 상품 찾아내기', '🥤']
  ];
  // 2층으로 옮겨진 미션 (world.js의 upstairs와 같은 id)
  var upstairs = { 44: 'gallery', 45: 'gallery', 46: 'guestroom', 47: 'archive', 22: 'master', 33: 'master', 21: 'attic', 11: 'archive' };
  // 마당으로 옮겨진 미션 (world.js의 yardStations와 같은 id)
  var yardMissions = { 19: 1, 41: 1, 13: 1, 43: 1, 36: 1 };
  return entries.map(function (entry, id) {
    return { id: id, title: entry[0], room: yardMissions[id] ? 'yard' : (upstairs[id] || rooms[id % rooms.length]), kind: entry[1], description: entry[2], icon: entry[3] };
  });
}));
