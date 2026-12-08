import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentResponse } from '@google/genai';
import { parseAndNormalizeGeminiAnalysis } from './src/utils/incidentLogic.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ANALYSIS_MODEL = 'gemini-4-hydrogen';
const FALLBACK_ANALYSIS_MODEL = 'gemini-3.1-flash-lite';
const TRANSCRIPTION_MODEL = 'gemini-3.5-transcribe';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/aac',
]);

const VALID_CATEGORIES = new Set([
  'Natural Disaster',
  'Infrastructure',
  'Fire & Hazmat',
  'Medical',
  'Utility Outage',
  'Traffic & Transit',
  'Security & Public Safety',
  'Other',
]);

function getConfiguredApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return key;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 22_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeLogMessage(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]')
    .slice(0, 400);
}

function extractGeminiErrorSummary(err: unknown): {
  status?: number;
  name: string;
  message: string;
} {
  const name = err instanceof Error ? err.name : 'UnknownError';
  const rawMessage = err instanceof Error ? err.message : String(err);
  let cleanMessage = rawMessage;
  let status =
    typeof (err as { status?: unknown })?.status === 'number'
      ? ((err as { status: number }).status)
      : undefined;

  try {
    const maybeJson = JSON.parse(rawMessage) as {
      error?: { code?: number; message?: string; status?: string };
    };
    if (maybeJson?.error?.message) {
      cleanMessage = maybeJson.error.message;
    }
    if (!status && typeof maybeJson?.error?.code === 'number') {
      status = maybeJson.error.code;
    }
  } catch {
    // Keep rawMessage
  }

  return {
    ...(status ? { status } : {}),
    name,
    message: sanitizeLogMessage(cleanMessage),
  };
}

function extractTextFromGenerateContentResponse(response: GenerateContentResponse): string {
  const direct = typeof response.text === 'string' ? response.text.trim() : '';
  if (direct) return direct;

  const candidates = response.candidates ?? [];
  for (const candidate of candidates) {
    const parts = candidate.content?.parts ?? [];
    const collected = parts
      .map((part) => {
        const p = part as { text?: string; thought?: boolean };
        if (typeof p.text === 'string' && !p.thought) {
          return p.text;
        }
        return '';
      })
      .join('')
      .trim();
    if (collected) return collected;
  }

  return '';
}

function isRetryableModelFailure(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = typeof (err as { status?: unknown })?.status === 'number'
    ? (err as { status: number }).status
    : undefined;
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

function shouldFailoverToSecondaryModel(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const status = typeof (err as { status?: unknown })?.status === 'number'
    ? (err as { status: number }).status
    : undefined;
  return (
    isRetryableModelFailure(err) ||
    status === 404 ||
    msg.includes('NOT_FOUND') ||
    (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) ||
    msg.toLowerCase().includes('timeout') ||
    msg.toLowerCase().includes('aborted')
  );
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Concise factual incident headline under 120 characters.',
    },
    incidentType: {
      type: Type.STRING,
      description: 'Specific incident classification label.',
    },
    summary: {
      type: Type.STRING,
      description: 'Neutral factual summary strictly grounded in the submitted inputs.',
    },
    priority: {
      type: Type.STRING,
      enum: ['Critical', 'High', 'Medium', 'Low'],
      description: 'Triage severity level.',
    },
    priorityExplanation: {
      type: Type.STRING,
      description: 'Clear explanation justifying why this priority was assigned.',
    },
    potentialHazards: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Potential hazards inferred cautiously from the report or image.',
    },
    availableEvidence: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Concrete facts directly present in the submission or media.',
    },
    missingInformation: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Important missing details needed for response assessment.',
    },
    uncertainties: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Uncertain, ambiguous, or unverified aspects of the report.',
    },
    recommendedActions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Practical immediate safety steps for the reporter or coordinator.',
    },
    officialResources: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Relevant official emergency services or public preparedness resources.',
    },
  },
  required: [
    'title',
    'incidentType',
    'summary',
    'priority',
    'priorityExplanation',
    'potentialHazards',
    'availableEvidence',
    'missingInformation',
    'uncertainties',
    'recommendedActions',
    'officialResources',
  ],
};

