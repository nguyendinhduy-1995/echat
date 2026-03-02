import { NextRequest } from 'next/server';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// POST /api/ai/translate — Translate text using AI
export async function POST(req: NextRequest) {
    try {
        const authUser = await authenticateRequest(req);
        if (!authUser) return apiUnauthorized();

        const { text, targetLang } = await req.json();

        if (!text || text.trim().length === 0) {
            return apiError('Text is required', 400);
        }

        const lang = targetLang || 'en';
        const langNames: Record<string, string> = {
            en: 'English',
            vi: 'Vietnamese',
            ja: 'Japanese',
            ko: 'Korean',
            zh: 'Chinese',
        };

        // Use OpenAI-compatible API if available, otherwise simple dictionary
        const aiEndpoint = process.env.AI_ENDPOINT;
        const aiApiKey = process.env.AI_API_KEY;

        if (aiEndpoint && aiApiKey) {
            const res = await fetch(aiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${aiApiKey}`,
                },
                body: JSON.stringify({
                    model: process.env.AI_MODEL || 'gpt-4o-mini',
                    messages: [
                        { role: 'system', content: `You are a translator. Translate the following text to ${langNames[lang] || lang}. Response with ONLY the translated text, nothing else.` },
                        { role: 'user', content: text },
                    ],
                    max_tokens: 500,
                    temperature: 0.3,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                const translated = data.choices?.[0]?.message?.content?.trim() || '';
                return apiSuccess({ translated, lang });
            }
        }

        // Fallback: Return original text with a note
        return apiSuccess({
            translated: `[${langNames[lang] || lang}] ${text}`,
            lang,
            note: 'AI translation not configured. Set AI_ENDPOINT and AI_API_KEY in .env',
        });
    } catch (error) {
        console.error('[AI/Translate] Error:', error);
        return apiError('Internal server error', 500);
    }
}
