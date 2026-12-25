import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../prisma/prisma.service.js';

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-3.5-flash';
const TIMEOUT_MS = 60_000;

/**
 * Words per generation call.
 *
 * The free tier caps *requests per day*, not tokens — and the model will
 * return 65k output tokens. So the cost of seeding is the number of calls,
 * and the right move is to put as many words in each one as will fit. At
 * roughly 900 output tokens per word (six questions, each with options and
 * their explanations), forty words sits comfortably inside the budget.
 *
 * A truncated reply loses the whole batch, so `ask` halves and retries
 * rather than throwing forty words away.
 */
const BATCH = 40;
const MAX_OUTPUT_TOKENS = 60_000;

/**
 * The prompt.
 *
 * The whole economics of the quiz rest on this being written once per word
 * rather than once per learner, so it is worth spending words on. Two
 * things matter more than anything else:
 *
 *   the blank must be earned — a stem where several options fit is not a
 *   question, it is a coin toss
 *
 *   the distractors must be plausible — the near-synonym is what makes a
 *   GRE item bite, and a distractor nobody would pick teaches nothing
 *
 * The explanations are written here too, at generation time, so that
 * marking an answer later costs nothing at all.
 */
const SYSTEM_PROMPT = `You write vocabulary questions for lexe.me, a GRE preparation app.

You are given words with their definitions. For each one, write questions in
the style of the GRE.

COMPLETION — one sentence with ___ where the word belongs, and four options.
  Exactly one option fits. The sentence must make the answer inferable: a
  reader who did not know the word should be able to reason to it from the
  context. If two options could both stand in the blank, the item is broken.

EQUIVALENCE — one sentence with ___ and six options, of which exactly TWO are
  correct. The two must produce sentences that mean the same thing, not merely
  two words that both fit grammatically. This is the format that tests near
  synonyms, so use it where a word has a genuine synonym worth knowing.

Rules for every question:
- THE ANSWER MUST BE THE WORD YOU WERE GIVEN. Write the sentence so that the
  given word is what belongs in the blank. If a different word fits better,
  rewrite the sentence rather than changing the answer. An inflected form of
  the given word is fine.
- The sentence must be about something concrete. No "The ___ man was ___."
- Never put the target word, or a form of it, in the sentence itself.
- Distractors must be real words a GRE candidate would meet, and must be
  plausible in the sentence's subject matter. Prefer words from the candidate
  list supplied with each word; that way a wrong answer teaches something too.
- Where a word has a well-known confusable — enervate and energise, ingenuous
  and ingenious — use it as one distractor. Those are the mistakes that cost
  marks.
- Vary the subject matter between a word's questions. Do not write four
  sentences about the same committee.

For every option write "why", one clause explaining it:
- for a correct option, what in the sentence demands it
- for a wrong one, what it actually means and why the sentence resists it
Never write "this is incorrect" without saying what the word means.

Keep each sentence under 30 words and each "why" under 20.`;

type Draft = {
  kind: 'COMPLETION' | 'EQUIVALENCE';
  stem: string;
  options: { text: string; correct: boolean; why: string }[];
};

type Generated = { word: string; questions: Draft[] };

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    words: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          word: { type: 'STRING' },
          questions: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                kind: { type: 'STRING', enum: ['COMPLETION', 'EQUIVALENCE'] },
                stem: { type: 'STRING' },
                options: {
                  type: 'ARRAY',
                  items: {
                    type: 'OBJECT',
                    properties: {
                      text: { type: 'STRING' },
                      correct: { type: 'BOOLEAN' },
                      why: { type: 'STRING' },
                    },
                    required: ['text', 'correct', 'why'],
                    propertyOrdering: ['text', 'correct', 'why'],
                  },
                },
              },
              required: ['kind', 'stem', 'options'],
              propertyOrdering: ['kind', 'stem', 'options'],
            },
          },
        },
        required: ['word', 'questions'],
        propertyOrdering: ['word', 'questions'],
      },
    },
  },
  required: ['words'],
};

