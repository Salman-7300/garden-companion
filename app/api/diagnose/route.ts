type DiagnosisRequest = { image?: unknown; symptoms?: unknown; plantName?: unknown };
type OpenAIResponse = { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }>; error?: { message?: string } };
const attempts = new Map<string, { startedAt: number; count: number }>();
const windowMs = 10 * 60 * 1000;
const maxAttempts = 12;

function json(body: Record<string, unknown>, status = 200) { return Response.json(body, { status, headers: { "cache-control": "no-store" } }); }
function outputText(data: OpenAIResponse) { if (typeof data.output_text === "string" && data.output_text.trim()) return data.output_text.trim(); return (data.output ?? []).flatMap((item) => item.content ?? []).map((item) => item.text ?? "").filter(Boolean).join("\n").trim(); }
function allowedImage(value: unknown): value is string { return typeof value === "string" && /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(value); }
function clientKey(request: Request) { return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous"; }

export async function POST(request: Request) {
  const key = clientKey(request); const now = Date.now(); const previous = attempts.get(key); const current = !previous || now - previous.startedAt > windowMs ? { startedAt: now, count: 1 } : { ...previous, count: previous.count + 1 }; attempts.set(key, current);
  if (current.count > maxAttempts) return json({ error: "rate_limited", message: "Bitte in einigen Minuten erneut versuchen." }, 429);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return json({ error: "ai_not_configured", message: "Die Foto-KI ist noch nicht aktiviert. In den Site-Einstellungen muss OPENAI_API_KEY als Secret hinterlegt werden." }, 503);
  let input: DiagnosisRequest;
  try { input = await request.json() as DiagnosisRequest; } catch { return json({ error: "invalid_json", message: "Die Anfrage konnte nicht gelesen werden." }, 400); }
  if (!allowedImage(input.image) || input.image.length > 4_800_000) return json({ error: "invalid_image", message: "Bitte ein gültiges Bild auswählen. Große Fotos werden in der App automatisch verkleinert." }, 400);
  const symptoms = Array.isArray(input.symptoms) ? input.symptoms.filter((item): item is string => typeof item === "string").slice(0, 10) : [];
  const plantName = typeof input.plantName === "string" ? input.plantName.slice(0, 120) : "";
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
  try {
    const openAiResponse = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ model: process.env.OPENAI_VISION_MODEL || "gpt-5.6", input: [{ role: "user", content: [{ type: "input_text", text: prompt }, { type: "input_image", image_url: input.image, detail: "high" }] }], max_output_tokens: 700 }) });
    const data = await openAiResponse.json() as OpenAIResponse;
    if (!openAiResponse.ok) return json({ error: "ai_provider_failed", message: data.error?.message || "Die Bildanalyse wurde vom KI-Dienst abgelehnt." }, openAiResponse.status === 429 ? 429 : 502);
    const result = outputText(data); if (!result) return json({ error: "empty_ai_result", message: "Die Foto-KI hat keine Einschätzung zurückgegeben." }, 502);
    return json({ result });
  } catch { return json({ error: "ai_unreachable", message: "Der KI-Dienst ist momentan nicht erreichbar." }, 502); }
}
