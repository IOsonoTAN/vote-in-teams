import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "vote-in-teams",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-04",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      SESSION_SECRET: bindings.secret(),
      DATABASE_URL: bindings.secret(),
      ADMIN_EMAILS: bindings.secret(),
      ADMIN_PASSCODE: bindings.secret(),
      UPSTASH_REDIS_REST_URL: bindings.secret(),
      UPSTASH_REDIS_REST_TOKEN: bindings.secret(),
    },
  }),
});
