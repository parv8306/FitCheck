const CHAT_MODEL = "gemini-flash-latest";
const EMBED_MODEL = "gemini-embedding-001";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta";
const MAX_RETRIES = 4;

function getApiKey() {
  return process.env.GEMINI_API_KEY?.trim() || "";
}

export function hasGemini() {
  return Boolean(getApiKey());
}

function parseRetrySeconds(message) {
  const match = String(message || "").match(/retry in ([\d.]+)s/i);
  return match ? Math.ceil(Number(match[1])) + 1 : 35;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function geminiRequest(path, body, { retries = MAX_RETRIES } = {}) {
  const key = getApiKey();
  if (!key) throw new Error("GEMINI_API_KEY is not configured");

  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(`${API_BASE}${path}?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    if (res.ok) return data;

    const code = data?.error?.code;
    const msg = data?.error?.message || `Gemini API error (${res.status})`;
    const retryable = code === 429 || res.status === 429 || res.status >= 500;

    if (retryable && attempt < retries) {
      const waitMs = code === 429 ? parseRetrySeconds(msg) * 1000 : 1000 * (attempt + 1);
      await sleep(waitMs);
      continue;
    }

    throw new Error(msg);
  }

  throw new Error("Gemini API request failed after retries");
}

export async function embedTexts(texts) {
  const input = texts.map((t) => String(t).slice(0, 8000));
  const requests = input.map((text) => ({
    model: `models/${EMBED_MODEL}`,
    content: { parts: [{ text }] },
  }));

  const data = await geminiRequest(`/models/${EMBED_MODEL}:batchEmbedContents`, {
    requests,
  });

  return data.embeddings.map((row) => row.values);
}

export async function embedQuery(text) {
  const data = await geminiRequest(`/models/${EMBED_MODEL}:embedContent`, {
    content: { parts: [{ text: String(text).slice(0, 8000) }] },
  });
  return data.embedding.values;
}

export async function chatAnswer(systemPrompt, userPrompt) {
  const data = await geminiRequest(`/models/${CHAT_MODEL}:generateContent`, {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    generationConfig: {
      temperature: 0.25,
      maxOutputTokens: 450,
    },
  });

  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || "").join("").trim();
}

export const GEMINI_EMBED_MODEL = EMBED_MODEL;
export const GEMINI_CHAT_MODEL = CHAT_MODEL;
