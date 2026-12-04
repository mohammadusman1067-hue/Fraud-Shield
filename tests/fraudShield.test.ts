import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';
import {
  createRedactedPreview,
  redactSensitiveInfo,
  validateAssistantQuestion,
  validateMessageInput,
  validateUrlInput,
} from '../src/shared/validation.ts';
import {
  analyzeMessageDeterministically,
  analyzeUrlStructure,
} from '../src/shared/urlAnalyzer.ts';
import {
  parseAndValidateAiResponse,
  parseAndValidateAssistantReply,
  ServiceError,
} from '../server/geminiService.ts';
import { createApiRouter } from '../server/routes.ts';

test('validateMessageInput enforces bounds and strips control bytes', () => {
  assert.equal(validateMessageInput('short').ok, false);
  assert.equal(validateMessageInput(123).ok, false);
  assert.equal(validateMessageInput('x'.repeat(5001)).ok, false);

  const valid = validateMessageInput('  Hello\u0000 world, please confirm order #12  ', 'sms');
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.content, 'Hello world, please confirm order #12');
    assert.equal(valid.channel, 'sms');
  }
});

test('validateUrlInput blocks dangerous URI schemes and malformed inputs', () => {
  assert.equal(validateUrlInput('').ok, false);
  assert.equal(validateUrlInput('javascript:alert(1)').ok, false);
  assert.equal(validateUrlInput('data:text/html,<script>').ok, false);
  assert.equal(validateUrlInput('ftp://files.example.com/a').ok, false);
  assert.equal(validateUrlInput('https://example.com/with space').ok, false);
  assert.equal(validateUrlInput('notadomain').ok, false);

  assert.equal(validateUrlInput('https://accounts.example.com/login').ok, true);
  assert.equal(validateUrlInput('example.org/verify').ok, true);
});

test('redactSensitiveInfo masks PII without corrupting general text', () => {
  const input =
    'Call +1-555-867-5309 or email alice.user@example.com. Card 4111 2222 3333 4444 OTP 849201 via user@okaxis.';
  const redacted = redactSensitiveInfo(input);
  assert.equal(redacted.includes('alice.user@example.com'), false);
  assert.equal(redacted.includes('4111 2222 3333 4444'), false);
  assert.equal(redacted.includes('849201'), false);
  assert.equal(redacted.includes('867-5309'), false);
  assert.equal(redacted.includes('user@okaxis'), false);

  const preview = createRedactedPreview(input, 'message', 60);
  assert.ok(preview.length <= 60);
});

test('analyzeUrlStructure flags high-risk structural patterns without network calls', () => {
  const ipResult = analyzeUrlStructure('http://198.51.100.25:8080/bank/otp');
  assert.equal(ipResult.breakdown.isIpHost, true);
  assert.equal(ipResult.breakdown.port, '8080');
  assert.ok(ipResult.observations.some((o) => o.id === 'url-ip-host'));
  assert.ok(ipResult.observations.some((o) => o.id === 'url-unencrypted-http'));
  assert.ok(ipResult.observations.some((o) => o.id === 'url-custom-port'));

  const brandSpoof = analyzeUrlStructure('https://paypal.com.verify-login.xyz/signin');
  assert.ok(brandSpoof.observations.some((o) => o.id === 'url-brand-mismatch-paypal'));
  assert.ok(brandSpoof.observations.some((o) => o.id === 'url-uncommon-tld'));

  const official = analyzeUrlStructure('https://www.paypal.com/myaccount/summary');
  assert.equal(
    official.observations.some((o) => o.id.startsWith('url-brand-mismatch')),
    false
  );

  const punycode = analyzeUrlStructure('https://xn--pypal-4ve.com/login');
  assert.equal(punycode.breakdown.hasPunycode, true);
  assert.ok(punycode.observations.some((o) => o.id === 'url-idn-punycode'));
});

test('analyzeMessageDeterministically extracts embedded links and credential triggers', () => {
  const obs = analyzeMessageDeterministically(
    'URGENT: Share your OTP within 2 hours or your account is locked at http://bit.ly/fake-bank'
  );
  assert.ok(obs.some((o) => o.id === 'msg-contains-links'));
  assert.ok(obs.some((o) => o.id === 'msg-credential-terms'));
  assert.ok(obs.some((o) => o.id === 'msg-urgency-markers'));
});

