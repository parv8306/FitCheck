import OpenAI from "openai";

const EMBED_MODEL = "text-embedding-3-small";
const CHAT_MODEL = "gpt-4o-mini";

function getClient() {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

export function hasOpenAI() {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export async function embedTexts(texts) {
  const client = getClient();
  if (!client) throw new Error("OPENAI_API_KEY is not configured");

  const input = texts.map((t) => String(t).slice(0, 8000));
  const res = await client.embeddings.create({ model: EMBED_MODEL, input });
  return res.data.map((row) => row.embedding);
}

export async function embedQuery(text) {
  const vectors = await embedTexts([text]);
  return vectors[0];
}

export async function chatAnswer(systemPrompt, userPrompt) {
  const client = getClient();
  if (!client) throw new Error("OPENAI_API_KEY is not configured");

  const res = await client.chat.completions.create({
    model: CHAT_MODEL,
    temperature: 0.25,
    max_tokens: 450,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });

  return res.choices[0]?.message?.content?.trim() || "";
}

export const OPENAI_EMBED_MODEL = EMBED_MODEL;
