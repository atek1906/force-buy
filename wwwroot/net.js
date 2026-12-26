// Pengganti jalur online Claude: lobi lewat WebSocket ke server sendiri.
// Pakai ?lobby=nama di alamat kalau mau lobi terpisah.
(() => {
  const open = () => new Promise((ok) => {
    const lobby = new URLSearchParams(location.search).get('lobby') || '';
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?lobby=' + encodeURIComponent(lobby));
    const peers = new Map(), subs = [];
    let me = '', mine = {}, snap = [], dirty = false, timer = 0;
    const peer = (id, presence) => ({ peer: id, by: null, isMe: id === me, sameTab: id === me, kind: 'viewer', guest: false, presence, updatedAt: Date.now() });
    const tell = (joined, updated, left) => { snap = [...peers.values()]; for (const s of subs) s.fn({ peers: snap, joined, updated, left }); };
    const flush = () => { timer = 0; if (dirty && ws.readyState === 1) { dirty = false; ws.send(JSON.stringify(mine)); } };
    const room = {
      peers: () => snap,
      connected: () => ws.readyState === 1,
      onPeers(fn, err) { subs.push({ fn, err }); queueMicrotask(() => fn({ peers: snap, joined: snap, updated: [], left: [] })); return () => {}; },
      async presence(patch) {
        mine = { ...mine, ...patch }; for (const k in mine) if (mine[k] === null) delete mine[k];
        const p = peer(me, mine); peers.set(me, p); dirty = true; if (!timer) timer = setTimeout(flush, 25); tell([], [p], []);
      },
    };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'hi') { me = m.id; for (const id in m.peers) peers.set(id, peer(id, m.peers[id])); peers.set(me, peer(me, mine)); snap = [...peers.values()]; ok(room); }
      else if (m.t === 'p') { const had = peers.has(m.id), p = peer(m.id, m.p); peers.set(m.id, p); had ? tell([], [p], []) : tell([p], [], []); }
      else if (m.t === 'x') { const p = peers.get(m.id); if (p) { peers.delete(m.id); tell([], [], [p]); } }
    };
    ws.onclose = () => { ok(null); for (const s of subs) s.err?.({ code: 'upstream_error', message: 'putus' }); };
  });
  window.claude = { use: async (n) => (n === 'room' ? open() : null) };
})();