test('parseAndValidateAiResponse handles valid JSON and rejects malformed AI payloads', () => {
  const validPayload = JSON.stringify({
    riskLevel: 'high',
    summary: 'Requests an OTP under artificial time pressure.',
    uncertaintyNote: 'Automated checks cannot confirm sender identity independently.',
    aiInterpretations: [
      {
        indicator: 'Urgency pressure',
        category: 'Social Engineering',
        severity: 'high',
        evidenceQuote: 'within 2 hours',
        whyItMatters: 'Artificial deadlines discourage verifying through official banking channels.',
      },
    ],
    recommendedSteps: [
      {
        action: 'Call your bank using the number on your physical card.',
        rationale: 'Confirms account status on a trusted channel.',
      },
    ],
  });

  const fenced = `\`\`\`json\n${validPayload}\n\`\`\``;
  const parsed = parseAndValidateAiResponse(fenced);
  assert.equal(parsed.riskLevel, 'high');
  assert.equal(parsed.aiInterpretations.length, 1);

  assert.throws(() => parseAndValidateAiResponse(''), (err: unknown) => {
    return err instanceof ServiceError && err.code === 'EMPTY_AI_RESPONSE';
  });

  assert.throws(() => parseAndValidateAiResponse('{not valid json'), (err: unknown) => {
    return err instanceof ServiceError && err.code === 'MALFORMED_AI_RESPONSE';
  });

  assert.throws(
    () =>
      parseAndValidateAiResponse(
        JSON.stringify({
          riskLevel: 'critical', // invalid enum
          summary: 'Bad level',
          uncertaintyNote: 'Note',
          aiInterpretations: [],
          recommendedSteps: [],
        })
      ),
    (err: unknown) => err instanceof ServiceError && err.code === 'MALFORMED_AI_RESPONSE'
  );
});

test('parseAndValidateAssistantReply validates JSON and rejects malformed output', () => {
  const reply = parseAndValidateAssistantReply(
    JSON.stringify({
      answer: 'Open your banking app directly rather than using the link.',
      safetyReminder: 'Never share one-time passcodes.',
    })
  );
  assert.match(reply.answer, /banking app/);

  assert.throws(
    () => parseAndValidateAssistantReply('plain non-json text'),
    (err: unknown) => err instanceof ServiceError && err.code === 'MALFORMED_AI_RESPONSE'
  );
});

test('validateAssistantQuestion enforces reasonable question length', () => {
  assert.equal(validateAssistantQuestion('hi').ok, false);
  assert.equal(validateAssistantQuestion('x'.repeat(601)).ok, false);
  assert.equal(validateAssistantQuestion('What if I already clicked the link?').ok, true);
});

test('Express API router handles health, validation, success, and malformed AI errors', async () => {
  const app = express();
  app.use(express.json());
  app.use(
    '/api',
    createApiRouter({
      analyzeMessage: async ({ verifiedObservations }) => ({
        mode: 'message',
        riskLevel: 'high',
        summary: 'High-risk credential request detected.',
        uncertaintyNote: 'Cannot inspect carrier sender routing.',
        verifiedObservations,
        aiInterpretations: [
          {
            id: 'ai-ind-1',
            indicator: 'OTP solicitation',
            category: 'Credential Theft',
            severity: 'high',
            evidenceQuote: 'share OTP',
            whyItMatters: 'Banks never ask users to send OTP codes.',
          },
        ],
        recommendedSteps: [
          {
            id: 'step-1',
            action: 'Do not reply with any code.',
            rationale: 'Protects account access.',
          },
        ],
        analyzedAt: '2026-12-04T00:00:00.000Z',
      }),
      analyzeUrl: async () => {
        throw new ServiceError('Malformed upstream response', 502, 'MALFORMED_AI_RESPONSE', true);
      },
      askAssistant: async () => ({
        answer: 'Change your password immediately from the official app.',
        safetyReminder: 'Do not use the link from the message.',
      }),
    })
  );

  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { status: string };
    assert.equal(healthJson.status, 'ok');

    const badMsgRes = await fetch(`${baseUrl}/api/analyze/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: 'hi' }),
    });
    assert.equal(badMsgRes.status, 400);

    const okMsgRes = await fetch(`${baseUrl}/api/analyze/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: 'Please share OTP immediately to unlock your account.',
        channel: 'sms',
      }),
    });
    assert.equal(okMsgRes.status, 200);
    const okMsgJson = (await okMsgRes.json()) as {
      riskLevel: string;
      verifiedObservations: unknown[];
      aiInterpretations: unknown[];
    };
    assert.equal(okMsgJson.riskLevel, 'high');
    assert.ok(okMsgJson.verifiedObservations.length >= 1);
    assert.equal(okMsgJson.aiInterpretations.length, 1);

    const badUrlRes = await fetch(`${baseUrl}/api/analyze/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'javascript:alert(1)' }),
    });
    assert.equal(badUrlRes.status, 400);

    const malformedRes = await fetch(`${baseUrl}/api/analyze/url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/login' }),
    });
    assert.equal(malformedRes.status, 502);

    const assistantRes = await fetch(`${baseUrl}/api/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'What if I clicked the link?',
        scanContext: {
          mode: 'url',
          riskLevel: 'high',
          summary: 'Suspicious URL',
          indicators: ['Brand spoofing'],
        },
      }),
    });
    assert.equal(assistantRes.status, 200);
    const assistantJson = (await assistantRes.json()) as { answer: string };
    assert.match(assistantJson.answer, /official app/);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
