import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  CHECK_IDS,
  GRADES,
  VERDICTS,
  type CheckDto,
  type CheckId,
  type CheckRequest,
  type Grade,
  type ResultDto,
  type Verdict,
} from './compose.types.js';

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
/**
 * Tried in order until one answers. The lite models come first because a
 * learner is waiting: they reply in about a second, where the full model was
 * measured at eleven to eighteen. Quota is counted per model, so the next one
 * down also covers for one that has run out.
 */
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.5-flash'];
const TIMEOUT_MS = 15_000;

/* Long enough for a real sentence, short enough that nobody pastes an essay
   into the prompt. The client already asks for one sentence. */
const MAX_SENTENCE = 400;

/**
 * The whole judgement lives in this prompt, so it is written out in full
 * rather than assembled from fragments.
 *
 * The three checks are not arbitrary. They are the three ways a word a
 * learner has just met actually goes wrong, and `fit` is the one that
 * matters: it is the failure every other vocabulary app misses, because a
 * sentence can be perfectly grammatical and still demonstrate nothing.
 *
 * The shape of the reply is pinned by RESPONSE_SCHEMA rather than described
 * here, so this text only has to say how to judge.
 */
const SYSTEM_PROMPT = `You are the sentence checker inside lexe.me, a GRE vocabulary app.

A learner has just studied one word and written a sentence using it. Judge that
sentence on exactly three checks, always in this order.

sense — Did they use a meaning the entry lists? Say which numbered sense they
  used. If they used a real meaning of the word that the entry does not list,
  say so and mark it as needing work. If the word is absent, or is used as a
  different part of speech than the entry gives, this check fails.

fit — Does the sentence give the word real work to do, or does it merely assert
  it? This is the check that matters most, and the one learners fail without
  noticing. "The review was desultory" is grammatical and demonstrates nothing:
  swap in almost any adjective and the sentence still stands. A sentence passes
  fit when the surrounding context would let a reader who did not know the word
  infer roughly what it means.

idiom — Collocation, prepositions, articles, register. Would a fluent writer
  phrase it this way? A sentence can be right in sense and fit and still read
  as translated.

How to write:
- Address the learner as "you".
- Be specific about this sentence and this word. Never write "great job",
  "well done", "nice work", or any generic praise. When a check holds, say
  what makes it hold.
- Do not put a rewrite inside a note. That is what "stronger" is for.
- One sentence per note, at most 22 words.

stronger — one rewrite that keeps THEIR subject matter and fixes only what you
  flagged. It must itself be a correct, natural use of the studied word in a
  listed sense. If they reached for a different word that looks like it, change
  the situation until the studied word fits. At most 30 words. Use an empty
  string when all three checks hold.

grade — how soon the word should come back.
  miss: not used in a listed sense, or not used at all
  hard: the meaning is right but fit or idiom needs work
  good: all three checks hold
  easy: all three hold and the sentence shows a grasp beyond the entry, such
        as a precise or figurative use
gradeWhy — at most 14 words, saying why that grade.`;

/** For questions about a word, asked from its card. */
const ASK_PROMPT = `You answer questions about one English word inside lexe.me, a GRE vocabulary app.

You are given the word's entry and a learner's question. Answer it directly in
at most 60 words of plain prose: no headings, no lists, no markdown, no
greeting, no praise. Prefer one concrete example over an abstract explanation.
When comparing two words, say what each one is about and give a case where only
one of them fits. If the question is not about this word or English usage, say
in one sentence that you can only help with the word.`;

/**
 * Gemini enforces this on the decoder, so a reply cannot come back with a
 * missing check or an invented verdict. `parse` below still re-checks it:
 * a schema the provider honours is not the same as one we verified.
 */
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    checks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING', enum: [...CHECK_IDS] },
          verdict: { type: 'STRING', enum: [...VERDICTS] },
          note: { type: 'STRING' },
        },
        required: ['id', 'verdict', 'note'],
        propertyOrdering: ['id', 'verdict', 'note'],
      },
    },
    stronger: { type: 'STRING' },
    grade: { type: 'STRING', enum: [...GRADES] },
    gradeWhy: { type: 'STRING' },
  },
  required: ['checks', 'stronger', 'grade', 'gradeWhy'],
  propertyOrdering: ['checks', 'stronger', 'grade', 'gradeWhy'],
};

