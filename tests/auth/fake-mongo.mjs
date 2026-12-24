// A small in-memory stand-in for MongoDB, for tests only: it speaks enough of the
// wire protocol (OP_MSG) for the real backend + mongoose to sign users up and log
// them in, including unique indexes. No download, no Atlas cluster, no real data.
// Aggregations and updates are accepted but do nothing; unknown query operators fail loudly.
import net from "net";
import { createRequire } from "module";

const require = createRequire(new URL("../../stumpd-backend/package.json", import.meta.url));
const { serialize, deserialize, ObjectId, Long } = require("bson");

const norm = v => v instanceof ObjectId ? `oid:${v}` : v instanceof Date ? v.getTime() : v;
const same = (a, b) => (a ?? null) === (b ?? null);
const getPath = (doc, path) => path.split(".").reduce((v, k) => v?.[k], doc);

function matchValue(actual, cond) {
  const a = norm(actual);
  const isOps = cond && cond.constructor === Object && Object.keys(cond).some(k => k.startsWith("$"));
  if (!isOps) return Array.isArray(a) ? a.some(x => same(norm(x), norm(cond))) : same(a, norm(cond));
  return Object.entries(cond).every(([op, raw]) => {
    const v = norm(raw);
    switch (op) {
      case "$eq": return same(a, v);
      case "$ne": return !same(a, v);
      case "$in": return raw.some(x => same(a, norm(x)));
      case "$nin": return !raw.some(x => same(a, norm(x)));
      case "$gt": return a > v;
      case "$gte": return a >= v;
      case "$lt": return a < v;
      case "$lte": return a <= v;
      case "$exists": return (actual !== undefined) === !!raw;
      case "$regex": return new RegExp(raw, cond.$options || "").test(a ?? "");
      case "$options": return true;
      default: throw new Error(`fake-mongo: unsupported operator ${op}`);
    }
  });
}
const matches = (doc, filter = {}) => Object.entries(filter).every(([k, cond]) => {
  if (k === "$or") return cond.some(f => matches(doc, f));
  if (k === "$and") return cond.every(f => matches(doc, f));
  return matchValue(getPath(doc, k), cond);
});

