import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatus(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or unauthorized. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini rate or quota limit reached. Please try again shortly or check Settings > Secrets.',
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to reach Gemini intelligence service.',
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 1. Low-latency Vocab Mnemonic & Context Coach (gemini-3.1-flash-lite)
  app.post('/api/gemini/fast-vocab', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
      }
      const { word, hindi, english } = req.body ?? {};
      if (typeof word !== 'string' || word.trim().length === 0 || word.length > 80) {
        return res.status(400).json({ error: 'Invalid vocabulary word.' });
      }

      const safeWord = word.trim();
      const safeHindi = typeof hindi === 'string' ? hindi.slice(0, 160) : '';
      const safeEnglish = typeof english === 'string' ? english.slice(0, 300) : '';

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: `Target banking exam word: "${safeWord}" (Hindi: "${safeHindi}", Meaning: "${safeEnglish}"). Create a punchy, memorable bilingual mnemonic trick, a realistic The Hindu / RBI editorial sentence, and 1 high-yield exam trap tip (confusing pair or preposition usage).`,
        config: {
          systemInstruction:
            'You are a crisp Indian banking exam (IBPS PO, SBI PO, RBI Grade B) vocabulary coach. Be concise, punchy, and practical.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              mnemonic: { type: Type.STRING, description: 'Short catchy memory hook under 140 chars.' },
              editorialExample: { type: Type.STRING, description: 'Realistic economic/editorial sentence.' },
              examTrapTip: { type: Type.STRING, description: 'One concise IBPS/SBI exam usage tip.' },
            },
            required: ['mnemonic', 'editorialExample', 'examTrapTip'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const info = getErrorStatus(err);
      return res.status(info.status).json({ error: info.message });
    }
  });

  // 2. Deep Reasoning Strategy Advisor (gemini-4-hydrogen + ThinkingLevel.HIGH, no maxOutputTokens)
  app.post('/api/gemini/deep-strategy', async (req: Request, res: Response) => {
    try {
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
      }
      const { targetExam, scBalance, totalXp, rankTitle, streakDays, subjectSummary, recentMocks, syllabusStats } =
        req.body ?? {};

      const prompt = `Analyze this banking exam aspirant's live game telemetry and design a sharp, high-ROI 48-hour tactical battle plan:
- Target Exam: ${String(targetExam ?? 'IBPS PO').slice(0, 60)}
- Current Rank: ${String(rankTitle ?? 'Mains Strategist').slice(0, 60)} (${Number(totalXp ?? 0)} XP, ${Number(scBalance ?? 0)} SC, ${Number(streakDays ?? 0)}d streak)
- Subject Effort Balance: ${JSON.stringify(subjectSummary ?? {}).slice(0, 1200)}
- Recent Mocks: ${JSON.stringify(recentMocks ?? []).slice(0, 1500)}
- Syllabus Progress: ${JSON.stringify(syllabusStats ?? {}).slice(0, 1000)}

Provide:
1. Primary bottleneck diagnosis (quantifying accuracy vs speed vs coverage).
2. Exact 3-step tactical battle plan for the next 48 hours.
3. Recommended SC & Focus Cloak allocation.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are an elite IBPS PO, SBI PO, and RBI Grade B exam strategist. Diagnose weaknesses with surgical precision using the user metrics provided.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnosis: { type: Type.STRING },
              prioritySubject: { type: Type.STRING },
              tacticalSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              scAllocationTip: { type: Type.STRING },
            },
            required: ['diagnosis', 'prioritySubject', 'tacticalSteps', 'scAllocationTip'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json(parsed);
    } catch (err) {
      const info = getErrorStatus(err);
      return res.status(info.status).json({ error: info.message });
    }
  });

  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const isProductionMode =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.K_SERVICE) ||
    process.env.npm_lifecycle_event === 'start';

  if (isProductionMode && fs.existsSync(distIndexPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(distIndexPath);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Horney4Selection server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
