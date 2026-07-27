type DiagnosisRequest = { image?: unknown; symptoms?: unknown; plantName?: unknown };
type OpenAIResponse = {
  output_text?: string;
  output?: Array<{ content?: Array<{ text?: string }> }>;
  error?: { message?: string; code?: string; type?: string };
};

const MAX_BODY_BYTES = 6_500_000;
const MAX_IMAGE_CHARS = 5_200_000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS_PER_CLIENT = 8;
const MAX_ATTEMPTS_GLOBAL = 80;
const REQUEST_TIMEOUT_MS = 30_000;
const MODEL = "gpt-5.6-luna";
const ALLOWED_SYMPTOMS = new Set([
  "Gelbe Blätter",
  "Hängende Blätter",
  "Trockene Spitzen",
  "Flecken",
  "Klebrige Stellen",
  "Kleine Schädlinge",
]);
const attempts = new Map<string, { startedAt: number; count: number }>();
const inFlight = new Set<string>();
let globalWindow = { startedAt: Date.now(), count: 0 };

function json(body: Record<string, unknown>, status = 200, requestId?: string, extraHeaders?: Record<string, string>) {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store, max-age=0",
      pragma: "no-cache",
      "x-content-type-options": "nosniff",
      ...(requestId ? { "x-request-id": requestId } : {}),
      ...extraHeaders,
    },
  });
}

function outputText(data: OpenAIResponse) {
  if (typeof data.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  return (data.output ?? [])
    .flatMap((item) => item.content ?? [])
    .map((item) => item.text ?? "")
    .filter(Boolean)
    .join("\n")
    .trim();
}

function allowedImage(value: unknown): value is string {
  return typeof value === "string"
    && value.length <= MAX_IMAGE_CHARS
    && /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(value);
}

function clientKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return request.headers.get("cf-connecting-ip") || forwarded || "anonymous";
}

function requestId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function configuredOrigins() {
  return (process.env.GARDEN_ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

function sameSiteOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (!origin) return fetchSite !== "cross-site";
  let normalizedOrigin: string;
  try {
    normalizedOrigin = new URL(origin).origin;
  } catch {
    return false;
  }
  const requestUrl = new URL(request.url);
  const protocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || requestUrl.protocol.slice(0, -1);
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || requestUrl.host;
  const ownOrigin = `${protocol}://${host}`;
  const allowed = new Set([
    requestUrl.origin,
    ownOrigin,
    "https://garden.forgecode.de",
    "https://garden-companio.netlify.app",
    "https://garden-companion.netlify.app",
    ...configuredOrigins(),
  ]);
  return allowed.has(normalizedOrigin);
}

function pruneAttempts(now: number) {
  if (attempts.size < 500) return;
  for (const [key, value] of attempts) {
    if (now - value.startedAt > WINDOW_MS) attempts.delete(key);
  }
}

function rateLimit(key: string, now: number) {
  pruneAttempts(now);
  const previous = attempts.get(key);
  const current = !previous || now - previous.startedAt > WINDOW_MS
    ? { startedAt: now, count: 1 }
    : { ...previous, count: previous.count + 1 };
  attempts.set(key, current);

  if (now - globalWindow.startedAt > WINDOW_MS) globalWindow = { startedAt: now, count: 1 };
  else globalWindow.count += 1;

  return {
    clientLimited: current.count > MAX_ATTEMPTS_PER_CLIENT,
    globalLimited: globalWindow.count > MAX_ATTEMPTS_GLOBAL,
  };
}

async function readLimitedBody(request: Request) {
  const declaredLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) return null;
  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel("request too large");
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength)
    : "";
}

function providerFailure(status: number, providerMessage: string) {
  const normalized = providerMessage.toLowerCase();
  if (normalized.includes("quota") || normalized.includes("billing") || normalized.includes("insufficient_quota") || normalized.includes("exceeded your current quota")) {
    return { error: "ai_quota_exceeded", status: 503, message: "Die Foto-KI ist eingerichtet, aber das OpenAI-API-Konto hat momentan kein verfügbares Guthaben oder sein Nutzungslimit erreicht. Bitte die API-Abrechnung bzw. das Guthaben prüfen. ChatGPT und die API haben getrennte Abrechnungen." };
  }
  if (status === 401) return { error: "ai_invalid_key", status: 503, message: "Der OpenAI-API-Key wurde abgelehnt. Bitte den Key in Netlify prüfen und danach neu deployen." };
  if (status === 403) return { error: "ai_forbidden", status: 503, message: "Das OpenAI-API-Projekt darf die Fotoanalyse momentan nicht verwenden. Bitte Projekt, Modellzugriff und API-Abrechnung prüfen." };
  if (status === 429) return { error: "ai_rate_limited", status: 429, message: "Die Foto-KI erhält gerade zu viele Anfragen. Bitte kurz warten und erneut versuchen." };
  return { error: "ai_provider_failed", status: 502, message: "Die Foto-KI konnte die Bildanalyse beim KI-Dienst gerade nicht abschließen." };
}

