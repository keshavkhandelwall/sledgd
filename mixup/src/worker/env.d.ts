interface Env {
  ASSETS: Fetcher;
  ROOM: DurableObjectNamespace<import("./room").Room>;
  GRID: DurableObjectNamespace<import("./grid").Grid>;
  ARENA: DurableObjectNamespace<import("./arena").Arena>;
}
