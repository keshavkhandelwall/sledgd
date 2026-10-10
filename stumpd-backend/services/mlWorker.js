/**
 * Client for the live ML worker (ml-pipeline/ml_worker.py).
 *
 * One Python process is started on first use and kept running; requests and
 * responses are JSON lines over its stdin / stdout, matched by id. Used by the
 * 14-0 Unbeaten mode (task "unbeaten") and review sentiment (task "sentiment").
 */
import fs from "fs";
import path from "path";
import readline from "readline";
import { spawn } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PIPELINE_DIR = path.resolve(__dirname, "..", "..", "ml-pipeline");
const TIMEOUT_MS = 30000;

function pythonBin() {
    if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN;
    const venv = process.platform === "win32"
        ? path.join(PIPELINE_DIR, ".venv", "Scripts", "python.exe")
        : path.join(PIPELINE_DIR, ".venv", "bin", "python");
    return fs.existsSync(venv) ? venv : "python";
}

let worker = null;   // { proc, ready: Promise, pending: Map<id, {resolve, reject}> }
let nextId = 1;

function startWorker() {
    const proc = spawn(pythonBin(), ["ml_worker.py"], { cwd: PIPELINE_DIR, stdio: ["pipe", "pipe", "pipe"] });
    const pending = new Map();
    let markReady, failReady;
    const ready = new Promise((res, rej) => { markReady = res; failReady = rej; });
    ready.catch(() => {});
    proc.stderr.on("data", () => {});   // model loading progress; ignored
    readline.createInterface({ input: proc.stdout }).on("line", line => {
        let msg;
        try { msg = JSON.parse(line); } catch { return; }
        if (msg.ready) return markReady();
        const req = pending.get(msg.id);
        if (!req) return;
        pending.delete(msg.id);
        if (msg.error) req.reject(new Error(msg.error));
        else req.resolve(msg);
    });
    const fail = err => {
        failReady(err);
        for (const req of pending.values()) req.reject(err);
        pending.clear();
        if (worker?.proc === proc) worker = null;
    };
    proc.on("error", err => fail(new Error(`Couldn't start the ML worker (${err.message})`)));
    proc.on("exit", code => fail(new Error(`ML worker exited (code ${code})`)));
    return { proc, ready, pending };
}

/** Send one task to the worker, e.g. { task: "sentiment", texts: [...] } */
export async function mlRequest(payload) {
    if (!worker) worker = startWorker();
    const w = worker;
    await w.ready;
    const id = nextId++;
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { w.pending.delete(id); reject(new Error("ML worker timed out")); }, TIMEOUT_MS);
        w.pending.set(id, {
            resolve: v => { clearTimeout(timer); resolve(v); },
            reject: e => { clearTimeout(timer); reject(e); },
        });
        w.proc.stdin.write(JSON.stringify({ id, ...payload }) + "\n");
    });
}

/** Start the worker in the background so the first request is quick. */
export function warmUp() {
    if (!worker) worker = startWorker();
    worker.ready.catch(err => console.warn("ML worker:", err.message));
}
