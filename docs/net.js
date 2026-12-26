// Online tanpa server game: HP nyambung langsung lewat WebRTC (PeerJS).
// Broker publik PeerJS cuma dipakai buat saling nemuin di awal.
// Orang pertama yang buka Main online jadi titik kumpul, yang lain nyambung ke dia.
// Pakai ?lobby=nama di alamat kalau mau lobi terpisah.
(() => {
  const lobby = (new URLSearchParams(location.search).get('lobby') || location.hostname + location.pathname).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const HUB = 'forcebuy-' + (lobby || 'utama') + '-hub', opts = () => window.PEER_OPTS || {};
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  // Coba jadi titik kumpul. null = id udah dipakai orang lain.
  const claim = (id) => new Promise((ok, no) => {
    const p = id ? new Peer(id, opts()) : new Peer(opts());
    const t = setTimeout(() => { p.destroy(); no(Error('timeout')); }, 9000);
    p.on('open', () => { clearTimeout(t); ok(p); });
    p.on('error', (e) => { if (p.open) return; clearTimeout(t); p.destroy(); e.type === 'unavailable-id' ? ok(null) : no(e); });
  });
  const dial = (p) => new Promise((ok) => {
    const c = p.connect(HUB, { reliable: true, serialization: 'json' }), t = setTimeout(() => done(null), 9000);
    const done = (v) => { clearTimeout(t); p.off('error', bad); if (!v) c.close(); ok(v); }, bad = () => done(null);
    c.on('open', () => done(c)); c.on('error', bad); p.on('error', bad);
  });

  function makeRoom(p, hubConn) {
    const me = p.id, peers = new Map(), subs = [], conns = new Map();
    let mine = {}, snap = [], dirty = false, timer = 0, dead = false;
    const peer = (id, presence) => ({ peer: id, by: null, isMe: id === me, sameTab: id === me, kind: 'viewer', guest: false, presence, updatedAt: Date.now() });
    const tell = (joined, updated, left) => { snap = [...peers.values()]; for (const s of subs) s.fn({ peers: snap, joined, updated, left }); };
    const put = (id, pr) => { const had = peers.has(id), q = peer(id, obj(pr)); peers.set(id, q); had ? tell([], [q], []) : tell([q], [], []); };
    const drop = (id) => { const q = peers.get(id); if (q && id !== me) { peers.delete(id); tell([], [], [q]); } };
    // Tiap pesan berisi keadaan lengkap, jadi aman dilewatin kalau antriannya numpuk.
    const send = (c, m, must) => { if (c.open && (must || !(c.dataChannel?.bufferedAmount > 40000))) c.send(m); };
    const all = (m, not, must) => { for (const [id, c] of conns) if (id !== not) send(c, m, must); };
    const flush = () => { timer = 0; if (dirty) { dirty = false; all({ t: 'p', id: me, p: mine }); } };
    const die = () => { if (dead) return; dead = true; clearInterval(beat); p.destroy(); for (const s of subs) s.err?.({ code: 'upstream_error', message: 'putus' }); };
    const seen = new Map(), beat = setInterval(() => {
      all({ t: 'b' }, null, true);
      for (const [id, c] of conns) if (Date.now() - (seen.get(id) || 0) > 12000) { c.close(); gone(id); }
    }, 2500);
    const gone = (id) => { if (!conns.delete(id)) return; if (hubConn) return die(); drop(id); all({ t: 'x', id }, null, true); };
    const wire = (c) => {
      conns.set(c.peer, c); seen.set(c.peer, Date.now());
      c.on('close', () => gone(c.peer)); c.on('error', () => gone(c.peer));
      c.on('data', (m) => {
        seen.set(c.peer, Date.now()); m = obj(m);
        if (hubConn) { if (m.t === 'hi') for (const id in obj(m.peers)) { if (id !== me) put(id, m.peers[id]); } else if (m.t === 'p' && m.id !== me) put(String(m.id), m.p); else if (m.t === 'x') drop(m.id); }
        else if (m.t === 'p') { put(c.peer, m.p); all({ t: 'p', id: c.peer, p: obj(m.p) }, c.peer); }
      });
    };
    peers.set(me, peer(me, mine)); snap = [...peers.values()];
    if (hubConn) { wire(hubConn); send(hubConn, { t: 'p', id: me, p: mine }, true); }
    else p.on('connection', (c) => c.on('open', () => {
      if (conns.size >= 15) return c.close();
      send(c, { t: 'hi', peers: Object.fromEntries([...peers].map(([id, q]) => [id, q.presence])) }, true); wire(c); put(c.peer, {}); all({ t: 'p', id: c.peer, p: {} }, c.peer, true);
    }));
    p.on('disconnected', () => { if (!dead) setTimeout(() => { if (!p.destroyed && p.disconnected) p.reconnect(); }, 1500); });
    addEventListener('pagehide', () => p.destroy());
    return {
      peers: () => snap, connected: () => !dead,
      onPeers(fn, err) { subs.push({ fn, err }); queueMicrotask(() => fn({ peers: snap, joined: snap, updated: [], left: [] })); return () => {}; },
      async presence(patch) { mine = { ...mine, ...patch }; for (const k in mine) if (mine[k] === null) delete mine[k]; const q = peer(me, mine); peers.set(me, q); dirty = true; if (!timer) timer = setTimeout(flush, 25); tell([], [q], []); },
    };
  }
  async function open() {
    for (let i = 0; i < 4; i++) {
      try {
        const hub = await claim(HUB); if (hub) return makeRoom(hub, null);
        const p = await claim(null), c = await dial(p); if (c) return makeRoom(p, c); p.destroy();
      } catch (e) { console.warn('online:', e.type || e.message); }
      await wait(800 + Math.random() * 1200);
    }
    return null;
  }
  window.claude = { use: async (n) => (n === 'room' ? open() : null) };
})();
