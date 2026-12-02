import { DAILY_BREW_SYSTEM_PROMPT } from "./store-data";

export interface ChatMessageInput {
  role: "user" | "assistant";
  content: string;
}

export type LlmProvider = "gemini" | "openai";

export class LlmConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LlmConfigError";
  }
}

export class LlmUpstreamError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "LlmUpstreamError";
    this.status = status;
  }
}

export function resolveProviderConfig(): {
  provider: LlmProvider;
  apiKey: string;
  model: string;
} | null {
  const explicitProvider = process.env.LLM_PROVIDER?.trim().toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();

  const isValidKey = (val: string | undefined, placeholder: string): val is string =>
    Boolean(val && val.length > 0 && val !== placeholder);

  const validGemini = isValidKey(geminiKey, "your_gemini_api_key_here");
  const validOpenai = isValidKey(openaiKey, "your_openai_api_key_here");

  const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
  const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

  if (explicitProvider === "openai") {
    if (!validOpenai) return null;
    return {
      provider: "openai",
      apiKey: openaiKey!,
      model: process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
    };
  }

  if (explicitProvider === "gemini") {
    if (!validGemini) return null;
    return {
      provider: "gemini",
      apiKey: geminiKey!,
      model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    };
  }

  if (validGemini) {
    return {
      provider: "gemini",
      apiKey: geminiKey!,
      model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    };
  }

  if (validOpenai) {
    return {
      provider: "openai",
      apiKey: openaiKey!,
      model: process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
    };
  }

  return null;
}

async function callGemini(
  messages: ChatMessageInput[],
  apiKey: string,
  model: string
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const contents = messages.map((msg) => ({
    role: msg.role === "assistant" ? "model" : "user",
    parts: [{ text: msg.content }],
  }));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: DAILY_BREW_SYSTEM_PROMPT }],
        },
        contents,
        generationConfig: {
          maxOutputTokens: 512,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const apiMsg =
        errorData?.error?.message || `Gemini API returned status ${response.status}.`;
      if (response.status === 401 || response.status === 403) {
        throw new LlmUpstreamError(
          "Your Gemini API key appears invalid or lacks permission. Please verify GEMINI_API_KEY in .env.local.",
          401
        );
      }
      if (response.status === 429) {
        throw new LlmUpstreamError(
          "The AI service is temporarily rate-limited. Please wait a moment and try again.",
          429
        );
      }
      throw new LlmUpstreamError(apiMsg, response.status);
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts
          .map((part: { text?: string }) => part?.text ?? "")
          .join("")
          .trim()
      : "";

    if (!text) {
      const finishReason = data?.candidates?.[0]?.finishReason;
      if (finishReason === "SAFETY") {
        return "I can only help with questions about Daily Brew's menu, prices, and opening hours. Would you like to hear about our Caramel Cold Brew?";
      }
      throw new LlmUpstreamError(
        "The AI assistant returned an empty response. Please try again.",
        502
      );
    }

    return text;
  } catch (error) {
    if (error instanceof LlmUpstreamError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new LlmUpstreamError(
        "The AI request timed out. Please try sending your message again.",
        504
      );
    }
    throw new LlmUpstreamError(
      "Unable to reach the Gemini API. Please check your internet connection.",
      502
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function callOpenAI(
  messages: ChatMessageInput[],
  apiKey: string,
  model: string
): Promise<string> {
  const endpoint = "https://api.openai.com/v1/chat/completions";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: DAILY_BREW_SYSTEM_PROMPT },
          ...messages.map((msg) => ({
            role: msg.role,
            content: msg.content,
          })),
        ],
        temperature: 0.3,
        max_tokens: 512,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      const apiMsg =
        errorData?.error?.message || `OpenAI API returned status ${response.status}.`;
      if (response.status === 401 || response.status === 403) {
        throw new LlmUpstreamError(
          "Your OpenAI API key appears invalid. Please verify OPENAI_API_KEY in .env.local.",
          401
        );
      }
      if (response.status === 429) {
        throw new LlmUpstreamError(
          "The AI service is temporarily rate-limited. Please wait a moment and try again.",
          429
        );
      }
      throw new LlmUpstreamError(apiMsg, response.status);
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content?.trim();

    if (!text) {
      throw new LlmUpstreamError(
        "The AI assistant returned an empty response. Please try again.",
        502
      );
    }

    return text;
  } catch (error) {
    if (error instanceof LlmUpstreamError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new LlmUpstreamError(
        "The AI request timed out. Please try sending your message again.",
        504
      );
    }
    throw new LlmUpstreamError(
      "Unable to reach the OpenAI API. Please check your internet connection.",
      502
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateBaristaReply(
  messages: ChatMessageInput[]
): Promise<{ reply: string; provider: LlmProvider }> {
  const config = resolveProviderConfig();

  if (!config) {
    throw new LlmConfigError(
      "No server-side LLM API key is configured. Add GEMINI_API_KEY or OPENAI_API_KEY to .env.local (and Vercel Environment Variables) to enable live AI responses."
    );
  }

  if (config.provider === "openai") {
    const reply = await callOpenAI(messages, config.apiKey, config.model);
    return { reply, provider: "openai" };
  }

  const reply = await callGemini(messages, config.apiKey, config.model);
  return { reply, provider: "gemini" };
}
