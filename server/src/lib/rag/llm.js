import * as gemini from "./gemini.js";
import * as openai from "./openai.js";

export function hasLLM() {
  return gemini.hasGemini() || openai.hasOpenAI();
}

export function getLLMProvider() {
  if (gemini.hasGemini()) return "gemini";
  if (openai.hasOpenAI()) return "openai";
  return null;
}

export async function embedTexts(texts) {
  if (gemini.hasGemini()) return gemini.embedTexts(texts);
  if (openai.hasOpenAI()) return openai.embedTexts(texts);
  throw new Error("No LLM API key configured (set GEMINI_API_KEY or OPENAI_API_KEY)");
}

export async function embedQuery(text) {
  if (gemini.hasGemini()) return gemini.embedQuery(text);
  if (openai.hasOpenAI()) return openai.embedQuery(text);
  throw new Error("No LLM API key configured (set GEMINI_API_KEY or OPENAI_API_KEY)");
}

export async function chatAnswer(systemPrompt, userPrompt) {
  if (gemini.hasGemini()) return gemini.chatAnswer(systemPrompt, userPrompt);
  if (openai.hasOpenAI()) return openai.chatAnswer(systemPrompt, userPrompt);
  throw new Error("No LLM API key configured (set GEMINI_API_KEY or OPENAI_API_KEY)");
}

export function getEmbedModel() {
  if (gemini.hasGemini()) return gemini.GEMINI_EMBED_MODEL;
  if (openai.hasOpenAI()) return openai.OPENAI_EMBED_MODEL;
  return null;
}
