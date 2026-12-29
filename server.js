
require('dotenv').config();

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const { generateNpcReply } = require('./gemini.js');
const { gate, isAuthorized } = require('./auth.js');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  allowRequest: (req, done) => done(null, isAuthorized(req))
});

app.get('/healthz', (req, res) => {
  res.send('ok');
});

app.use(gate);

app.use(express.static(__dirname, { dotfiles: 'deny' }));

const MimiEngine = require('./engine.js');
MimiEngine(io, { generateNpcReply });

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`MIMI MAFIA 서버 실행 중: http://localhost:${PORT}`);
});