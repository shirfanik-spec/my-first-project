/* Daynest — Optional Gemini AI Assistant (BYOK Interactions API + Graceful Offline Fallbacks) */

import { CATEGORIES, computeDayStats, ensureDay, toDateKey } from './storage.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

function extractText(data) {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  if (Array.isArray(data?.steps)) {
    const chunks = [];
    for (const step of data.steps) {
      if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item.type === 'text' && item.text) chunks.push(item.text);
        }
      }
    }
    if (chunks.length) return chunks.join('\n').trim();
  }
  if (Array.isArray(data?.outputs)) {
    const chunks = data.outputs.filter((o) => o.type === 'text' && o.text).map((o) => o.text);
    if (chunks.length) return chunks.join('\n').trim();
  }
  return '';
}

function safeParseJson(text) {
  const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('Could not parse structured JSON from the AI response.');
  }
}

function friendlyError(status, detail) {
  if (status === 400) return `Bad request (400): ${detail || 'Check your model name or prompt.'}`;
  if (status === 401 || status === 403) return `Auth error (${status}): Check that your Gemini API key is valid and enabled for this model.`;
  if (status === 404) return `Model not found (404): Try "gemini-helium" or "gemini-3.5-flash-lite".`;
  if (status === 429) return `Rate limit reached (429): Please wait a moment and try again.`;
  return detail || `Request failed (${status || 'network error'}).`;
}

async function callGemini({ apiKey, model, input, systemInstruction, responseFormat }) {
  const key = (apiKey || '').trim();
  if (!key) throw new Error('NO_KEY');

  const body = {
    model: (model || 'gemini-helium').trim(),
    input,
  };
  if (systemInstruction) {
    body.system_instruction = systemInstruction;
  }
  if (responseFormat) {
    body.response_format = responseFormat;
  }

  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    throw new Error('Network error reaching Gemini API. Check your internet connection.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data?.error?.message || data?.message || '';
    throw new Error(friendlyError(res.status, detail));
  }

  const text = extractText(data);
  if (!text) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }
  return text;
}

export async function testGeminiConnection(apiKey, model) {
  const text = await callGemini({
    apiKey,
    model,
    input: 'Reply with exactly: Purr! Connected.',
    systemInstruction: 'Be concise.',
  });
  return text;
}

function summarizeDayContext(state, dayKey) {
  const day = ensureDay(state, dayKey);
  const stats = computeDayStats(state, dayKey);
  const p = day.topPriorities.map((i) => `${i.done ? '[x]' : '[ ]'} ${i.text}`).join('; ') || 'none';
  const t = day.tasks.map((i) => `${i.done ? '[x]' : '[ ]'} ${i.text}`).join('; ') || 'none';
  const b = day.blocks.map((i) => `${i.start}-${i.end} ${i.title}`).join('; ') || 'none';
  return `Date: ${dayKey}. Score: ${stats.score}%. Focus minutes: ${stats.focusMinutes}. Top 3: ${p}. Tasks: ${t}. Blocks: ${b}. Note: ${day.note || 'none'}.`;
}

export function getOfflineKittyReply(prompt) {
  const lower = prompt.toLowerCase();
  if (lower.includes('lazy') || lower.includes('tired') || lower.includes('unmotivated')) {
    return 'Mrrp… cozy energy counts too! Pick just ONE 5-minute tiny win (tidy one corner, drink water, or open your document). If you still want to stop after 5 minutes, give yourself permission to rest.';
  }
  if (lower.includes('break down') || lower.includes('split')) {
    return 'Tap the tiny sparkle wand on any task card to split it into bite-sized steps! Or tell me one big task and follow: 1) prep workspace, 2) do a messy 10-min draft, 3) refine one detail, 4) mark it done & stretch.';
  }
  if (lower.includes('plan')) {
    return 'Try the Rule of 3 today:\n• 1 deep focus win before noon\n• 1 steady progress task after lunch\n• 1 gentle rest or personal anchor\n\nAdd a Gemini API key in Settings anytime for live custom planning & Magic Fill!';
  }
  const tips = [
    'Purr… short 25-minute Focus sprints beat staring at a huge list. Want to start one on the Focus tab?',
    'Warm paw reminder: protect your Top 3 first, and let tiny chores wait until afternoon.',
    'If a task feels heavy, shrink the first step until it feels laughably easy — like opening the file or writing just one sentence.',
  ];
  return tips[Math.floor(Math.random() * tips.length)];
}

export async function askKitty(state, dayKey, userPrompt) {
  const hasKey = Boolean(state.settings.geminiApiKey?.trim());
  if (!hasKey) {
    return {
      text: getOfflineKittyReply(userPrompt),
      offline: true,
    };
  }

  const context = summarizeDayContext(state, dayKey);
  const text = await callGemini({
    apiKey: state.settings.geminiApiKey,
    model: state.settings.activeModel,
    systemInstruction:
      'You are Kitty, a warm, gentle, cozy cat companion inside the Daynest daily planner app. Keep replies concise (2–5 short sentences or brief bullets), kind, practical, and lightly cat-flavored without being cringe. Reference the user’s current tasks when helpful.',
    input: `Today's planner context:\n${context}\n\nUser asks: ${userPrompt}`,
  });
  return { text, offline: false };
}

