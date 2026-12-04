import { openPersistence } from './store.js';
import { createWorldServer } from './world.js';

const PORT = Number(process.env.PORT || 8080);

// World shutdown drains the connected hunters' final saves before closing
// persistence. A separate signal listener would close the queue too early.
const persist = await openPersistence();

const { close, server, world } = await createWorldServer({ port: PORT, persist });
const addr = server.address();
console.log(`monster-gate world v1 on :${addr.port} (${world.size} hunters)`);

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    await close();
  } finally {
    process.exit(0);
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { void shutdown(); });
}
