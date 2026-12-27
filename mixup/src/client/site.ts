/** Which site this is: Mix-Up, or Cricket Tic-Tac-Toe on its own address (same code, same server) */
const read = () => { try { return sessionStorage.getItem("site"); } catch { return null; } };
if (new URLSearchParams(location.search).has("ttt")) { try { sessionStorage.setItem("site", "ttt"); } catch { /* storage blocked */ } }

export const TTT_SITE = location.hostname.startsWith("cricket-tic-tac-toe.") || read() === "ttt";
if (TTT_SITE) document.title = "Cricket Tic-Tac-Toe by Sledgd";
