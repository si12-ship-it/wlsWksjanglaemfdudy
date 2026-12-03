/* Offline transport: the same authoritative engine, entirely in this tab. */
(function (root) {
  'use strict';
  let sequence = 0;
  root.createMimiLocalSocket = function () {
    const serverConnections = [];
    const sockets = new Map();
    const io = {
      on(event, fn) { if (event === 'connection') serverConnections.push(fn); return io; },
      emit(event, data) { sockets.forEach(s => s.emit(event, data)); },
      to(room) { return { emit(event, data) { sockets.forEach(s => { if (s.rooms.has(room) || s.id === room) s.emit(event, data); }); } }; },
      sockets: { sockets }
    };
    root.MimiEngine.attach(io);
    const clientHandlers = new Map();
    const serverHandlers = new Map();
    const pending = [];
    const id = 'local-' + (++sequence);
    let ready = false;
    const client = {
      id, connected: true, local: true,
      on(event, fn) {
        if (!clientHandlers.has(event)) clientHandlers.set(event, []);
        clientHandlers.get(event).push(fn);
        return client;
      },
      off(event, fn) {
        clientHandlers.set(event, (clientHandlers.get(event) || []).filter(f => f !== fn));
        return client;
      },
      emit(event, data) {
        if (!ready) { pending.push([event, data]); return client; }
        (serverHandlers.get(event) || []).forEach(fn => fn(data));
        return client;
      },
      disconnect() {
        client.connected = false;
        (serverHandlers.get('disconnect') || []).forEach(fn => fn('client disconnect'));
        sockets.delete(id);
      }
    };
    const server = {
      id, connected: true, data: {}, rooms: new Set([id]),
      handshake: { auth: {}, address: 'local' },
      on(event, fn) {
        if (!serverHandlers.has(event)) serverHandlers.set(event, []);
        serverHandlers.get(event).push(fn);
        return server;
      },
      emit(event, data) { queueMicrotask(() => (clientHandlers.get(event) || []).forEach(fn => fn(data))); return server; },
      join(room) { server.rooms.add(room); },
      leave(room) { server.rooms.delete(room); },
      to(room) { return { emit(event, data) { io.to(room).emit(event, data); } }; },
      disconnect() { client.disconnect(); }
    };
    sockets.set(id, server);
    queueMicrotask(() => {
      serverConnections.forEach(fn => fn(server));
      ready = true;
      (clientHandlers.get('connect') || []).forEach(fn => fn());
      pending.splice(0).forEach(([e, d]) => client.emit(e, d));
    });
    return client;
  };
})(window);
