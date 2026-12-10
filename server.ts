import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Module 13 (ANA-15): Privacy-respecting AI habit recommendations
  app.post('/api/ai/recommendations', async (req, res) => {
    try {
      const { consentGranted, goals, currentHabitTitles, struggleCategories, academicContext } = req.body ?? {};
      if (!consentGranted) {
        return res.status(400).json({
          error: 'Privacy consent is required before generating AI habit recommendations.',
        });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
      }

      const safeGoals = Array.isArray(goals) ? goals.slice(0, 8).map(String) : [];
      const safeHabits = Array.isArray(currentHabitTitles) ? currentHabitTitles.slice(0, 12).map(String) : [];
      const safeStruggles = Array.isArray(struggleCategories) ? struggleCategories.slice(0, 5).map(String) : [];
      const safeAcademic = typeof academicContext === 'string' ? academicContext.slice(0, 120) : 'University student';

      const prompt = [
        `You are designing practical, realistic, non-overwhelming daily or weekly habits for a student.`,
        `Student academic context: ${safeAcademic}`,
        `Stated personal improvement goals: ${safeGoals.length ? safeGoals.join(', ') : 'Study consistency, health, reading'}`,
        `Existing active habits (do not duplicate these): ${safeHabits.length ? safeHabits.join(', ') : 'None yet'}`,
        `Categories where consistency has recently dipped: ${safeStruggles.length ? safeStruggles.join(', ') : 'None noted'}`,
        `Recommend exactly 3 measurable habits with realistic minimum completion thresholds so the student avoids burnout.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Return concise, concrete student habit suggestions with explicit numeric targets, measurement units, and realistic minimum completion values.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'Short habit title under 60 chars' },
                    category: { type: Type.STRING, description: 'One of: study, health, coding, reading, mindfulness' },
                    scheduleType: { type: Type.STRING, description: 'One of: daily, flexible_weekly' },
                    targetValue: { type: Type.NUMBER, description: 'Numeric target' },
                    unit: { type: Type.STRING, description: 'Unit such as minutes, pages, questions' },
                    minCompletion: { type: Type.NUMBER, description: 'Smaller realistic minimum amount' },
                    difficulty: { type: Type.STRING, description: 'One of: easy, medium, hard' },
                    rationale: { type: Type.STRING, description: '1-sentence explanation grounded in student goals' },
                  },
                  required: ['title', 'category', 'scheduleType', 'targetValue', 'unit', 'minCompletion', 'difficulty', 'rationale'],
                },
              },
            },
            required: ['recommendations'],
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      return res.json({
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate AI habit recommendations.';
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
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
    console.log(`StrideCampus server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
