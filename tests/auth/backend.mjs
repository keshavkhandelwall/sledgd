// Runs the real, unmodified stumpd-backend against the in-memory database.
//   node tests/auth/backend.mjs      keep it running on :4100 for manual / browser testing
import path from "path";
import { spawn } from "child_process";
import { fileURLToPath, pathToFileURL } from "url";
import { startFakeMongo } from "./fake-mongo.mjs";

const BACKEND_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../stumpd-backend");
export const TEST_JWT_SECRET = "auth-tests-only-secret";

export async function startBackend({ port = 4100, verbose = false, refuse = 0 } = {}) {
  const db = await startFakeMongo({ refuse });
  const proc = spawn(process.execPath, ["index.js"], {
    cwd: BACKEND_DIR,
    stdio: ["ignore", verbose ? "inherit" : "ignore", "inherit"],
    env: {
      ...process.env, MONGO_URI: db.uri, PORT: String(port), JWT_SECRET: TEST_JWT_SECRET,
      CRICAPI_KEY_1: "", CRICAPI_KEY_2: "", CORS_ORIGIN: "", NODE_ENV: "development",
    },
  });
  const url = `http://localhost:${port}`;
  const stop = () => { proc.kill(); db.stop(); };
  for (let i = 0; i < 100; i++) {
    if (proc.exitCode !== null) throw new Error("backend exited during start-up");
    // Ready once it answers and mongoose has built the users indexes
    const up = await fetch(`${url}/api/auth/me`).then(r => r.status === 401, () => false);
    if (up && db.uniqueKeys("users").length) return { url, db, stop };
    await new Promise(r => setTimeout(r, 200));
  }
  stop();
  throw new Error("backend did not start");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startBackend({ port: Number(process.env.PORT) || 4100, verbose: true });
  console.log(`Auth test backend ready on ${url} (in-memory database)`);
}