interface MediaPayload {
  mimeType: string;
  data: string;
}

interface AnalyzeRequestBody {
  description?: string;
  locationText?: string;
  category?: string;
  latitude?: number | null;
  longitude?: number | null;
  image?: MediaPayload | null;
  audio?: MediaPayload | null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(getConfiguredApiKey()),
      analysisModel: ANALYSIS_MODEL,
      transcriptionModel: TRANSCRIPTION_MODEL,
      runtimeEnv: process.env.NODE_ENV || 'development',
    });
  });

  app.get('/api/config/status', (_req, res) => {
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(getConfiguredApiKey()),
      analysisModel: ANALYSIS_MODEL,
      transcriptionModel: TRANSCRIPTION_MODEL,
      runtimeEnv: process.env.NODE_ENV || 'development',
    });
  });

  app.post('/api/analyze', async (req, res) => {
    const requestId = Math.random().toString(36).slice(2, 8);
    const body = (req.body || {}) as AnalyzeRequestBody;
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const locationText = typeof body.locationText === 'string' ? body.locationText.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';

    if (!locationText || locationText.length < 2 || locationText.length > 300) {
      res.status(400).json({
        error: 'A valid location description (2–300 characters) is required.',
      });
      return;
    }

    if (!VALID_CATEGORIES.has(category)) {
      res.status(400).json({
        error: 'A valid incident category is required.',
      });
      return;
    }

    const hasImage = Boolean(body.image?.data && body.image?.mimeType);
    const hasAudio = Boolean(body.audio?.data && body.audio?.mimeType);

    if (!description && !hasImage && !hasAudio) {
      res.status(400).json({
        error: 'Provide an emergency description, an image, or an audio recording to analyze.',
      });
      return;
    }

    if (description.length > 5000) {
      res.status(400).json({ error: 'Description must not exceed 5,000 characters.' });
      return;
    }

    if (hasImage && body.image) {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(body.image.mimeType)) {
        res.status(400).json({ error: 'Unsupported image format. Use JPEG, PNG, WEBP, or GIF.' });
        return;
      }
      if (body.image.data.length > 10_000_000) {
        res.status(400).json({ error: 'Image attachment exceeds size limit (~7MB).' });
        return;
      }
    }

    if (hasAudio && body.audio) {
      if (!ALLOWED_AUDIO_MIME_TYPES.has(body.audio.mimeType)) {
        res.status(400).json({ error: 'Unsupported audio format. Use MP3, WAV, WEBM, OGG, or M4A.' });
        return;
      }
      if (body.audio.data.length > 12_000_000) {
        res.status(400).json({ error: 'Audio attachment exceeds size limit (~8MB).' });
        return;
      }
    }

    const apiKey = getConfiguredApiKey();
    if (!apiKey) {
      console.warn(`[analyze:${requestId}] Rejected request: GEMINI_API_KEY not configured.`);
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Set GEMINI_API_KEY in the server environment (Settings > Secrets in AI Studio, or Cloud Run secret env vars) to enable live analysis.',
      });
      return;
    }

    console.info(
      `[analyze:${requestId}] Starting analysis`,
      JSON.stringify({
        category,
        descLength: description.length,
        hasLocation: Boolean(locationText),
        hasImage,
        hasAudio,
      })
    );

    const callWithRetry = async <T,>(
      stage: string,
      fn: () => Promise<T>,
      maxAttempts = 2
    ): Promise<T> => {
      let lastErr: unknown;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          return await fn();
        } catch (err) {
          lastErr = err;
          const summary = extractGeminiErrorSummary(err);
          console.warn(
            `[analyze:${requestId}] Attempt ${attempt}/${maxAttempts} failed (${stage})`,
            JSON.stringify(summary)
          );
          if (!isRetryableModelFailure(err) || attempt === maxAttempts) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, 600 * attempt));
        }
      }
      throw lastErr;
    };

    try {
      const ai = createGeminiClient(apiKey);
      let audioTranscript: string | undefined;

      if (hasAudio && body.audio) {
        const transcriptResponse = await callWithRetry('audio-transcription', () =>
          ai.models.generateContent({
            model: TRANSCRIPTION_MODEL,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: body.audio!.mimeType,
                    data: body.audio!.data,
                  },
                },
                {
                  text: 'Transcribe this emergency report audio verbatim. Preserve uncertainty, pauses, or unintelligible sections explicitly as [unclear]. Do not invent details.',
                },
              ],
            },
            config: {
              abortSignal: AbortSignal.timeout(22_000),
            },
          })
        );
        audioTranscript =
          extractTextFromGenerateContentResponse(transcriptResponse) || undefined;
      }

      const coordLine =
        typeof body.latitude === 'number' &&
        typeof body.longitude === 'number' &&
        Number.isFinite(body.latitude) &&
        Number.isFinite(body.longitude)
          ? `Supplied Coordinates: ${body.latitude}, ${body.longitude}`
          : 'Supplied Coordinates: None supplied (do NOT invent coordinates)';

      const promptLines = [
        `Submitted Incident Category: ${category}`,
        `Submitted Location Description: ${locationText}`,
        coordLine,
        `Submitted Text Report: ${description || '[No text provided; analyze attached media only]'}`,
      ];

      if (audioTranscript) {
        promptLines.push(`Transcribed Audio Evidence:\n${audioTranscript}`);
      }

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (hasImage && body.image) {
        parts.push({
          inlineData: {
            mimeType: body.image.mimeType,
            data: body.image.data,
          },
        });
      }
      parts.push({ text: promptLines.join('\n\n') });

      const systemInstruction = [
        'You are RescueBridge, an emergency intelligence triage assistant.',
        'Convert messy, incomplete real-world incident reports into structured JSON.',
        'STRICT GROUNDING RULES:',
        '1. NEVER invent facts, casualties, addresses, coordinates, causes, or agency responses not present in the submitted text, audio transcript, or image.',
        '2. Clearly separate verified/observed evidence (availableEvidence) from unverified claims or visual ambiguities (uncertainties) and absent operational facts (missingInformation).',
        '3. Assign priority strictly as one of: Critical, High, Medium, Low, and explain why in priorityExplanation.',
        '4. In recommendedActions and officialResources, provide practical safety guidance and official resources (e.g., 911/local dispatch, Poison Control 1-800-222-1222, Ready.gov).',
        '5. NEVER claim or imply that RescueBridge has contacted emergency services or dispatched responders.',
        '6. Return a single JSON object with keys: title, incidentType, summary, priority, priorityExplanation, potentialHazards, availableEvidence, missingInformation, uncertainties, recommendedActions, officialResources.',
      ].join('\n');

      const invokeAnalysisModel = async (
        modelName: string,
        useSchema: boolean,
        thinkingLevel?: ThinkingLevel
      ): Promise<GenerateContentResponse> => {
        return ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config: {
            abortSignal: AbortSignal.timeout(22_000),
            ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
            systemInstruction,
            responseMimeType: 'application/json',
            ...(useSchema ? { responseSchema: ANALYSIS_RESPONSE_SCHEMA } : {}),
          },
        });
      };

      const candidatePlans: Array<{
        model: string;
        useSchema: boolean;
        thinkingLevel?: ThinkingLevel;
      }> = [
        { model: ANALYSIS_MODEL, useSchema: true, thinkingLevel: ThinkingLevel.LOW },
        { model: FALLBACK_ANALYSIS_MODEL, useSchema: true, thinkingLevel: ThinkingLevel.MINIMAL },
        { model: FALLBACK_ANALYSIS_MODEL, useSchema: false },
      ];

      let modelUsed = ANALYSIS_MODEL;
      let lastOutcomeError: unknown = null;
      let normalizedAnalysis: ReturnType<typeof parseAndNormalizeGeminiAnalysis>['analysis'] | null =
        null;

      for (let i = 0; i < candidatePlans.length; i++) {
        const plan = candidatePlans[i];
        const t0 = Date.now();
        try {
          const response = await callWithRetry(
            `${plan.model}${plan.useSchema ? ':schema' : ':json'}`,
            () => invokeAnalysisModel(plan.model, plan.useSchema, plan.thinkingLevel),
            i === 0 ? 2 : 1
          );

          const finishReason = response.candidates?.[0]?.finishReason ?? 'UNKNOWN';
          const blockReason = response.promptFeedback?.blockReason;
          const rawText = extractTextFromGenerateContentResponse(response);
          const parseOutcome = parseAndNormalizeGeminiAnalysis(rawText, {
            category,
            locationText,
            audioTranscript,
          });

          console.info(
            `[analyze:${requestId}] Model response metadata`,
            JSON.stringify({
              model: plan.model,
              useSchema: plan.useSchema,
              durationMs: Date.now() - t0,
              finishReason,
              ...(blockReason ? { blockReason } : {}),
              rawTextLength: rawText.length,
              parseOk: parseOutcome.ok,
              ...(parseOutcome.reason ? { parseReason: parseOutcome.reason } : {}),
            })
          );

          if (parseOutcome.ok && parseOutcome.analysis) {
            normalizedAnalysis = parseOutcome.analysis;
            modelUsed = plan.model;
            break;
          }

          lastOutcomeError = new Error(
            parseOutcome.reason || 'Gemini returned an unusable response.'
          );
        } catch (err) {
          lastOutcomeError = err;
          if (!shouldFailoverToSecondaryModel(err) && i === 0) {
            // If primary failed with a non-transient error (e.g. 400/403), only continue if schema caused a 400
            const summary = extractGeminiErrorSummary(err);
            if (summary.status !== 400) {
              throw err;
            }
          }
        }
      }

      if (!normalizedAnalysis) {
        if (lastOutcomeError instanceof Error && shouldFailoverToSecondaryModel(lastOutcomeError)) {
          throw lastOutcomeError;
        }
        const reasonMsg =
          lastOutcomeError instanceof Error
            ? sanitizeLogMessage(lastOutcomeError.message)
            : 'Gemini returned incomplete structured analysis.';
        res.status(502).json({
          error: `Analysis could not be completed from the model response: ${reasonMsg}`,
        });
        return;
      }

      res.json({
        analysis: normalizedAnalysis,
        modelUsed,
        fallbackUsed: modelUsed !== ANALYSIS_MODEL,
        transcribedAudio: Boolean(audioTranscript),
      });
    } catch (err: unknown) {
      if (res.headersSent) return;
      const summary = extractGeminiErrorSummary(err);
      console.error(`[analyze:${requestId}] Gemini analysis failed`, JSON.stringify(summary));

      if (
        summary.name === 'TimeoutError' ||
        summary.name === 'AbortError' ||
        summary.message.toLowerCase().includes('aborted') ||
        summary.message.toLowerCase().includes('timeout')
      ) {
        res.status(504).json({
          error: 'Gemini analysis timed out waiting for the model. Please try again in a moment.',
        });
        return;
      }
      if (
        summary.status === 403 ||
        summary.message.includes('API_KEY_INVALID') ||
        summary.message.includes('PERMISSION_DENIED')
      ) {
        res.status(403).json({
          error:
            'Gemini API authentication failed. Check GEMINI_API_KEY configuration in Settings > Secrets.',
        });
        return;
      }
      if (summary.status === 429 || summary.message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Gemini API quota limit reached. Please retry shortly or check quota limits.',
        });
        return;
      }
      if (summary.status === 503 || summary.message.includes('UNAVAILABLE')) {
        res.status(503).json({
          error: `Gemini service is temporarily busy: ${summary.message}`,
        });
        return;
      }
      res.status(500).json({ error: `Analysis failed: ${summary.message}` });
    }
  });

  // Vite middleware in dev; static dist serving in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RescueBridge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RescueBridge server:', err);
  process.exit(1);
});
