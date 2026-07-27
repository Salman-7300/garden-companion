import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();

async function source(relativePath) {
  return readFile(resolve(root, relativePath), "utf8");
}

async function exists(relativePath) {
  try {
    await access(resolve(root, relativePath), constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

const [route, page, store, serviceWorker, headers, layout] = await Promise.all([
  source("app/api/diagnose/route.ts"),
  source("app/page.tsx"),
  source("app/local-store.ts"),
  source("public/sw.js"),
  source("next.config.ts"),
  source("app/layout.tsx"),
]);

const checks = [
  [
    "API-Body-Limit",
    route.includes("MAX_BODY_BYTES") && route.includes("readLimitedBody"),
  ],
  ["API-Origin-Schutz", route.includes("sameSiteOrigin")],
  [
    "API-Timeout",
    route.includes("REQUEST_TIMEOUT_MS") && route.includes("AbortController"),
  ],
  [
    "Video-Frame-Limit",
    route.includes("MAX_VIDEO_FRAMES") &&
      route.includes("MAX_VIDEO_TOTAL_CHARS") &&
      page.includes("extractVideoFrames"),
  ],
  [
    "Video-Kostenlimit",
    route.includes("MAX_VIDEO_ATTEMPTS_PER_CLIENT") &&
      route.includes("videoRateLimit"),
  ],
  ["API-No-Store", route.includes('"cache-control": "no-store')],
  ["Lokale-Versionierung", store.includes("STORAGE_VERSION = 2")],
  [
    "IndexedDB-Bildspeicher",
    store.includes("indexedDB") && store.includes("IMAGE_STORE_NAME"),
  ],
  ["Import-Limit", page.includes("MAX_IMPORT_BYTES")],
  ["Wetter-Validierung", page.includes("function weatherFrom")],
  [
    "Löschfunktionen",
    page.includes("deletePlant") && page.includes("deleteJournalEntry"),
  ],
  [
    "Service-Worker-API-Ausschluss",
    serviceWorker.includes('url.pathname.startsWith("/api/")'),
  ],
  [
    "Sicherheitsheader",
    headers.toLowerCase().includes("x-content-type-options") &&
      headers.toLowerCase().includes("permissions-policy"),
  ],
  ["Produktions-Marker-entfernt", !layout.includes("codex-preview")],
  [
    "Keine-Cloud-API-im-Netlify-Paket",
    !(await exists("app/api/garden/route.ts")),
  ],
];

const failed = checks.filter(([, passed]) => !passed).map(([name]) => name);
if (failed.length) {
  console.error(`Produktions-Check fehlgeschlagen: ${failed.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `Produktions-Check erfolgreich: ${checks.length} Schutz- und Stabilitätspunkte geprüft.`,
  );
}
