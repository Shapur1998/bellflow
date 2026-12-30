import { loadConfig } from '../config.js';
import { openDatabase } from './index.js';
import { ensureSeedData } from './seed.js';

const config = loadConfig();
const handle = openDatabase(config.dbPath);

try {
  const result = await ensureSeedData(handle.db, config);
  console.log(
    JSON.stringify({
      ok: true,
      dbPath: config.dbPath,
      createdAccount: result.createdAccount,
    }),
  );
} finally {
  handle.close();
}
