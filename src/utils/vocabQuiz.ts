import { VocabWord } from '../types/game';

export type QuizQuestionKind = 'MEANING' | 'SYN_ANT' | 'CONTEXT';

export interface LocalVocabQuizQuestion {
  id: string;
  wordId: string;
  word: string;
  kind: QuizQuestionKind;
  kindLabel: string;
  prompt: string;
  subPrompt?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function splitTerms(raw: string): string[] {
  return raw
    .split(/[,;/|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskWordInExample(example: string, word: string): string | null {
  const cleanExample = example.trim();
  const cleanWord = word.trim();
  if (!cleanExample || cleanWord.length < 3) return null;

  const exactRegex = new RegExp(`\\b${escapeRegExp(cleanWord)}\\w*\\b`, 'i');
  if (exactRegex.test(cleanExample)) {
    return cleanExample.replace(exactRegex, '_____');
  }

  // Fallback: match stem (first 5 chars) for inflected verbs/adjectives
  if (cleanWord.length >= 5) {
    const stem = cleanWord.slice(0, Math.max(4, cleanWord.length - 2));
    const stemRegex = new RegExp(`\\b${escapeRegExp(stem)}\\w*\\b`, 'i');
    if (stemRegex.test(cleanExample)) {
      return cleanExample.replace(stemRegex, '_____');
    }
  }
  return null;
}

function formatMeaning(w: VocabWord): string {
  const eng = w.english.trim();
  const hin = w.hindi.trim();
  if (hin && eng) return `${hin} — ${eng}`;
  return eng || hin || w.word;
}

export function generateLocalVocabQuiz(
  activeVocab: VocabWord[],
  requestedCount: 5 | 10
): LocalVocabQuizQuestion[] {
  if (activeVocab.length < 4) return [];

  const targetPool = shuffle(activeVocab).slice(0, Math.min(requestedCount, activeVocab.length));
  const kindsCycle: QuizQuestionKind[] = ['MEANING', 'SYN_ANT', 'CONTEXT'];

  return targetPool.map((target, idx) => {
    const preferredKind = kindsCycle[idx % kindsCycle.length];
    const others = shuffle(activeVocab.filter((w) => w.id !== target.id));

    // 1) Context Fill-in-the-Blank if requested & maskable
    const maskedSentence = maskWordInExample(target.example || '', target.word);
    if (preferredKind === 'CONTEXT' && maskedSentence) {
      const distractors = others
        .map((w) => w.word)
        .filter((w) => w.toLowerCase() !== target.word.toLowerCase())
        .slice(0, 3);
      if (distractors.length === 3) {
        const rawOptions = shuffle([target.word, ...distractors]);
        return {
          id: `vq_${target.id}_${idx}`,
          wordId: target.id,
          word: target.word,
          kind: 'CONTEXT',
          kindLabel: 'Context Fill-in-the-Blank',
          prompt: maskedSentence,
          subPrompt: target.hindi ? `Hint (${target.pos}): ${target.hindi}` : `${target.pos} · ${target.examTag}`,
          options: rawOptions,
          correctIndex: rawOptions.indexOf(target.word),
          explanation: `${target.word}: ${formatMeaning(target)}`,
        };
      }
    }

    // 2) Synonym / Antonym Identification if requested & available
    const syns = splitTerms(target.synonyms || '');
    const ants = splitTerms(target.antonyms || '');
    if (preferredKind === 'SYN_ANT' && (syns.length > 0 || ants.length > 0)) {
      const useSynonym = syns.length > 0 && (ants.length === 0 || idx % 2 === 0);
      const answer = useSynonym ? syns[0] : ants[0];
      const poolTerms = others
        .flatMap((w) => [
          ...splitTerms(useSynonym ? w.synonyms || '' : w.antonyms || ''),
          w.word,
        ])
        .filter((term) => term.toLowerCase() !== answer.toLowerCase() && term.toLowerCase() !== target.word.toLowerCase());
      const uniqueDistractors = Array.from(new Set(poolTerms)).slice(0, 3);

      if (uniqueDistractors.length === 3) {
        const rawOptions = shuffle([answer, ...uniqueDistractors]);
        return {
          id: `vq_${target.id}_${idx}`,
          wordId: target.id,
          word: target.word,
          kind: 'SYN_ANT',
          kindLabel: useSynonym ? 'Synonym Identification' : 'Antonym Identification',
          prompt: useSynonym
            ? `Choose the closest SYNONYM for "${target.word}"`
            : `Choose the clearest ANTONYM for "${target.word}"`,
          subPrompt: `${target.pos} · ${target.examTag}`,
          options: rawOptions,
          correctIndex: rawOptions.indexOf(answer),
          explanation: `${target.word} (${target.hindi || target.english}) — ${
            useSynonym ? `Synonyms: ${target.synonyms}` : `Antonyms: ${target.antonyms}`
          }`,
        };
      }
    }

    // 3) Bilingual Meaning Match (alternates Word->Meaning and Meaning->Word)
    const reverseMatch = idx % 2 === 1 && target.hindi.trim().length > 0;
    if (reverseMatch) {
      const distractors = others
        .map((w) => w.word)
        .filter((w) => w.toLowerCase() !== target.word.toLowerCase())
        .slice(0, 3);
      const rawOptions = shuffle([target.word, ...distractors]);
      return {
        id: `vq_${target.id}_${idx}`,
        wordId: target.id,
        word: target.word,
        kind: 'MEANING',
        kindLabel: 'Bilingual Meaning Match',
        prompt: `Which word matches: "${formatMeaning(target)}"?`,
        subPrompt: `${target.pos} · ${target.examTag}`,
        options: rawOptions,
        correctIndex: rawOptions.indexOf(target.word),
        explanation: target.mnemonic
          ? `${target.word}: ${formatMeaning(target)} · Hook: ${target.mnemonic}`
          : `${target.word}: ${formatMeaning(target)}`,
      };
    }

    const answerMeaning = formatMeaning(target);
    const distractorMeanings = Array.from(
      new Set(others.map((w) => formatMeaning(w)).filter((m) => m !== answerMeaning))
    ).slice(0, 3);

    const rawOptions = shuffle([answerMeaning, ...distractorMeanings]);
    return {
      id: `vq_${target.id}_${idx}`,
      wordId: target.id,
      word: target.word,
      kind: 'MEANING',
      kindLabel: 'Meaning Match (English / Hindi)',
      prompt: `Select the accurate meaning for "${target.word}"`,
      subPrompt: target.phonetic ? `${target.phonetic} · ${target.pos}` : `${target.pos} · ${target.examTag}`,
      options: rawOptions,
      correctIndex: rawOptions.indexOf(answerMeaning),
      explanation: target.mnemonic
        ? `${target.word}: ${answerMeaning} · Hook: ${target.mnemonic}`
        : `${target.word}: ${answerMeaning}`,
    };
  });
}
