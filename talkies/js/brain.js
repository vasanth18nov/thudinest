let w, n = 0; const wait = new Map();
export function ask(op, args, onProgress) {
  if (!w) { w = new Worker(new URL('./brain.worker.js?v=5', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { const q = wait.get(data.id); if (!q) return; if (data.progress) return q.p?.(data.progress); wait.delete(data.id); data.err ? q.no(new Error(data.err)) : q.ok(data.ok); };
    w.onerror = e => { for (const q of wait.values()) q.no(new Error(e.message || 'The model could not be loaded. Check your connection.')); wait.clear(); w.terminate(); w = null; }; }
  return new Promise((ok, no) => { const id = ++n; wait.set(id, { ok, no, p: onProgress }); w.postMessage({ id, op, args }); });
}
// free the models' memory
export function release() { if (w) { w.terminate(); w = null; } for (const q of wait.values()) q.no(new Error('Stopped')); wait.clear(); }
