import { openPersistence } from './store.js';
import { createWorldServer } from './world.js';

const PORT = Number(process.env.PORT || 8080);

const persist = await openPersistence();
// Do not register persist.installShutdownHandlers here: that closes the
// save queue on SIGTERM before world.close() can enqueue final hunter saves.
const { close, server, world } = await createWorldServer({ port: PORT, persist });
const addr = server.address();
console.log(`monster-gate world v1 on :${addr.port} (${world.size} hunters)`);

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    // world.close() drops players and flushes; persist.close() then shuts the queue.
    await close();
  } finally {
    process.exit(0);
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => { void shutdown(); });
}
