// Fallback host (Deno Deploy, free, no card): same proxy, Deno entry point.
// Deploy: dash.deno.com -> New Playground -> paste this file -> set env vars -> Deploy.
import worker from "./ai-proxy.js";
Deno.serve((req) => worker.fetch(req, Deno.env.toObject()));
