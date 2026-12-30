import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./server/worker.js" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "light-up-101",
    entrypoint,
    compatibilityDate: "2026-12-08",
    domains: ["101.happyhacking.ninja"],
    assets: { runWorkerFirst: ["/ws"] },
    env: { ASSETS: bindings.assets() },
    exports: { Sky: exports.durableObject({ storage: "sqlite" }) },
  },
});