export async function startFakeMongo({ refuse = 0 } = {}) {
  const collections = new Map();   // name -> documents
  const unique = new Map();        // name -> [{ key, name }]
  const sockets = new Set();
  const state = { failing: false, hidePreChecks: false, refuse };   // refuse: drop this many connections first
  const docs = name => collections.get(name) ?? collections.set(name, []).get(name);

  function run(cmd) {
    const op = Object.keys(cmd)[0];
    const name = cmd[op];
    const ns = `${cmd.$db}.${name}`;
    const cursor = batch => ({ ok: 1, cursor: { id: Long.ZERO, ns, firstBatch: batch } });
    if (/^(hello|ismaster)$/i.test(op)) return {
      ok: 1, isWritablePrimary: true, ismaster: true, helloOk: true, maxBsonObjectSize: 16777216,
      maxMessageSizeBytes: 48000000, maxWriteBatchSize: 100000, localTime: new Date(),
      minWireVersion: 0, maxWireVersion: 21, connectionId: 1,
    };
    if (["ping", "endSessions", "create", "killCursors"].includes(op)) return { ok: 1 };
    if (state.failing) return { ok: 0, code: 8000, codeName: "AtlasError", errmsg: "secret-host.internal: database unavailable" };
    switch (op) {
      case "find": {
        // hidePreChecks: exists() lookups miss, as when two requests race past them
        if (state.hidePreChecks && name === "users") return cursor([]);
        const found = docs(name).filter(d => matches(d, cmd.filter));
        return cursor(cmd.limit ? found.slice(0, cmd.limit) : found);
      }
      case "insert": {
        const writeErrors = [];
        let n = 0;
        cmd.documents.forEach((d, index) => {
          const clash = (unique.get(name) ?? []).find(u => docs(name).some(e => Object.keys(u.key).every(k => same(norm(getPath(e, k)), norm(getPath(d, k))))));
          if (clash) writeErrors.push({
            index, code: 11000, keyPattern: clash.key, keyValue: Object.fromEntries(Object.keys(clash.key).map(k => [k, d[k]])),
            errmsg: `E11000 duplicate key error collection: ${ns} index: ${clash.name}`,
          });
          else { docs(name).push(d); n++; }
        });
        return { ok: 1, n, ...(writeErrors.length ? { writeErrors } : {}) };
      }
      case "createIndexes":
        unique.set(name, [...(unique.get(name) ?? []), ...cmd.indexes.filter(i => i.unique)]);
        return { ok: 1 };
      case "aggregate": case "listIndexes": case "listCollections": return cursor([]);
      case "count": return { ok: 1, n: docs(name).filter(d => matches(d, cmd.query)).length };
      case "update": {
        // Only { $inc } upserts by _id are carried out (the Long Shot tally); other updates do nothing
        for (const { q, u, upsert } of cmd.updates) {
          if (!u.$inc || q._id === undefined) continue;
          let doc = docs(name).find(d => matches(d, q));
          if (!doc && upsert) docs(name).push(doc = { ...q });
          if (doc) for (const [path, by] of Object.entries(u.$inc)) {
            const keys = path.split("."), last = keys.pop();
            const at = keys.reduce((o, k) => (o[k] ??= {}), doc);
            at[last] = Number(at[last] ?? 0) + Number(by);
          }
        }
        return { ok: 1, n: 1, nModified: 1 };
      }
      case "delete": return { ok: 1, n: 0, nModified: 0 };
      case "findAndModify": return { ok: 1, value: null };
      default: return { ok: 0, code: 59, codeName: "CommandNotFound", errmsg: `fake-mongo: no such command ${op}` };
    }
  }
  const safeRun = cmd => {
    try { return run(cmd); } catch (err) { return { ok: 0, code: 2, codeName: "BadValue", errmsg: err.message }; }
  };

  function handle(msg) {
    const requestId = msg.readInt32LE(4), opCode = msg.readInt32LE(12);
    let body, out;
    if (opCode === 2004) {            // OP_QUERY: only the driver's first handshake
      const docAt = msg.indexOf(0, 20) + 1 + 8;
      body = serialize(safeRun(deserialize(msg.subarray(docAt, docAt + msg.readInt32LE(docAt)))));
      out = Buffer.alloc(36);
      out.writeInt32LE(1, 12);
      out.writeInt32LE(1, 32);
    } else {                          // OP_MSG
      let pos = 20, cmd = {};
      const sequences = {};
      while (pos < msg.length) {
        const kind = msg[pos++], size = msg.readInt32LE(pos), end = pos + size;
        if (kind === 0) cmd = deserialize(msg.subarray(pos, end));
        else {
          const nameEnd = msg.indexOf(0, pos + 4);
          const list = sequences[msg.toString("utf8", pos + 4, nameEnd)] = [];
          for (let p = nameEnd + 1; p < end;) {
            const len = msg.readInt32LE(p);
            list.push(deserialize(msg.subarray(p, p + len)));
            p += len;
          }
        }
        pos = end;
      }
      body = serialize(safeRun({ ...cmd, ...sequences }));
      out = Buffer.alloc(21);
      out.writeInt32LE(2013, 12);
    }
    out.writeInt32LE(out.length + body.length, 0);
    out.writeInt32LE(requestId, 8);
    return Buffer.concat([out, body]);
  }

  const server = net.createServer(socket => {
    if (state.refuse > 0) { state.refuse--; return socket.destroy(); }
    sockets.add(socket);
    let buf = Buffer.alloc(0);
    socket.on("data", chunk => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length >= 4 && buf.length >= buf.readInt32LE(0)) {
        const len = buf.readInt32LE(0);
        socket.write(handle(buf.subarray(0, len)));
        buf = buf.subarray(len);
      }
    });
    socket.on("error", () => {});
    socket.on("close", () => sockets.delete(socket));
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return {
    uri: `mongodb://127.0.0.1:${server.address().port}/sledgd_test`,
    state, docs, ObjectId,
    uniqueKeys: name => (unique.get(name) ?? []).map(u => Object.keys(u.key).join()),
    stop: () => { sockets.forEach(s => s.destroy()); server.close(); },
  };
}