export async function POST(request: Request) {
  const id = requestId();
  const startedAt = Date.now();

  if (!sameSiteOrigin(request)) {
    console.warn(JSON.stringify({ event: "diagnose_rejected", requestId: id, reason: "origin" }));
    return json({ error: "origin_not_allowed", message: "Diese Anfrage stammt nicht von Garden Companion." }, 403, id);
  }

  const key = clientKey(request);
  const limits = rateLimit(key, startedAt);
  if (limits.clientLimited || limits.globalLimited) {
    console.warn(JSON.stringify({ event: "diagnose_rate_limited", requestId: id, scope: limits.globalLimited ? "global" : "client" }));
    return json({ error: "rate_limited", message: "Bitte in einigen Minuten erneut versuchen." }, 429, id, { "retry-after": "600" });
  }
  if (inFlight.has(key)) return json({ error: "request_in_progress", message: "Eine Analyse läuft bereits. Bitte kurz warten." }, 429, id, { "retry-after": "30" });

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return json({ error: "ai_not_configured", message: "Die Foto-KI ist noch nicht aktiviert. In den Site-Einstellungen muss OPENAI_API_KEY als Secret hinterlegt werden." }, 503, id);

  const body = await readLimitedBody(request);
  if (body === null) return json({ error: "request_too_large", message: "Die Bildanfrage ist zu groß. Bitte ein kleineres Foto auswählen." }, 413, id);

  let input: DiagnosisRequest;
  try {
    input = JSON.parse(body) as DiagnosisRequest;
  } catch {
    return json({ error: "invalid_json", message: "Die Anfrage konnte nicht gelesen werden." }, 400, id);
  }
  if (!allowedImage(input.image)) return json({ error: "invalid_image", message: "Bitte ein gültiges Bild auswählen. Große Fotos werden in der App automatisch verkleinert." }, 400, id);

  const symptoms = Array.isArray(input.symptoms)
    ? input.symptoms.filter((item): item is string => typeof item === "string" && ALLOWED_SYMPTOMS.has(item)).slice(0, 6)
    : [];
  const plantName = cleanText(input.plantName, 80);
  const prompt = `Du bist ein vorsichtiger, deutschsprachiger Pflanzenberater. Analysiere das angehängte Foto einer Garten-, Zimmer- oder Zierpflanze. ${plantName ? `Die Nutzerin bzw. der Nutzer nennt die Pflanze vermutlich „${plantName}“.` : "Die Pflanzenart ist unbekannt."} Sichtbare Hinweise, die zusätzlich ausgewählt wurden: ${symptoms.length ? symptoms.join(", ") : "keine"}.

Antworte gut lesbar auf Deutsch mit genau diesen kurzen Abschnitten:
Pflanze: mögliche Art oder „nicht sicher erkennbar“.
Beobachtung: Was ist auf dem Foto tatsächlich sichtbar?
Mögliche Ursachen: höchstens drei plausible Möglichkeiten, mit Unsicherheit.
Jetzt tun: konkrete, möglichst schonende Schritte für die nächsten 24 bis 72 Stunden.
Natürlich: passende vorbeugende oder biologische Maßnahmen.
Chemisch: nur falls grundsätzlich sinnvoll; erwähne ausdrücklich, dass ausschließlich aktuell zugelassene Mittel nach Etikett verwendet werden dürfen.
Sicherheit: ein kurzer Hinweis, dass dies keine sichere Diagnose ist und bei starkem Befall eine Gärtnerei gefragt werden sollte.

Erfinde keine Details, die das Foto nicht zeigt. Gib keine Dosierungen oder selbst hergestellten Pflanzenschutzmittel-Rezepte an. Berücksichtige, dass gelbe Blätter, Flecken oder hängende Blätter auch durch Pflegefehler und nicht durch Schädlinge entstehen können.`;

  inFlight.add(key);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const openAiResponse = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        input: [{ role: "user", content: [{ type: "input_text", text: prompt }, { type: "input_image", image_url: input.image, detail: "low" }] }],
        max_output_tokens: 700,
      }),
      signal: controller.signal,
    });
    let data: OpenAIResponse = {};
    try {
      data = await openAiResponse.json() as OpenAIResponse;
    } catch {
      data = {};
    }
    console.info(JSON.stringify({ event: "diagnose_provider_response", requestId: id, status: openAiResponse.status, durationMs: Date.now() - startedAt }));
    if (!openAiResponse.ok) {
      const failure = providerFailure(openAiResponse.status, data.error?.message || data.error?.code || data.error?.type || "");
      return json({ error: failure.error, message: failure.message }, failure.status, id);
    }
    const result = outputText(data);
    if (!result) return json({ error: "empty_ai_result", message: "Die Foto-KI hat keine Einschätzung zurückgegeben." }, 502, id);
    return json({ result }, 200, id);
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "AbortError";
    console.warn(JSON.stringify({ event: "diagnose_failed", requestId: id, reason: timedOut ? "timeout" : "unreachable", durationMs: Date.now() - startedAt }));
    return json({ error: timedOut ? "ai_timeout" : "ai_unreachable", message: timedOut ? "Die Foto-KI hat zu lange gebraucht. Bitte später erneut versuchen." : "Der KI-Dienst ist momentan nicht erreichbar." }, 502, id);
  } finally {
    clearTimeout(timeout);
    inFlight.delete(key);
  }
}
