import type { MessageChannel, ScanMode } from './types.ts';

export const MAX_MESSAGE_LENGTH = 5000;
export const MIN_MESSAGE_LENGTH = 8;
export const MAX_URL_LENGTH = 2048;
export const MAX_ASSISTANT_QUESTION_LENGTH = 600;

const VALID_CHANNELS = new Set<MessageChannel>([
  'sms',
  'email',
  'payment_request',
  'other',
]);

const DISALLOWED_SCHEMES = /^(javascript|data|vbscript|file|blob):/i;

export function normalizeChannel(raw: unknown): MessageChannel {
  if (typeof raw === 'string' && VALID_CHANNELS.has(raw as MessageChannel)) {
    return raw as MessageChannel;
  }
  return 'other';
}

export function stripControlChars(value: string): string {
  // Preserve tabs and newlines for message formatting, remove null/control bytes
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

export function validateMessageInput(
  rawInput: unknown,
  rawChannel?: unknown
): { ok: true; content: string; channel: MessageChannel } | { ok: false; message: string } {
  if (typeof rawInput !== 'string') {
    return { ok: false, message: 'Message content must be provided as text.' };
  }

  const cleaned = stripControlChars(rawInput).trim();
  if (cleaned.length < MIN_MESSAGE_LENGTH) {
    return {
      ok: false,
      message: `Please enter at least ${MIN_MESSAGE_LENGTH} characters so there is enough context to inspect.`,
    };
  }

  if (cleaned.length > MAX_MESSAGE_LENGTH) {
    return {
      ok: false,
      message: `Message exceeds the ${MAX_MESSAGE_LENGTH.toLocaleString()} character limit.`,
    };
  }

  return {
    ok: true,
    content: cleaned,
    channel: normalizeChannel(rawChannel),
  };
}

export function validateUrlInput(
  rawInput: unknown
): { ok: true; url: string } | { ok: false; message: string } {
  if (typeof rawInput !== 'string') {
    return { ok: false, message: 'Please provide a URL as text.' };
  }

  const cleaned = stripControlChars(rawInput).trim();
  if (!cleaned) {
    return { ok: false, message: 'Enter a URL to inspect its structure.' };
  }

  if (cleaned.length > MAX_URL_LENGTH) {
    return {
      ok: false,
      message: `URL exceeds the ${MAX_URL_LENGTH.toLocaleString()} character limit.`,
    };
  }

  if (/\s/.test(cleaned)) {
    return {
      ok: false,
      message: 'URLs cannot contain spaces or line breaks. Paste a single link.',
    };
  }

  if (DISALLOWED_SCHEMES.test(cleaned)) {
    return {
      ok: false,
      message: 'Unsafe non-web URI schemes (such as javascript: or data:) cannot be analyzed as web links.',
    };
  }

  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(cleaned);
  if (hasExplicitScheme && !/^https?:\/\//i.test(cleaned)) {
    return {
      ok: false,
      message: 'Only http:// and https:// web URLs are supported for structural inspection.',
    };
  }

  const candidate = hasExplicitScheme ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(candidate);
    if (!parsed.hostname || parsed.hostname.length < 3) {
      return { ok: false, message: 'The URL does not contain a valid hostname.' };
    }
    if (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost' && !parsed.hostname.includes(':')) {
      return { ok: false, message: 'Please enter a full domain or IP address (for example, example.com/login).' };
    }
    return { ok: true, url: cleaned };
  } catch {
    return {
      ok: false,
      message: 'The entered text could not be parsed as a valid web URL.',
    };
  }
}

export function validateAssistantQuestion(
  rawQuestion: unknown
): { ok: true; question: string } | { ok: false; message: string } {
  if (typeof rawQuestion !== 'string') {
    return { ok: false, message: 'Question must be text.' };
  }
  const cleaned = stripControlChars(rawQuestion).trim();
  if (cleaned.length < 3) {
    return { ok: false, message: 'Please type a short follow-up question.' };
  }
  if (cleaned.length > MAX_ASSISTANT_QUESTION_LENGTH) {
    return {
      ok: false,
      message: `Question must be under ${MAX_ASSISTANT_QUESTION_LENGTH} characters.`,
    };
  }
  return { ok: true, question: cleaned };
}

export function redactSensitiveInfo(text: string): string {
  let redacted = text;

  // Email addresses
  redacted = redacted.replace(
    /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    '[EMAIL REDACTED]'
  );

  // Payment / UPI handles like user@okaxis, merchant@ybl
  redacted = redacted.replace(
    /\b[A-Za-z0-9._-]+@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|paytm|ibl|axl|upi|apl|waicici|fbl|icici)\b/gi,
    '[UPI ID REDACTED]'
  );

  // IBAN patterns
  redacted = redacted.replace(
    /\b[A-Z]{2}\d{2}[A-Z0-9]{10,28}\b/g,
    '[IBAN REDACTED]'
  );

  // Card / long bank account numbers (12 to 19 digits with optional spaces or hyphens)
  redacted = redacted.replace(
    /(?<!\d)(?:\d[ -]?){12,19}(?!\d)/g,
    '[ACCOUNT/CARD REDACTED]'
  );

  // OTP / verification / PIN codes preceded by context keywords
  redacted = redacted.replace(
    /\b(otp|code|pin|passcode|cvv|verification)\b(\s*(?:is|:|#|-)?\s*)(\d{3,8})\b/gi,
    '$1$2[CODE REDACTED]'
  );

  // Phone numbers (international or standard 10+ digit sequences)
  redacted = redacted.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-]?)\d{3,4}[\s.-]?\d{3,4}\b/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      return digits.length >= 9 ? '[PHONE REDACTED]' : match;
    }
  );

  return redacted;
}

export function createRedactedPreview(
  rawText: string,
  mode: ScanMode,
  maxLength = 110
): string {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  const safeText = mode === 'url' ? normalized : redactSensitiveInfo(normalized);
  if (safeText.length <= maxLength) {
    return safeText;
  }
  return `${safeText.slice(0, maxLength - 1).trimEnd()}…`;
}
