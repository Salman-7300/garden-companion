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

const [route, page, store, profiles, serviceWorker, headers, layout, readme] =
  await Promise.all([
    source("app/api/diagnose/route.ts"),
    source("app/page.tsx"),
    source("app/local-store.ts"),
    source("app/plant-profiles.ts"),
    source("public/sw.js"),
    source("next.config.ts"),
    source("app/layout.tsx"),
    source("README-NETLIFY.md"),
  ]);

const curatedProfileCount = (profiles.match(/\n  profile\(/g) ?? []).length;
const checks = [
  [
    "API-Body-Limit",
    route.includes("MAX_BODY_BYTES") && route.includes("readLimitedBody"),
  ],
  ["API-Origin-Schutz", route.includes("sameSiteOrigin")],
  [
    "API-Content-Type-Schutz",
    route.includes('contentType !== "application/json"') &&
      route.includes("unsupported_media_type"),
  ],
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
  [
    "Lokale-Versionierung-und-Migration",
    store.includes("STORAGE_VERSION = 3") &&
      store.includes("PREVIOUS_STORAGE_KEY") &&
      page.includes("localStorage.getItem(PREVIOUS_STORAGE_KEY)"),
  ],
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
    "73-Pflanzenprofile",
    curatedProfileCount === 73 &&
      profiles.includes("findCuratedPlantProfile") &&
      profiles.includes("getPlantProfile"),
  ],
  [
    "Diagnose-Journal",
    page.includes("saveDiagnosisToJournal") &&
      page.includes('kind: "diagnosis"') &&
      page.includes("analysisImage"),
  ],
  [
    "Sieben-Tage-Nachprüfung",
    page.includes("In 7 Tagen erneut prüfen") &&
      page.includes("sourceEntryId") &&
      page.includes("followUpAt"),
  ],
  [
    "Journal-Filter-und-Wiederholung",
    page.includes("visibleJournal") &&
      page.includes("journalPlantFilter") &&
      page.includes("repeatDiagnosis"),
  ],
  [
    "Rechtliches-und-Feedback",
    page.includes('setLegalView("privacy")') &&
      page.includes('setLegalView("imprint")') &&
      page.includes('setLegalView("feedback")') &&
      page.includes("keine Pflanzenfotos oder Journal-Daten"),
  ],
  [
    "KI-Grenzen-sichtbar",
    page.includes("vorsichtige Orientierung") &&
      page.includes("ersetzt keine Fachberatung"),
  ],
  [
    "Service-Worker-API-Ausschluss",
    serviceWorker.includes('url.pathname.startsWith("/api/")') &&
      serviceWorker.includes("garden-companion-v5"),
  ],
  [
    "Sicherheitsheader",
    headers.toLowerCase().includes("x-content-type-options") &&
      headers.toLowerCase().includes("permissions-policy") &&
      headers.toLowerCase().includes("strict-transport-security"),
  ],
  ["Produktions-Marker-entfernt", !layout.includes("codex-preview")],
  [
    "Keine-Cloud-API-im-Netlify-Paket",
    !(await exists("app/api/garden/route.ts")),
  ],
  [
    "Betriebs-und-Testdokumentation",
    readme.includes("Garden Companion V1.1") &&
      (await exists("TESTPLAN.md")) &&
      (await exists("scripts/browser-smoke.py")),
  ],
];

const failed = checks.filter(([, passed]) => !passed).map(([name]) => name);
if (failed.length) {
  console.error(`Produktions-Check fehlgeschlagen: ${failed.join(", ")}`);
  process.exitCode = 1;
} else {
  console.log(
    `Produktions-Check erfolgreich: ${checks.length} Schutz-, Funktions- und Stabilitätspunkte geprüft; ${curatedProfileCount} Pflegeprofile erkannt.`,
  );
}
