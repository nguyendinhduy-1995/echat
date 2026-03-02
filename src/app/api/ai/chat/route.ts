import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { apiError, apiSuccess, apiUnauthorized } from '@/lib/api-response';

// POST /api/ai/chat — AI Assistant chat (RAG + OpenAI) with persistent history
export async function POST(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    try {
        const body = await req.json();
        const { message } = body;

        if (!message) {
            return apiError('Message is required', 400);
        }

        // 1. Load workspace AI settings
        const settings = await prisma.workspaceSetting.findUnique({
            where: { workspaceId: user.workspaceId },
        });

        // 2. Load conversation history from DB (last 20 messages)
        const history = await prisma.aiChatMessage.findMany({
            where: { workspaceId: user.workspaceId, userId: user.userId },
            orderBy: { createdAt: 'desc' },
            take: 20,
            select: { role: true, content: true },
        });
        const conversationHistory = history.reverse(); // oldest first

        // 3. Save user message to DB
        await prisma.aiChatMessage.create({
            data: {
                workspaceId: user.workspaceId,
                userId: user.userId,
                role: 'user',
                content: message,
            },
        });

        // 4. Search knowledge chunks for relevant context
        const chunks = await prisma.knowledgeChunk.findMany({
            where: {
                doc: {
                    workspaceId: user.workspaceId,
                    status: 'ACTIVE' as any,
                },
                content: { contains: message, mode: 'insensitive' as any },
            },
            take: 5,
            include: {
                doc: { select: { id: true, title: true } },
            },
            orderBy: { createdAt: 'desc' },
        });

        const hasSources = chunks.length > 0;
        const uniqueDocs = [...new Map(chunks.map(c => [c.doc.id, c.doc])).values()];
        const kbContext = chunks.map(c => `[${c.doc.title}]: ${c.content}`).join('\n\n');

        let aiResponse: string;
        let powered = 'kb-only';

        // 5. If API key is configured, use OpenAI/Gemini
        if (settings?.aiApiKey) {
            try {
                const systemPrompt = settings.aiSystemPrompt ||
                    `Bạn là ${settings.aiAssistantName || 'Trợ lý AI'} nội bộ. Trả lời chính xác, ngắn gọn bằng tiếng Việt.`;

                const messages: any[] = [{ role: 'system', content: systemPrompt }];

                // Add KB context if available
                if (hasSources) {
                    messages.push({
                        role: 'system',
                        content: `Tài liệu nội bộ liên quan. Ưu tiên trả lời dựa trên thông tin này:\n\n${kbContext}`
                    });
                } else if (settings.aiKbOnly) {
                    messages.push({
                        role: 'system',
                        content: 'Không tìm thấy tài liệu liên quan trong Knowledge Base. Hãy thông báo cho người dùng.'
                    });
                }

                // Add conversation history from DB
                for (const msg of conversationHistory.slice(-10)) {
                    messages.push({ role: msg.role === 'user' ? 'user' : 'assistant', content: msg.content });
                }

                messages.push({ role: 'user', content: message });

                // Call AI API
                const apiUrl = settings.aiProvider === 'gemini'
                    ? 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
                    : 'https://api.openai.com/v1/chat/completions';

                const apiRes = await fetch(apiUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${settings.aiApiKey}`,
                    },
                    body: JSON.stringify({
                        model: settings.aiModel || 'gpt-4o-mini',
                        messages,
                        max_tokens: 1024,
                        temperature: 0.7,
                    }),
                });

                if (!apiRes.ok) {
                    const errData = await apiRes.text();
                    console.error('[AI] API error:', apiRes.status, errData);
                    aiResponse = `⚠️ AI API lỗi (${apiRes.status}). Kiểm tra API key trong Bảng quản trị → Huấn luyện AI.`;
                } else {
                    const aiData = await apiRes.json();
                    aiResponse = aiData.choices?.[0]?.message?.content || 'Không có phản hồi từ AI.';
                    powered = settings.aiProvider;
                }
            } catch (aiError: any) {
                console.error('[AI] API call failed:', aiError.message);
                aiResponse = 'Không thể kết nối tới AI API. Kiểm tra cài đặt.';
            }
        } else {
            // Fallback: KB-only response
            if (hasSources) {
                aiResponse = `Dựa trên tài liệu nội bộ:\n\n`;
                chunks.forEach((chunk, i) => {
                    aiResponse += `**${i + 1}. ${chunk.doc.title}**\n`;
                    aiResponse += `${chunk.content.substring(0, 200)}...\n\n`;
                });
                aiResponse += `\n_Nguồn: ${uniqueDocs.map(d => d.title).join(', ')}_`;
            } else {
                aiResponse = `Xin lỗi, tôi không tìm thấy thông tin liên quan đến "${message}" trong tài liệu nội bộ.\n\n💡 **Gợi ý:** Admin có thể cấu hình API Key trong **Bảng quản trị → Huấn luyện AI** để AI trả lời thông minh hơn.`;
            }
        }

        // 6. Save assistant response to DB
        await prisma.aiChatMessage.create({
            data: {
                workspaceId: user.workspaceId,
                userId: user.userId,
                role: 'assistant',
                content: aiResponse,
                sources: uniqueDocs.length > 0 ? uniqueDocs : undefined,
            },
        });

        return apiSuccess({
            response: aiResponse,
            sources: uniqueDocs.map(d => ({ id: d.id, title: d.title })),
            powered,
        });
    } catch (error) {
        console.error('[AI] Chat error:', error);
        return apiError('AI processing failed', 500);
    }
}

// GET /api/ai/chat — Load chat history for current user
export async function GET(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    try {
        const messages = await prisma.aiChatMessage.findMany({
            where: { workspaceId: user.workspaceId, userId: user.userId },
            orderBy: { createdAt: 'asc' },
            take: 100,
            select: { id: true, role: true, content: true, sources: true, createdAt: true },
        });

        return apiSuccess({ messages });
    } catch (error) {
        console.error('[AI] History error:', error);
        return apiError('Internal server error', 500);
    }
}

// DELETE /api/ai/chat — Clear chat history for current user
export async function DELETE(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    try {
        await prisma.aiChatMessage.deleteMany({
            where: { workspaceId: user.workspaceId, userId: user.userId },
        });

        return apiSuccess({ cleared: true });
    } catch (error) {
        console.error('[AI] Clear error:', error);
        return apiError('Internal server error', 500);
    }
}
