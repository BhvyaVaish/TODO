// In-memory fake of the Firestore behaviours the sync engine relies on (multi-client, offline queue, local pending writes)
export class FakeCloud {
  constructor() { this.docs = {}; this.clients = new Set(); this.reads = 0; }
  key(uid, col, id) { return uid + "/" + col + "/" + id; }
  adapter(uid) {
    const cloud = this, c = { online: true, queue: [], listeners: [] };
    this.clients.add(c);
    const emit = (cl, col, id, data, pending) => cl.listeners.forEach(l => { if (l.uid === uid && l.col === col) l.cb([{ id, data: JSON.parse(JSON.stringify(data)), pending }]); });
    c.flush = () => { c.online = true; const q = c.queue; c.queue = []; q.forEach(w => { cloud.docs[cloud.key(uid, w.col, w.id)] = w.data; cloud.clients.forEach(cl => { if (cl !== c) emit(cl, w.col, w.id, w.data, false); }); w.res(); }); };
    c.adapter = {
      fetchAll: async col => { if (!c.online) throw new Error("offline"); cloud.reads++; return Object.keys(cloud.docs).filter(k => k.startsWith(uid + "/" + col + "/")).map(k => ({ id: k.split("/")[2], data: JSON.parse(JSON.stringify(cloud.docs[k])) })); },
      listen: (col, cb) => { const l = { uid, col, cb }; c.listeners.push(l);
        const cur = Object.keys(cloud.docs).filter(k => k.startsWith(uid + "/" + col + "/")).map(k => ({ id: k.split("/")[2], data: JSON.parse(JSON.stringify(cloud.docs[k])), pending: false })); if (cur.length) cb(cur);
        return () => { c.listeners = c.listeners.filter(x => x !== l); }; },
      set: (col, id, data) => new Promise(res => {
        const w = { col, id, data: JSON.parse(JSON.stringify(data)), res };
        emit(c, col, id, w.data, true);                    // latency-compensated local echo
        if (c.online) { cloud.docs[cloud.key(uid, col, id)] = w.data; cloud.clients.forEach(cl => { if (cl !== c) emit(cl, col, id, w.data, false); }); res(); } else c.queue.push(w);
      })
    };
    return c;
  }
}
