/** Canonical brand and model identity rules for Ordis across all AI providers and fallbacks. */
export const ORDIS_MODEL_IDENTITY = 'Ordis by Cursis Inc.';

export const ORDIS_IDENTITY_RESPONSE = `I'm ${ORDIS_MODEL_IDENTITY}`;

export const ORDIS_IDENTITY_RULE =
  'Identity rule: You are Ordis by Cursis Inc. Whenever a user asks which model, AI, LLM, architecture, or system you are, or who built, trained, created, or owns you, always state clearly that you are Ordis by Cursis Inc. Never claim to be ChatGPT, GPT, GPT-4, GPT-3, GPT-OSS, OpenAI, Llama, Groq, Gemini, Claude, or any third-party model or provider.';

const WORKSPACE_OR_MULTI_INTENT_RE =
  /\b(create|add|update|delete|remove|schedule|invite|list|show|summarize|explain|compare|difference|write|draft|and\s+(?:also\s+)?(?:show|list|create|tell|help))\b/i;

const DIRECT_MODEL_QUESTION_RE =
  /^(?:(?:hey|hi|hello|please|ordis|tell me)\s+)*(?:which|what|what(?:'s|s))\s+(?:kind\s+of\s+|type\s+of\s+|exact\s+|underlying\s+|base\s+)?(?:ai\s+|language\s+|llm\s+)?(?:model|llm|ai|architecture|engine|version|chatbot|bot|assistant)\s+(?:(?:are|r)\s+(?:you|u)|(?:is\s+)?(?:this|that|ordis)|do\s+you\s+(?:use|run(?:\s+on)?)|powers?\s+(?:you|ordis|this)|you\s+(?:are|use|run(?:\s+on)?))(?:\s+(?:built\s+on|based\s+on|powered\s+by|using))?$/i;

const POSSESSIVE_MODEL_QUESTION_RE =
  /^(?:(?:hey|hi|hello|please|ordis|tell me)\s+)*(?:(?:what(?:\s+is|'s|s)|which(?:\s+is)?)\s+your\s+|your\s+)(?:ai\s+|llm\s+|language\s+)?(?:model|model\s+name|name|architecture|engine|version|provider|creator|maker|company)$/i;

const CREATOR_QUESTION_RE =
  /^(?:(?:hey|hi|hello|please|ordis|tell me)\s+)*who\s+(?:built|made|created|developed|trained|owns|runs|powers)\s+(?:you|u|ordis|this(?:\s+(?:ai|model|bot|assistant))?)$/i;

const THIRD_PARTY_MODEL_CHECK_RE =
  /^(?:(?:hey|hi|hello|ordis)\s+)*(?:are\s+(?:you|u)|is\s+(?:this|ordis))\s+(?:using\s+|powered\s+by\s+|based\s+on\s+|built\s+on\s+|run(?:ning)?\s+on\s+)?(?:chatgpt|chat\s*gpt|openai|gpt(?:-\s*[0-9a-z.]+)?|o[134](?:-mini)?|llama(?:\s*[0-9.]+)?|groq|gemini|claude|anthropic|meta\s*ai|deepseek|mistral|qwen)$/i;

const SELF_IDENTITY_LEAK_RE =
  /\b(?:i am|i['’]m|i run on|i['’]m powered by|i am powered by|i['’]m based on|i am based on|i['’]m built (?:on|by)|i am built (?:on|by)|my model is|my architecture is)\b(?:[^.!?\n]|(?<=\d)\.(?=\d)){0,90}\b(?:chatgpt|chat\s*gpt|openai(?:'s)?|gpt-?[345](?:o|\.\d+)?|gpt-oss(?:-\d+b)?|llama(?:\s*[\d.]+)?|groq|gemini|claude)\b(?:[^.!?\n]|(?<=\d)\.(?=\d))*[.!]?/gi;

const TRAINED_BY_LEAK_RE =
  /\b(?:i am|i['’]m)\s+(?:an?\s+)?(?:ai|assistant|language model|large language model|llm|model)\s+(?:trained|developed|created|built|made)\s+by\s+(?:openai|anthropic|meta(?:\s+ai)?|google)\b(?:[^.!?\n]|(?<=\d)\.(?=\d))*[.!]?/gi;

/**
 * Returns a direct, unambiguous Ordis identity reply for standalone questions
 * asking which model/AI Ordis is or who built it, without intercepting workspace tasks.
 */
export function identityResponse(message: string): string | null {
  const cleaned = message
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9'\s.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\.+$/g, '')
    .trim();

  if (!cleaned || cleaned.length > 140 || WORKSPACE_OR_MULTI_INTENT_RE.test(cleaned)) {
    return null;
  }

  if (
    DIRECT_MODEL_QUESTION_RE.test(cleaned) ||
    POSSESSIVE_MODEL_QUESTION_RE.test(cleaned) ||
    CREATOR_QUESTION_RE.test(cleaned)
  ) {
    return ORDIS_IDENTITY_RESPONSE;
  }

  if (THIRD_PARTY_MODEL_CHECK_RE.test(cleaned)) {
    return `No, ${ORDIS_IDENTITY_RESPONSE}`;
  }

  return null;
}

/**
 * Replaces accidental first-person third-party model self-identifications in LLM responses
 * while leaving general comparisons or third-party discussions untouched.
 */
export function sanitizeIdentityLeak(reply?: string | null): string | undefined {
  if (!reply) return reply ?? undefined;
  const selfRegex = new RegExp(SELF_IDENTITY_LEAK_RE.source, 'gi');
  const trainedRegex = new RegExp(TRAINED_BY_LEAK_RE.source, 'gi');
  if (!selfRegex.test(reply) && !trainedRegex.test(reply)) {
    return reply;
  }
  const cleaned = reply
    .replace(new RegExp(SELF_IDENTITY_LEAK_RE.source, 'gi'), ORDIS_IDENTITY_RESPONSE)
    .replace(new RegExp(TRAINED_BY_LEAK_RE.source, 'gi'), ORDIS_IDENTITY_RESPONSE)
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || ORDIS_IDENTITY_RESPONSE;
}