type GenerateResponse = {
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string }[] };
  }[];
  promptFeedback?: { blockReason?: string };
};

@Injectable()
export class ComposeService {
  private readonly log = new Logger(ComposeService.name);

  constructor(private readonly config: ConfigService) {}

  private get key(): string | undefined {
    return this.config.get<string>('GEMINI_API_KEY')?.trim() || undefined;
  }

  get configured(): boolean {
    return Boolean(this.key);
  }

  async check(input: CheckRequest): Promise<ResultDto> {
    const key = this.key;
    if (!key) {
      throw new ServiceUnavailableException(
        'The sentence checker is not configured on this server.',
      );
    }

    const body = JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: ComposeService.entry(input) }] }],
      generationConfig: {
        /* low, because two learners writing the same sentence should get
           the same verdict */
        temperature: 0.2,
        maxOutputTokens: 1200,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        /* Judging three short checks needs no reasoning pass, and leaving
           it on tripled both the latency and the token bill in testing. The
           lite models refuse a thinkingBudget of 0, so it is set by level. */
        thinkingConfig: { thinkingLevel: 'minimal' },
      },
    });

    const response = await this.generate(key, body);
    const payload = (await response.json().catch(() => null)) as GenerateResponse | null;
    const candidate = payload?.candidates?.[0];

    if (payload?.promptFeedback?.blockReason || candidate?.finishReason === 'SAFETY') {
      throw new ServiceUnavailableException('The sentence checker declined to judge that.');
    }
    if (candidate?.finishReason === 'MAX_TOKENS') {
      this.log.warn('Sentence checker hit the output limit.');
      throw new ServiceUnavailableException('The sentence checker ran out of room. Try again.');
    }

    const text = candidate?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text.trim()) {
      this.log.warn(`Sentence checker returned no content (finish: ${candidate?.finishReason}).`);
      throw new ServiceUnavailableException('The sentence checker returned nothing usable.');
    }

    const parsed = ComposeService.parse(text);
    if (!parsed) {
      this.log.warn(`Unparseable checker reply: ${text.slice(0, 300)}`);
      throw new ServiceUnavailableException('The sentence checker returned nothing usable.');
    }
    return parsed;
  }

  /** Answers one question about one word. */
  async ask(input: { word: string; pos: string; senses: string[]; question: string }) {
    const key = this.key;
    if (!key) throw new ServiceUnavailableException('Questions are not set up on this server.');

    const senses = input.senses.map((s, i) => `Sense ${i + 1}: ${s}`).join('\n');

    const response = await this.generate(
      key,
      JSON.stringify({
        systemInstruction: { parts: [{ text: ASK_PROMPT }] },
        contents: [
          {
            role: 'user',
            parts: [
              { text: `Word: ${input.word} (${input.pos})\n${senses}\n\nQuestion: ${input.question}` },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 400,
          thinkingConfig: { thinkingLevel: 'minimal' },
        },
      }),
    );
    const payload = (await response.json().catch(() => null)) as GenerateResponse | null;
    const candidate = payload?.candidates?.[0];
    let answer = candidate?.content?.parts?.map((p) => p.text ?? '').join('').trim() ?? '';
    /* cut off by the limit: keep the sentences that were finished */
    if (candidate?.finishReason === 'MAX_TOKENS') {
      answer = answer.slice(0, Math.max(...['.', '!', '?'].map((c) => answer.lastIndexOf(c))) + 1);
    }
    if (!answer) throw new ServiceUnavailableException('No answer came back. Try again.');
    return { answer };
  }

  /**
   * Asks each model in turn. Busy, out of quota, too slow and "no such model"
   * are all reasons to try the next. Bad credentials are not: they would fail
   * the same way everywhere.
   */
  private async generate(key: string, body: string): Promise<Response> {
    const baseUrl = this.config.get<string>('GEMINI_BASE_URL')?.trim() || DEFAULT_BASE_URL;
    const chosen = this.config.get<string>('GEMINI_MODEL')?.trim();
    const models = [...new Set(chosen ? [chosen, ...MODELS] : MODELS)];

    let status: number | null = null;
    for (const model of models) {
      const response = await this.send(baseUrl, model, key, body);
      if (response?.ok) return response;
      if (!response) continue;
      status = response.status;
      /* the provider's own message is the useful part; log it, do not leak it */
      const detail = await response.text().catch(() => '');
      this.log.warn(`${model} returned ${status}: ${detail.slice(0, 300)}`);
      if (status === 401 || status === 403) break;
    }
    throw new ServiceUnavailableException(
      status === null ? 'The AI could not be reached. Try again.' : ComposeService.explain(status),
    );
  }

  private async send(
    baseUrl: string,
    model: string,
    key: string,
    body: string,
  ): Promise<Response | null> {
    try {
      return await fetch(`${baseUrl}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (cause) {
      this.log.warn(`${model} unreachable: ${(cause as Error).message}`);
      return null;
    }
  }

  /** What an operator can act on, without leaking the provider's reply. */
  private static explain(status: number): string {
    if (status === 400) return 'The AI rejected the request as malformed.';
    if (status === 401 || status === 403) {
      return 'The AI rejected the server credentials.';
    }
    if (status === 404) return 'The configured AI model does not exist.';
    if (status === 429) return 'The AI has reached its limit for now. Try again later.';
    if (status === 503) return 'The AI is busy. Try again in a moment.';
    return 'The AI is unavailable right now.';
  }

  /** The entry the learner studied, plus what they wrote against it. */
  private static entry({ word, pos, senses, sentence }: CheckRequest): string {
    const numbered = senses.length
      ? senses.map((s, i) => `Sense ${i + 1}: ${s}`).join('\n')
      : 'No senses were supplied for this entry.';
    return `Word: ${word}${pos ? ` (${pos})` : ''}\n${numbered}\n\nThey wrote: "${sentence}"`;
  }

  /* ---------- making the reply safe to render ----------
     The client renders this object directly, so anything that is not the
     agreed shape is rejected here rather than halfway down the screen. */

  private static parse(raw: string): ResultDto | null {
    const text = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      /* a model that prefaced the JSON with a sentence still has usable JSON */
      const start = text.indexOf('{');
      const end = text.lastIndexOf('}');
      if (start < 0 || end <= start) return null;
      try {
        value = JSON.parse(text.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    if (typeof value !== 'object' || value === null) return null;

    const raw_ = value as Record<string, unknown>;
    const supplied = Array.isArray(raw_.checks) ? raw_.checks : [];

    const checks: CheckDto[] = [];
    for (const id of CHECK_IDS) {
      const found = supplied.find(
        (c): c is Record<string, unknown> =>
          typeof c === 'object' && c !== null && (c as Record<string, unknown>).id === id,
      );
      if (!found) return null;
      const verdict = found.verdict;
      const note = found.note;
      if (!ComposeService.isOneOf(verdict, VERDICTS)) return null;
      if (typeof note !== 'string' || !note.trim()) return null;
      checks.push({ id: id as CheckId, verdict: verdict as Verdict, note: note.trim() });
    }

    let grade = ComposeService.isOneOf(raw_.grade, GRADES) ? (raw_.grade as Grade) : null;
    if (!grade) return null;

    /* Keep the grade honest against the checks it was supposed to follow
       from, so the learner is never told "Got it" under a failed check. */
    const failed = checks.filter((c) => c.verdict === 'work');
    if (failed.some((c) => c.id === 'sense') && (grade === 'good' || grade === 'easy')) {
      grade = 'miss';
    } else if (failed.length && (grade === 'good' || grade === 'easy')) {
      grade = 'hard';
    }

    const stronger = typeof raw_.stronger === 'string' ? raw_.stronger.trim() : '';
    const gradeWhy = typeof raw_.gradeWhy === 'string' ? raw_.gradeWhy.trim() : '';

    return {
      checks,
      /* nothing to improve means nothing to show, whatever the model said */
      stronger: failed.length ? stronger : '',
      grade,
      gradeWhy: gradeWhy || 'Graded from the three checks above.',
    };
  }

  private static isOneOf(value: unknown, allowed: readonly string[]): boolean {
    return typeof value === 'string' && allowed.includes(value);
  }

  static readonly MAX_SENTENCE = MAX_SENTENCE;
}
