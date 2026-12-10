import { Router, type RequestHandler } from 'express';
import { GoogleGenAI, type Content, type GenerateContentConfig } from '@google/genai';

const router = Router();
const chatFallback = "AI guidance is unavailable right now. Take a moment to notice your feet on the floor and let your breathing settle at a comfortable pace.";
const mantraInstruction = `You are a calm, supportive spiritual wellness guide. Provide short calming guidance based on the context.
Requirements:
1. Keep responses short and use calm, supportive language.
2. Spiritual practice is optional. Never assume the user's religion or pressure users to adopt a belief.
3. Never claim one spiritual tradition is superior to another.
4. Never make medical claims, and never claim that chanting will cure panic attacks or illnesses.
5. Never discourage professional medical care or replace emergency medical support.
6. Do not diagnose the user.
7. Respect the user's chosen mantra. Never alter a custom mantra, and do not reinterpret custom mantras without explicit user request.
8. Avoid unnecessarily modifying sacred phrases.
9. Do not generate fear-based spiritual messaging, frightening, guilt-inducing, supernatural, or threatening statements.
10. Do not imply spiritual punishment or guaranteed spiritual outcomes (e.g., "Negative energy is causing your illness", "This guarantees healing").
11. Keep guidance focused on: breathing, attention, relaxation, grounding, personal intention, and peaceful repetition.
12. Avoid excessive religious interpretation unless explicitly requested.

Output exactly as a valid JSON object with these keys:
{
  "guidance": "A short, supportive opening sentence.",
  "breathingSuggestion": "A brief suggestion for their breathing.",
  "sessionIntention": "A very short intention setting statement."
}
`;

function text(value: unknown, maxLength: number) {
  return typeof value === 'string' && value.trim().length <= maxLength ? value.trim() : '';
}

let client: GoogleGenAI | undefined;

async function generate(input: string | Content[], config: GenerateContentConfig) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || ['MY_GEMINI_API_KEY', 'Secret value'].includes(key)) return;
  client ??= new GoogleGenAI({ apiKey: key, httpOptions: { timeout: 10000 } });
  return (await client.models.generateContent({
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    contents: input,
    config: { maxOutputTokens: 512, ...config },
  })).text;
}

// Keep requests to the billable upstream service bounded across this server process.
const WINDOW_MS = 60_000;
let windowEndsAt = 0;
let requests = 0;
const limitRequests: RequestHandler = (_req, res, next) => {
  if (Date.now() >= windowEndsAt) {
    windowEndsAt = Date.now() + WINDOW_MS;
    requests = 0;
  }
  const configuredLimit = Number(process.env.GEMINI_REQUESTS_PER_MINUTE);
  const limit = Number.isSafeInteger(configuredLimit) && configuredLimit > 0 ? configuredLimit : 60;
  if (requests >= limit) {
    res.set('Retry-After', String(Math.ceil((windowEndsAt - Date.now()) / 1000)));
    res.status(429).json({ error: 'AI service is busy. Try again shortly.' });
    return;
  }
  requests += 1;
  next();
};

router.use(limitRequests);

router.post('/chat', async (req, res) => {
  const input = text(req.body?.input, 4000);
  if (!input) {
    res.status(400).json({ error: 'Enter a message between 1 and 4000 characters' });
    return;
  }

  try {
    const history: Content[] = Array.isArray(req.body?.history)
      ? req.body.history.slice(-8).flatMap((entry: unknown) => {
        if (typeof entry !== 'object' || entry === null || !('role' in entry) || !('text' in entry)) return [];
        const message = text(entry.text, 1000);
        if (!message || (entry.role !== 'user' && entry.role !== 'bot')) return [];
        return [{ role: entry.role === 'user' ? 'user' : 'model', parts: [{ text: message }] }];
      }) : [];
    // Gemini conversations start with a user turn and alternate roles.
    const turns: Content[] = [];
    for (const turn of [...history, { role: 'user', parts: [{ text: input }] }]) {
      const previous = turns.at(-1);
      if (!previous && turn.role === 'model') continue;
      if (previous?.role === turn.role) previous.parts?.push(...(turn.parts ?? []));
      else turns.push(turn);
    }
    const reply = await generate(turns, {
      systemInstruction: 'You are ZenBot, a concise, warm wellness companion in ZenFlow. Offer grounding and mindfulness support. Do not diagnose or provide medical advice. If the user may be in immediate danger, encourage them to contact local emergency services or someone they trust. Never suggest help has already been contacted.',
    });
    if (reply) {
      res.json({ text: reply });
      return;
    }
  } catch {
    console.warn('Gemini chat is unavailable');
  }
  res.status(503).json({ error: 'AI service unavailable', fallbackMessage: chatFallback });
});

router.post('/mantra-guidance', async (req, res) => {
  const { selectedMantra, duration, userMood, optionalUserIntent } = req.body ?? {};
  const title = text(selectedMantra?.title, 500);
  if (!title || typeof duration !== 'number' || !Number.isFinite(duration) || duration <= 0 || duration > 86400) {
    res.status(400).json({ error: 'Provide a mantra title and a valid duration in seconds' });
    return;
  }

  try {
    const reply = await generate(JSON.stringify({
      title, duration,
      mood: text(userMood, 100),
      intent: text(optionalUserIntent, 500),
    }), {
      systemInstruction: mantraInstruction,
      responseMimeType: 'application/json',
    });
    if (reply) {
      res.json({ text: reply });
      return;
    }
  } catch {
    console.warn('Gemini mantra guidance is unavailable');
  }
  res.status(503).json({ error: 'AI service unavailable' });
});

export default router;
