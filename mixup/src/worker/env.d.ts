interface Env {
  ASSETS: Fetcher;
  ROOM: DurableObjectNamespace<import("./room").Room>;
}