@Injectable()
export class QuestionWriterService {
  private readonly log = new Logger(QuestionWriterService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  get configured(): boolean {
    return Boolean(this.config.get<string>('GEMINI_API_KEY')?.trim());
  }

  /**
   * Writes questions for words whose pool is short, and stores them.
   * Returns how many questions were added.
   */
  async top(wordIds: string[], want: number): Promise<number> {
    const key = this.config.get<string>('GEMINI_API_KEY')?.trim();
    if (!key || !wordIds.length) return 0;

    const words = await this.prisma.word.findMany({
      where: { id: { in: wordIds } },
      select: {
        id: true,
        word: true,
        pos: true,
        gloss: true,
        senses: true,
        family: true,
        collectionId: true,
        _count: { select: { questions: true } },
      },
    });
    const short = words.filter((w) => w._count.questions < want);
    if (!short.length) return 0;

    /* distractor candidates: other words the learner is studying, so a
       wrong answer is a word worth knowing rather than noise */
    const pool = await this.prisma.word.findMany({
      where: { collectionId: { in: [...new Set(short.map((w) => w.collectionId))] } },
      select: { word: true },
      take: 400,
    });
    const candidates = pool.map((p) => p.word);

    let written = 0;
    for (let i = 0; i < short.length; i += BATCH) {
      const batch = short.slice(i, i + BATCH);
      const drafts = await this.ask(key, batch, want, candidates);
      if (!drafts) continue;
      written += await this.store(batch, drafts);
    }
    return written;
  }

  private async ask(
    key: string,
    batch: { word: string; pos: string | null; gloss: string | null; senses: string[]; family: string[] }[],
    want: number,
    candidates: string[],
  ): Promise<Generated[] | null> {
    const baseUrl = this.config.get<string>('GEMINI_BASE_URL')?.trim() || DEFAULT_BASE_URL;
    const model = this.config.get<string>('GEMINI_MODEL')?.trim() || DEFAULT_MODEL;

    /* a slice of the collection, not all of it — enough for the model to
       choose plausible distractors without swamping the prompt */
    const sample = QuestionWriterService.sample(candidates, 60);

    const entries = batch
      .map((w) => {
        const senses = [w.gloss, ...w.senses].filter(Boolean).join(' / ');
        const family = w.family.length ? `\n  related: ${w.family.join(', ')}` : '';
        return `- ${w.word}${w.pos ? ` (${w.pos})` : ''}: ${senses}${family}`;
      })
      .join('\n');

    const user = `Write ${want} questions for each of these words.

${entries}

Distractors may be drawn from these words where they fit:
${sample.join(', ')}`;

    try {
      const r = await fetch(`${baseUrl}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: user }] }],
          generationConfig: {
            temperature: 0.9, // variety matters here, unlike the sentence checker
            maxOutputTokens: MAX_OUTPUT_TOKENS,
            responseMimeType: 'application/json',
            responseSchema: RESPONSE_SCHEMA,
            thinkingConfig: { thinkingLevel: 'minimal' },
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!r.ok) {
        const detail = (await r.text()).slice(0, 200);
        if (r.status === 429) {
          /* the free tier allows twenty generate calls a day, per model */
          this.log.warn('Question writer is out of quota for today.');
        } else {
          this.log.warn(`Question writer returned ${r.status}: ${detail}`);
        }
        return null;
      }
      const body = (await r.json()) as {
        candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[];
      };
      const c = body.candidates?.[0];
      if (c?.finishReason === 'MAX_TOKENS') {
        /* the reply was cut off, so every word in it is lost. Halve and try
           again rather than discarding the batch — one wasted call is far
           cheaper than forty unwritten words. */
        if (batch.length > 1) {
          const half = Math.ceil(batch.length / 2);
          this.log.warn(`Output limit hit on ${batch.length} words; splitting.`);
          const a = await this.ask(key, batch.slice(0, half), want, candidates);
          const b = await this.ask(key, batch.slice(half), want, candidates);
          return [...(a ?? []), ...(b ?? [])];
        }
        this.log.warn('Output limit hit on a single word; giving up on it.');
        return null;
      }
      const text = c?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      if (!text.trim()) return null;
      const parsed = JSON.parse(text) as { words?: Generated[] };
      return Array.isArray(parsed.words) ? parsed.words : null;
    } catch (cause) {
      this.log.warn(`Question writer failed: ${(cause as Error).message}`);
      return null;
    }
  }

  /** Only well-formed questions are kept; a broken item is worse than none. */
  private async store(
    batch: { id: string; word: string }[],
    drafts: Generated[],
  ): Promise<number> {
    const byWord = new Map(batch.map((w) => [w.word.toLowerCase(), w.id]));
    let written = 0;

    for (const entry of drafts) {
      const wordId = byWord.get(entry.word?.toLowerCase() ?? '');
      if (!wordId) continue;

      const headword = batch.find((b) => b.id === wordId)?.word ?? entry.word;
      for (const q of entry.questions ?? []) {
        if (!QuestionWriterService.sound(q, headword)) continue;
        await this.prisma.question.create({
          data: {
            wordId,
            kind: q.kind,
            stem: q.stem.trim(),
            options: {
              create: q.options.map((o, position) => ({
                text: o.text.trim(),
                isCorrect: o.correct,
                why: o.why?.trim() || null,
                position,
              })),
            },
          },
        });
        written++;
      }
    }
    return written;
  }

  /**
   * The checks a generated item has to survive. A question with two right
   * answers in a completion, or a stem that gives the word away, is worse
   * than having no question at all — so it is dropped rather than shown.
   */
  private static sound(q: Draft, headword: string): boolean {
    if (!q?.stem?.includes('___')) return false;
    if (!Array.isArray(q.options)) return false;

    const correct = q.options.filter((o) => o?.correct).length;
    const wanted = q.kind === 'EQUIVALENCE' ? 2 : 1;
    const size = q.kind === 'EQUIVALENCE' ? 6 : 4;
    if (correct !== wanted || q.options.length !== size) return false;

    if (q.options.some((o) => typeof o.text !== 'string' || !o.text.trim())) return false;

    /* duplicate options make the item unanswerable */
    const texts = q.options.map((o) => o.text.trim().toLowerCase());
    if (new Set(texts).size !== texts.length) return false;

    /* The item has to test the word it is filed under. The writer drifts
       now and then — asked about `abate` it writes a perfectly good
       question whose answer is `assuage` — and a quiz over a sitting's
       words would then be testing words that were never in it. Inflections
       are fine: `abated` still tests `abate`. */
    const stem = headword.trim().toLowerCase().slice(0, Math.max(4, headword.length - 3));
    const answers = q.options.filter((o) => o.correct).map((o) => o.text.trim().toLowerCase());
    if (!answers.some((a) => a.startsWith(stem))) return false;

    return true;
  }

  private static sample<T>(list: T[], n: number): T[] {
    if (list.length <= n) return list;
    const out: T[] = [];
    const step = list.length / n;
    for (let i = 0; i < n; i++) out.push(list[Math.floor(i * step)]);
    return out;
  }
}
