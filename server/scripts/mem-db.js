// Local-only helper: boots an ephemeral in-memory MongoDB on a fixed port
// so the app can run without installing/provisioning MongoDB.
// Not used in production (Cloud Run uses MONGODB_URI / Atlas).
import { MongoMemoryServer } from 'mongodb-memory-server';

const port = Number(process.env.MEM_DB_PORT || 27017);

const mongod = await MongoMemoryServer.create({
  instance: { port, dbName: 'peas-fit-assessor' },
});

console.log(`[mem-db] ready at ${mongod.getUri()}`);

async function shutdown() {
  await mongod.stop();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

setInterval(() => {}, 1 << 30);