function offlineMagicFill(rawText) {
  const lines = rawText
    .split(/[\n.;]+/)
    .map((l) => l.replace(/^[-*•\d.)]+\s*/, '').trim())
    .filter((l) => l.length > 2)
    .slice(0, 8);

  const topPriorities = lines.slice(0, 3);
  const startHours = [9, 11, 14, 16, 18];
  const cats = ['deep', 'study', 'creative', 'personal', 'rest'];
  const timeBlocks = lines.slice(0, 5).map((title, idx) => {
    const h = startHours[idx] ?? 19;
    const lower = title.toLowerCase();
    let category = cats[idx % cats.length];
    if (/(study|read|learn|exam|course|notes)/.test(lower)) category = 'study';
    else if (/(draw|write|design|sketch|create|music)/.test(lower)) category = 'creative';
    else if (/(walk|nap|rest|tea|stretch|lunch|dinner|break)/.test(lower)) category = 'rest';
    else if (/(clean|buy|gym|call|errand|laundry|grocery)/.test(lower)) category = 'personal';
    else if (/(code|build|report|work|project|meeting|sprint)/.test(lower)) category = 'deep';

    return {
      start: `${String(h).padStart(2, '0')}:00`,
      end: `${String(h + 1).padStart(2, '0')}:00`,
      title: title.slice(0, 48),
      category,
    };
  });

  return { topPriorities, timeBlocks, offline: true };
}

export async function generateMagicFill(state, rawText) {
  const hasKey = Boolean(state.settings.geminiApiKey?.trim());
  if (!hasKey) {
    return offlineMagicFill(rawText);
  }

  const schema = {
    type: 'object',
    properties: {
      topPriorities: {
        type: 'array',
        items: { type: 'string' },
        description: 'Up to 3 concise most important priorities for the day',
      },
      timeBlocks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            start: { type: 'string', description: '24h HH:MM format e.g. 09:00' },
            end: { type: 'string', description: '24h HH:MM format e.g. 10:30' },
            title: { type: 'string', description: 'Short task title' },
            category: {
              type: 'string',
              enum: ['deep', 'study', 'creative', 'personal', 'rest'],
            },
          },
          required: ['start', 'end', 'title', 'category'],
        },
      },
    },
    required: ['topPriorities', 'timeBlocks'],
  };

  const raw = await callGemini({
    apiKey: state.settings.geminiApiKey,
    model: state.settings.activeModel,
    systemInstruction:
      'Turn messy daily plans into a calm, realistic schedule with up to 3 top priorities and 3–6 non-overlapping time blocks (24h HH:MM). Use only category values: deep, study, creative, personal, rest.',
    input: `Plan text:\n${rawText}`,
    responseFormat: schema,
  });

  const parsed = safeParseJson(raw);
  const topPriorities = Array.isArray(parsed.topPriorities)
    ? parsed.topPriorities.map((s) => String(s).trim()).filter(Boolean).slice(0, 3)
    : [];
  const timeBlocks = Array.isArray(parsed.timeBlocks)
    ? parsed.timeBlocks
        .map((b) => ({
          start: /^\d{2}:\d{2}$/.test(b.start) ? b.start : '09:00',
          end: /^\d{2}:\d{2}$/.test(b.end) ? b.end : '10:00',
          title: String(b.title || 'Focus block').trim(),
          category: CATEGORIES[b.category] ? b.category : 'deep',
        }))
        .slice(0, 8)
    : [];

  return { topPriorities, timeBlocks, offline: false };
}

export async function generateSubtasks(state, taskText) {
  const hasKey = Boolean(state.settings.geminiApiKey?.trim());
  if (!hasKey) {
    return {
      subtasks: [
        `Clear desk & gather what’s needed for “${taskText.slice(0, 26)}”`,
        'Spend 10 calm minutes on the first small piece',
        'Finish the core step & double-check details',
      ],
      offline: true,
    };
  }

  const schema = {
    type: 'object',
    properties: {
      subtasks: {
        type: 'array',
        items: { type: 'string' },
      },
    },
    required: ['subtasks'],
  };

  const raw = await callGemini({
    apiKey: state.settings.geminiApiKey,
    model: state.settings.activeModel,
    systemInstruction:
      'Break a task into 3 to 4 tiny, friendly, actionable subtasks (each under 10 words).',
    input: `Task: ${taskText}`,
    responseFormat: schema,
  });
  const parsed = safeParseJson(raw);
  const subtasks = Array.isArray(parsed.subtasks)
    ? parsed.subtasks.map((s) => String(s).trim()).filter(Boolean).slice(0, 4)
    : [];
  return { subtasks, offline: false };
}

export async function generateDayInsight(state, stats) {
  const hasKey = Boolean(state.settings.geminiApiKey?.trim());
  if (!hasKey) {
    const tone =
      stats.score >= 75
        ? 'You moved through today with wonderful calm focus and showed up for what mattered most. Tomorrow, keep one cozy buffer block to celebrate your streak!'
        : stats.score >= 40
        ? 'Steady, honest progress counts far more than perfection — every ticked box built momentum. Tomorrow, start with just your smallest Priority #1 to spark easy flow.'
        : 'Rest days and gentle starts keep your creative engine warm for the long run. Tomorrow, pick one kind, tiny win and let that be plenty.';
    return { text: tone, offline: true };
  }

  const text = await callGemini({
    apiKey: state.settings.geminiApiKey,
    model: state.settings.activeModel,
    systemInstruction:
      'You are Kitty inside Daynest. Write a warm, encouraging 2-sentence reflection on the user’s day plus 1 practical gentle tip for tomorrow. Keep it under 55 words total.',
    input: `Date: ${stats.dateKey}\nScore: ${stats.score}% (${stats.badge})\nTop 3 hit: ${stats.prioritiesHit}/${stats.prioritiesTotal}\nTime blocks done: ${stats.blocksDone}/${stats.blocksTotal}\nFocus minutes: ${stats.focusMinutes}\nTop category: ${stats.topCategory}\nEnd of day note: ${stats.note || 'none'}`,
  });
  return { text, offline: false };
}

export function getTodayFallbackKey() {
  return toDateKey();
}
