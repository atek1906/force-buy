// Online tanpa server game. Semua pemain ketemu lewat relay MQTT publik (WebSocket biasa),
// jadi jalan di WiFi, hotspot, maupun data seluler. Kalau dua HP bisa nyambung langsung
// (WebRTC), data match otomatis pindah ke jalur itu biar delay-nya lebih kecil.
// Relay-nya publik: jangan kirim data pribadi. Pakai ?lobby=nama buat lobi terpisah.
(() => {
  const CFG = Object.assign({
    relays: ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'],
    ice: [{ urls: 'stun:stun.l.google.com:19302' }], direct: true,
  }, window.NET_OPTS);
  const lobby = (new URLSearchParams(location.search).get('lobby') || location.hostname + location.pathname).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'utama';
  const BASE = 'forcebuy2/' + lobby + '/', BEAT = 2000, GONE = 12000, MAXP = 16;
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const enc = new TextEncoder(), dec = new TextDecoder();
  const parse = (s) => { try { return obj(JSON.parse(s)); } catch { return {}; } };

  // Klien MQTT 3.1.1 minimal, QoS 0 saja.
  const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
  const packet = (head, a, b = []) => {
    let n = a.length + b.length; const len = [];
    do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n);
    const u = new Uint8Array(1 + len.length + a.length + b.length);
    u[0] = head; u.set(len, 1); u.set(a, 1 + len.length); u.set(b, 1 + len.length + a.length); return u;
  };
  function relay(url, id, onMsg, onUp) {
    const r = { up: false, seen: new Map(), pub(topic, text) { if (r.up && ws.bufferedAmount < 60000) ws.send(packet(0x30, str(BASE + topic), enc.encode(text))); }, stop() { stopped = true; clearTimeout(re); ws?.close(); } };
    let ws, buf, ping, re, last, tries = 0, stopped = false;
    const start = () => {
      buf = new Uint8Array(0); last = Date.now();
      try { ws = new WebSocket(url, 'mqtt'); } catch { return; }
      const w = ws; w.binaryType = 'arraybuffer';
      const slow = setTimeout(() => { if (w === ws && !r.up) w.close(); }, 9000);
      w.onopen = () => w.send(packet(0x10, [...str('MQTT'), 4, 0x06, 0, 30, ...str('fb' + id + Math.random().toString(36).slice(2, 6)), ...str(BASE + 'p/' + id), ...str('{"x":1}')]));
      w.onmessage = (e) => {
        last = Date.now(); const n = new Uint8Array(e.data), all = new Uint8Array(buf.length + n.length); all.set(buf); all.set(n, buf.length); buf = all;
        for (;;) {
          let len = 0, m = 1, i = 1, d; do { if (i >= buf.length || i > 4) return; d = buf[i++]; len += (d & 127) * m; m *= 128; } while (d & 128);
          if (buf.length < i + len) return;
          const t = buf[0] >> 4, b = buf.subarray(i, i + len); buf = buf.slice(i + len);
          if (t === 2) { if (b[1]) return w.close(); w.send(packet(0x82, [0, 1, ...str(BASE + 'p/+'), 0, ...str(BASE + 's/' + id), 0])); }
          else if (t === 9) { r.up = true; tries = 0; clearTimeout(slow); onUp(r); }
          else if (t === 3) { const k = b[0] * 256 + b[1]; onMsg(dec.decode(b.subarray(2, 2 + k)).slice(BASE.length), dec.decode(b.subarray(2 + k)), r); }
        }
      };
      clearInterval(ping); ping = setInterval(() => { if (w.readyState !== 1) return; if (Date.now() - last > 25000) return w.close(); w.send(new Uint8Array([0xc0, 0])); }, 10000);
      w.onclose = () => { clearTimeout(slow); clearInterval(ping); if (w !== ws) return; r.up = false; if (!stopped) re = setTimeout(start, Math.min(8000, 600 * 2 ** tries++)); };
    };
    start(); return r;
  }

  function open() {
    return new Promise((ok) => {
      const me = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
      const peers = new Map(), info = new Map(), subs = [];
      let mine = {}, snap = [], seq = Date.now(), timer = 0, dead = false, ready = false, lastUp = Date.now();
      const mk = (id, presence) => ({ peer: id, by: null, isMe: id === me, sameTab: id === me, kind: 'viewer', guest: false, presence, updatedAt: Date.now() });
      const tell = (joined, updated, left) => { snap = [...peers.values()]; for (const s of subs) s.fn({ peers: snap, joined, updated, left }); };
      const drop = (id) => { const q = peers.get(id); if (!q || id === me) return; peers.delete(id); info.get(id)?.pc?.close(); info.delete(id); tell([], [], [q]); };
      const live = (f) => f.dc?.readyState === 'open' && Date.now() - f.dcSeen < 5000;

      // Tiap pesan berisi keadaan lengkap + nomor urut, jadi yang dobel atau telat tinggal dibuang.
      const hear = (id, m, r) => {
        if (!/^[0-9a-f]{16}$/.test(id) || id === me) return;
        if (m.x) { const f = info.get(id); if (f && !live(f)) drop(id); return; }
        if (typeof m.n !== 'number') return;
        let f = info.get(id), isNew = !f;
        if (isNew) { if (peers.size >= MAXP) return; info.set(id, f = { n: 0, dcSeen: 0, tries: 0 }); }
        f.at = Date.now(); if (r) r.seen.set(id, f.at); else f.dcSeen = f.at;
        if (m.n <= f.n) return; f.n = m.n;
        const q = mk(id, obj(m.p)); peers.set(id, q); isNew ? tell([q], [], []) : tell([], [q], []);
        if (isNew) { beat(); if (me < id) dial(id); }
      };
      const send = (full) => {
        const text = JSON.stringify({ n: ++seq, p: mine }), need = [];
        for (const [id, f] of info) { if (f.dc?.readyState === 'open' && f.dc.bufferedAmount < 40000) try { f.dc.send(text); } catch {} if (!live(f)) need.push(id); }
        if (!full && !need.length) return;
        const up = relays.filter((r) => r.up), now = Date.now();
        const one = !full && up.find((r) => need.every((id) => now - (r.seen.get(id) || 0) < 5000));
        for (const r of one ? [one] : up) r.pub('p/' + me, text);
      };
      const beat = () => send(true);

      // Jalur langsung (opsional).
      const sig = (id, m) => { for (const r of relays) r.pub('s/' + id, JSON.stringify({ f: me, ...m })); };
      const wire = (id, dc) => { const f = info.get(id); if (!f) return; f.dc = dc; dc.onmessage = (e) => hear(id, parse(e.data), null); dc.onopen = beat; };
      const pcFor = (id, k) => {
        const f = info.get(id); f.pc?.close(); f.dc = null; f.k = k; f.ice = [];
        const pc = f.pc = new RTCPeerConnection({ iceServers: CFG.ice });
        pc.onicecandidate = (e) => { if (e.candidate) sig(id, { k, c: e.candidate.toJSON() }); };
        pc.ondatachannel = (e) => wire(id, e.channel); return pc;
      };
      const dial = async (id) => {
        const f = info.get(id); if (!f || !CFG.direct || !window.RTCPeerConnection || f.tries++ > 3) return; f.dialAt = Date.now();
        try { const k = Math.random().toString(36).slice(2), pc = pcFor(id, k); wire(id, pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(await pc.createOffer()); sig(id, { k, d: pc.localDescription.toJSON() }); } catch (e) { console.warn('langsung:', e.message); }
      };
      const signal = async (m) => {
        const id = String(m.f), f = info.get(id); if (!f || !CFG.direct || !window.RTCPeerConnection) return;
        const flush = async () => { for (const c of f.ice.splice(0)) await f.pc.addIceCandidate(c); };
        try {
          if (m.d?.type === 'offer') { if (f.k === m.k) return; const pc = pcFor(id, m.k); await pc.setRemoteDescription(m.d); await pc.setLocalDescription(await pc.createAnswer()); sig(id, { k: m.k, d: pc.localDescription.toJSON() }); await flush(); }
          else if (m.k !== f.k) return;
          else if (m.d?.type === 'answer') { if (f.pc.signalingState !== 'have-local-offer') return; await f.pc.setRemoteDescription(m.d); await flush(); }
          else if (m.c) { f.ice.push(m.c); if (f.pc.remoteDescription) await flush(); }
        } catch (e) { console.warn('langsung:', e.message); }
      };

      const relays = [];
      const stop = () => { if (dead) return; dead = true; clearInterval(iv); clearTimeout(first); for (const r of relays) { r.pub('p/' + me, '{"x":1}'); r.stop(); } for (const f of info.values()) f.pc?.close(); };
      const room = {
        peers: () => snap, connected: () => !dead,
        onPeers(fn, err) { subs.push({ fn, err }); queueMicrotask(() => fn({ peers: snap, joined: snap, updated: [], left: [] })); return () => {}; },
        async presence(patch) { mine = { ...mine, ...patch }; for (const k in mine) if (mine[k] === null) delete mine[k]; const q = mk(me, mine); peers.set(me, q); if (!timer) timer = setTimeout(() => { timer = 0; if (!dead) send(false); }, 20); tell([], [q], []); },
        // Buat cek: 'langsung' atau 'relay' per pemain.
        routes: () => Object.fromEntries([...info].map(([id, f]) => [id, live(f) ? 'langsung' : 'relay'])),
      };
      const iv = setInterval(() => {
        const now = Date.now(); if (relays.some((r) => r.up) || [...info.values()].some(live)) lastUp = now;
        beat(); for (const [id, f] of info) { if (now - f.at > GONE) drop(id); else if (me < id && !live(f) && now - f.dialAt > 15000) dial(id); }
        if (ready && now - lastUp > 20000) { stop(); for (const s of subs) s.err?.({ code: 'upstream_error', message: 'putus' }); }
      }, BEAT);
      const first = setTimeout(() => { stop(); ok(null); }, 12000);
      peers.set(me, mk(me, mine)); snap = [...peers.values()];
      const onMsg = (topic, text, r) => { if (topic.startsWith('p/')) hear(topic.slice(2), parse(text), r); else signal(parse(text)); };
      for (const u of CFG.relays) relays.push(relay(u, me, onMsg, () => { beat(); if (!ready) { ready = true; clearTimeout(first); ok(room); } }));
      addEventListener('pagehide', (e) => { if (!e.persisted) stop(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden && !dead) beat(); });
    });
  }
  window.claude = { use: async (n) => (n === 'room' ? open() : null) };
})();
