/** Which site this is: Mix-Up, or Cricket Tic-Tac-Toe on its own address (same code, same server) */
const read = () => { try { return sessionStorage.getItem("site"); } catch { return null; } };
if (new URLSearchParams(location.search).has("ttt")) { try { sessionStorage.setItem("site", "ttt"); } catch { /* storage blocked */ } }

export const TTT_SITE = location.hostname.startsWith("cricket-tic-tac-toe.") || read() === "ttt";
if (TTT_SITE) document.title = "Cricket Tic-Tac-Toe by Sledgd";

/** Cloudflare Web Analytics: page views and visits, no cookies. Only on the two live addresses. */
const BEACON: Record<string, string> = {
  "mixup.sledgd.workers.dev": "43c37e93401e4cbd83b4664df9210532",
  "cricket-tic-tac-toe.sledgd.workers.dev": "fe0eec71b7934800aadf43cf4cc03677",
};
const token = BEACON[location.hostname];
if (token) {
  const s = document.createElement("script");
  s.defer = true;
  s.src = "https://static.cloudflareinsights.com/beacon.min.js";
  s.dataset.cfBeacon = JSON.stringify({ token, spa: true });
  document.body.appendChild(s);
}
