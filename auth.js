'use strict';
// 입장 비밀번호. 환경변수 GAME_PASSWORD로 바꿀 수 있고, 빈 값이면 잠금이 꺼진다
const crypto = require('crypto');

const GAME_PASSWORD = process.env.GAME_PASSWORD ?? '1208';
const ALERT_WEBHOOK_URL = process.env.ALERT_WEBHOOK_URL || '';
// 서버만 아는 임의의 키로 서명해서, 쿠키를 직접 만들 수 없게 한다
const AUTH_COOKIE = 'mimi_auth=' + crypto.createHmac('sha256', crypto.randomBytes(32)).update(GAME_PASSWORD).digest('hex');
const isAuthorized = req => !GAME_PASSWORD || String(req.headers.cookie || '').split(';').some(p => p.trim() === AUTH_COOKIE);

// 같은 접속자가 5번 틀리면 15분 잠금. IP를 바꿔 가며 시도하는 경우를 위해 전체 30번 상한도 둔다
const MAX_TRIES = 5, TOTAL_MAX_TRIES = 30, LOCK_MS = 15 * 60 * 1000;
const failures = new Map();

function failureRecord(key) {
  const now = Date.now();
  for (const [k, v] of failures) if (v.resetAt <= now) failures.delete(k);
  if (!failures.has(key)) failures.set(key, { count: 0, resetAt: now + LOCK_MS });
  return failures.get(key);
}

function sendAlert(text) {
  console.warn('[비밀번호 경고] ' + text);
  if (!ALERT_WEBHOOK_URL) return;
  fetch(ALERT_WEBHOOK_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ content: text }), signal: AbortSignal.timeout(5000) })
    .then(r => { if (!r.ok) console.error('알림 전송 실패: HTTP ' + r.status); })
    .catch(e => console.error('알림 전송 실패: ' + e.message));
}

function sendLoginPage(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(`<!doctype html>
<html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MIMI MAFIA · 비밀번호</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:#15172a;font-family:system-ui,sans-serif;color:#f4efe6}
form{width:100%;max-width:320px;padding:32px 24px;border-radius:16px;background:#23263f;text-align:center}
h1{margin:0 0 8px;font-size:28px}
input,button{width:100%;margin-top:12px;padding:14px;border-radius:10px;font:inherit;font-size:18px}
input{border:2px solid #555a80;background:#15172a;color:inherit;text-align:center}
button{border:0;background:#ffcf5c;color:#15172a;font-weight:700;cursor:pointer}
p{margin:0}
.error{margin-top:12px;color:#ff9a9a}
</style></head><body>
<form method="post" action="/login">
<h1>MIMI MAFIA</h1>
<p>비밀번호를 입력해 주세요</p>
<input type="password" name="password" inputmode="numeric" autocomplete="current-password" aria-label="비밀번호" required autofocus>
<button type="submit">들어가기</button>
${message ? `<p class="error" role="alert">${message}</p>` : ''}
</form></body></html>`);
}

function handleLogin(req, res) {
  let body = '';
  req.on('data', d => { body += d; if (body.length > 1024) req.destroy(); });
  req.on('end', () => {
    // Render는 Cloudflare를 거치므로 cf-connecting-ip가 실제 접속 주소
    const ip = String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || 'unknown');
    const mine = failureRecord('ip:' + ip), total = failureRecord('total');
    const isLocked = () => mine.count >= MAX_TRIES || total.count >= TOTAL_MAX_TRIES;
    const locked = () => sendLoginPage(res, 429, '너무 많이 틀렸어요. 15분 뒤에 다시 시도해 주세요.');
    if (isLocked()) return locked(); // 잠긴 동안에는 맞는 비밀번호도 받지 않는다
    if (new URLSearchParams(body).get('password') !== GAME_PASSWORD) {
      mine.count++; total.count++;
      const when = new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
      if (mine.count === MAX_TRIES) { mine.resetAt = Date.now() + LOCK_MS; sendAlert(`🚨 MIMI MAFIA: 비밀번호를 ${MAX_TRIES}번 틀려서 15분간 잠겼어요. (${when}, IP ${ip})`); }
      if (total.count === TOTAL_MAX_TRIES) { total.resetAt = Date.now() + LOCK_MS; sendAlert(`🚨 MIMI MAFIA: 전체 비밀번호 오류가 ${TOTAL_MAX_TRIES}번이라 15분간 모든 로그인을 막았어요. (${when})`); }
      if (isLocked()) return locked();
      return sendLoginPage(res, 401, `비밀번호가 틀렸어요. ${MAX_TRIES - mine.count}번 남았어요.`);
    }
    failures.delete('ip:' + ip);
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    res.writeHead(303, { Location: '/', 'Set-Cookie': AUTH_COOKIE + '; Path=/; HttpOnly; SameSite=Lax' + secure, 'Cache-Control': 'no-store' });
    res.end();
  });
}

// 비밀번호가 적힌 파일 등 서버 전용 파일은 로그인해도 내려주지 않는다
const PRIVATE = /^\/(auth\.js|server\.js|gemini\.js|package(-lock)?\.json|node_modules(\/|$))/i;

function gate(req, res, next) {
  if (req.method === 'POST' && req.path === '/login') return handleLogin(req, res);
  if (!isAuthorized(req)) return sendLoginPage(res, 200);
  let file;
  try { file = require('path').posix.normalize(decodeURIComponent(req.path)); } catch (e) { return res.sendStatus(400); }
  if (PRIVATE.test(file)) return res.sendStatus(404);
  if (req.path === '/login') return res.redirect('/');
  next();
}

module.exports = { gate, isAuthorized };
