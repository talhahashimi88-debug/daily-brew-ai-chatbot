import { NextResponse } from "next/server";
import {
  ChatMessageInput,
  generateBaristaReply,
  LlmConfigError,
  LlmUpstreamError,
  resolveProviderConfig,
} from "@/lib/llm";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";

const MAX_MESSAGES_FOR_MODEL = 20;
const MAX_INCOMING_MESSAGES = 50;
const MAX_MESSAGE_LENGTH = 2000;
const MAX_TOTAL_CONTENT_LENGTH = 12_000;
const MAX_BODY_BYTES = 32_768; // 32 KB

function buildRateLimitHeaders(rateLimit: {
  limit: number;
  remaining: number;
  resetAt: number;
}): Record<string, string> {
  return {
    "Cache-Control": "no-store",
    "X-RateLimit-Limit": String(rateLimit.limit),
    "X-RateLimit-Remaining": String(rateLimit.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rateLimit.resetAt / 1000)),
  };
}

export async function GET() {
  const config = resolveProviderConfig();
  return NextResponse.json(
    {
      configured: Boolean(config),
      provider: config?.provider ?? null,
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function POST(request: Request) {
  const clientKey = getClientIdentifier(request);
  const rateLimit = checkRateLimit(clientKey);
  const baseHeaders = buildRateLimitHeaders(rateLimit);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests. Please wait ${rateLimit.retryAfterSeconds} seconds before sending another message.`,
      },
      {
        status: 429,
        headers: {
          ...baseHeaders,
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415, headers: baseHeaders }
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const parsedLength = Number(contentLengthHeader);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request payload is too large." },
        { status: 413, headers: baseHeaders }
      );
    }
  }

  let rawBodyText: string;
  try {
    rawBodyText = await request.text();
  } catch {
    return NextResponse.json(
      { error: "Unable to read request body." },
      { status: 400, headers: baseHeaders }
    );
  }

  if (Buffer.byteLength(rawBodyText, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "Request payload is too large." },
      { status: 413, headers: baseHeaders }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBodyText);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400, headers: baseHeaders }
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("messages" in body) ||
    !Array.isArray((body as { messages: unknown }).messages)
  ) {
    return NextResponse.json(
      { error: "Request body must include a 'messages' array." },
      { status: 400, headers: baseHeaders }
    );
  }

  const rawMessages = (body as { messages: unknown[] }).messages;

  if (rawMessages.length === 0) {
    return NextResponse.json(
      { error: "Please provide at least one message." },
      { status: 400, headers: baseHeaders }
    );
  }

  if (rawMessages.length > MAX_INCOMING_MESSAGES) {
    return NextResponse.json(
      {
        error: `Too many messages in conversation history (maximum ${MAX_INCOMING_MESSAGES}). Please clear chat and start fresh.`,
      },
      { status: 400, headers: baseHeaders }
    );
  }

  const sanitizedMessages: ChatMessageInput[] = [];
  let totalCharacters = 0;

  for (const item of rawMessages.slice(-MAX_MESSAGES_FOR_MODEL)) {
    if (!item || typeof item !== "object") {
      return NextResponse.json(
        { error: "Each message must be an object with role and content." },
        { status: 400, headers: baseHeaders }
      );
    }

    const { role, content } = item as { role?: unknown; content?: unknown };

    if (role !== "user" && role !== "assistant") {
      return NextResponse.json(
        { error: "Message role must be either 'user' or 'assistant'." },
        { status: 400, headers: baseHeaders }
      );
    }

    if (typeof content !== "string" || content.trim().length === 0) {
      return NextResponse.json(
        { error: "Message content must be a non-empty string." },
        { status: 400, headers: baseHeaders }
      );
    }

    const trimmed = content.trim();
    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        {
          error: `Message content must be ${MAX_MESSAGE_LENGTH} characters or fewer.`,
        },
        { status: 400, headers: baseHeaders }
      );
    }

    totalCharacters += trimmed.length;
    if (totalCharacters > MAX_TOTAL_CONTENT_LENGTH) {
      return NextResponse.json(
        {
          error:
            "Conversation history exceeds the maximum allowed length. Please clear chat to continue.",
        },
        { status: 400, headers: baseHeaders }
      );
    }

    sanitizedMessages.push({
      role,
      content: trimmed,
    });
  }

  const lastMessage = sanitizedMessages[sanitizedMessages.length - 1];
  if (!lastMessage || lastMessage.role !== "user") {
    return NextResponse.json(
      { error: "The latest message must come from the user." },
      { status: 400, headers: baseHeaders }
    );
  }

  try {
    const { reply, provider } = await generateBaristaReply(sanitizedMessages);
    return NextResponse.json(
      { message: reply, provider },
      { headers: baseHeaders }
    );
  } catch (error) {
    if (error instanceof LlmConfigError) {
      return NextResponse.json(
        { error: error.message },
        { status: 503, headers: baseHeaders }
      );
    }
    if (error instanceof LlmUpstreamError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: baseHeaders }
      );
    }
    return NextResponse.json(
      { error: "An unexpected server error occurred. Please try again." },
      { status: 500, headers: baseHeaders }
    );
  }
}
