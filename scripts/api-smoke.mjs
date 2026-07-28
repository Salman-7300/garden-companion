#!/usr/bin/env node

/**
 * Abhängigkeitsfreier Regressionstest für /api/diagnose.
 *
 * Die OpenAI-Anfrage wird vollständig gemockt. Es werden weder echte Bilder
 * übertragen noch API-Kosten verursacht. Node 22 lädt die TypeScript-Route
 * über --experimental-strip-types (siehe package.json).
 */

import assert from "node:assert/strict";

process.env.OPENAI_API_KEY = "test-only-placeholder";
process.env.OPENAI_VISION_MODEL = "test-vision-model_1";
process.env.GARDEN_ALLOWED_ORIGINS = "https://preview.example.test";

const { POST } = await import("../app/api/diagnose/route.ts");
const originalFetch = globalThis.fetch;
const originalInfo = console.info;
const originalWarn = console.warn;
const tinyImage = "data:image/png;base64,aGVsbG8=";

console.info = () => undefined;
console.warn = () => undefined;

function request(
  body,
  {
    ip = "10.0.0.1",
    origin = "http://localhost:3000",
    contentType = "application/json",
    headers = {},
  } = {},
) {
  return new Request("http://localhost:3000/api/diagnose", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin,
      "content-type": contentType,
      "x-forwarded-for": ip,
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function jsonBody(response) {
  return response.json();
}

try {
  let calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init, payload: JSON.parse(init.body) });
    return Response.json(
      {
        output_text:
          "Pflanze: Tomate.\nBeobachtung: leichte Gelbfärbung.",
      },
      { status: 200 },
    );
  };

  let response = await POST(
    request("{}", { ip: "10.0.0.2", contentType: "text/plain" }),
  );
  assert.equal(response.status, 415);
  assert.equal((await jsonBody(response)).error, "unsupported_media_type");

  response = await POST(
    request(
      { image: tinyImage },
      { ip: "10.0.0.3", origin: "https://evil.example" },
    ),
  );
  assert.equal(response.status, 403);
  assert.equal((await jsonBody(response)).error, "origin_not_allowed");

  response = await POST(
    request(
      { image: tinyImage },
      { ip: "10.0.0.4", headers: { "content-length": "6500001" } },
    ),
  );
  assert.equal(response.status, 413);
  assert.equal((await jsonBody(response)).error, "request_too_large");

  response = await POST(request("{broken", { ip: "10.0.0.5" }));
  assert.equal(response.status, 400);
  assert.equal((await jsonBody(response)).error, "invalid_json");

  response = await POST(
    request({ image: "javascript:bad" }, { ip: "10.0.0.6" }),
  );
  assert.equal(response.status, 400);
  assert.equal((await jsonBody(response)).error, "invalid_image");

  delete process.env.OPENAI_API_KEY;
  response = await POST(request({ image: tinyImage }, { ip: "10.0.0.7" }));
  assert.equal(response.status, 503);
  assert.equal((await jsonBody(response)).error, "ai_not_configured");
  process.env.OPENAI_API_KEY = "test-only-placeholder";

  calls = [];
  response = await POST(
    request(
      {
        image: tinyImage,
        mediaType: "photo",
        plantName: "Tomate\u0000".repeat(20),
        symptoms: ["Gelbe Blätter", "Nicht erlaubt"],
      },
      { ip: "10.0.0.8" },
    ),
  );
  assert.equal(response.status, 200);
  const success = await jsonBody(response);
  assert.match(success.result, /Tomate/);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  assert.ok(response.headers.get("x-request-id"));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.openai.com/v1/responses");
  assert.equal(calls[0].payload.model, "test-vision-model_1");
  assert.equal(
    calls[0].payload.input[0].content.filter(
      (item) => item.type === "input_image",
    ).length,
    1,
  );
  assert.equal(calls[0].payload.max_output_tokens, 700);
  const prompt = calls[0].payload.input[0].content[0].text;
  assert.match(prompt, /Gelbe Blätter/);
  assert.doesNotMatch(prompt, /Nicht erlaubt/);

  calls = [];
  response = await POST(
    request(
      { mediaType: "video", images: Array(5).fill(tinyImage) },
      { ip: "10.0.0.9" },
    ),
  );
  assert.equal(response.status, 400);
  assert.equal((await jsonBody(response)).error, "invalid_video_frames");

  response = await POST(
    request(
      {
        mediaType: "video",
        images: Array(6).fill(tinyImage),
        symptoms: ["Flecken"],
      },
      { ip: "10.0.0.10" },
    ),
  );
  assert.equal(response.status, 200);
  await jsonBody(response);
  assert.equal(
    calls[0].payload.input[0].content.filter(
      (item) => item.type === "input_image",
    ).length,
    6,
  );
  assert.equal(calls[0].payload.max_output_tokens, 850);

  globalThis.fetch = async () =>
    Response.json(
      { error: { message: "You exceeded your current quota" } },
      { status: 429 },
    );
  response = await POST(request({ image: tinyImage }, { ip: "10.0.0.11" }));
  assert.equal(response.status, 503);
  assert.equal((await jsonBody(response)).error, "ai_quota_exceeded");

  globalThis.fetch = async () =>
    Response.json({ output_text: "ok" }, { status: 200 });
  let limitedResponse;
  for (let index = 0; index < 9; index += 1) {
    limitedResponse = await POST(
      request({ image: tinyImage }, { ip: "10.0.0.12" }),
    );
  }
  assert.equal(limitedResponse.status, 429);
  assert.equal((await jsonBody(limitedResponse)).error, "rate_limited");
  assert.equal(limitedResponse.headers.get("retry-after"), "600");

  let releaseProvider;
  globalThis.fetch = () =>
    new Promise((resolve) => {
      releaseProvider = () =>
        resolve(Response.json({ output_text: "ok" }, { status: 200 }));
    });
  const firstRequest = POST(
    request({ image: tinyImage }, { ip: "10.0.0.13" }),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  const parallelResponse = await POST(
    request({ image: tinyImage }, { ip: "10.0.0.13" }),
  );
  assert.equal(parallelResponse.status, 429);
  assert.equal(
    (await jsonBody(parallelResponse)).error,
    "request_in_progress",
  );
  releaseProvider();
  assert.equal((await firstRequest).status, 200);

  globalThis.fetch = async () =>
    Response.json({ output_text: "ok" }, { status: 200 });
  let videoLimitedResponse;
  for (let index = 0; index < 4; index += 1) {
    videoLimitedResponse = await POST(
      request(
        { mediaType: "video", images: Array(6).fill(tinyImage) },
        { ip: "10.0.0.14" },
      ),
    );
  }
  assert.equal(videoLimitedResponse.status, 429);
  assert.equal(
    (await jsonBody(videoLimitedResponse)).error,
    "video_rate_limited",
  );

  console.log(
    JSON.stringify(
      {
        status: "passed",
        checks: 33,
        photoProviderCalls: 1,
        videoFrames: 6,
        generalRateLimitRequest: 9,
        videoRateLimitRequest: 4,
      },
      null,
      2,
    ),
  );
} finally {
  globalThis.fetch = originalFetch;
  console.info = originalInfo;
  console.warn = originalWarn;
}
