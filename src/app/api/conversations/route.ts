import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiCreated, apiUnauthorized, parsePagination, paginatedResponse } from '@/lib/api-response';

// GET /api/conversations — List user's conversations
export async function GET(req: NextRequest) {
    try {
        const user = await authenticateRequest(req);
        if (!user) return apiUnauthorized();

        const { searchParams } = new URL(req.url);
        const pagination = parsePagination(searchParams);

        const memberships = await prisma.conversationMember.findMany({
            where: {
                userId: user.userId,
                leftAt: null,
            },
            include: {
                conversation: {
                    include: {
                        members: {
                            where: { leftAt: null },
                            include: {
                                user: {
                                    select: { id: true, displayName: true, avatarUrl: true, email: true },
                                },
                            },
                        },
                        messages: {
                            orderBy: { createdAt: 'desc' },
                            take: 1,
                            include: {
                                sender: {
                                    select: { id: true, displayName: true },
                                },
                            },
                        },
                        _count: {
                            select: { messages: true },
                        },
                    },
                },
            },
            orderBy: { conversation: { updatedAt: 'desc' } },
            skip: pagination.skip,
            take: pagination.limit,
        });

        const total = await prisma.conversationMember.count({
            where: { userId: user.userId, leftAt: null },
        });

        const conversations = memberships.map(m => {
            const conv = m.conversation;
            const lastMessage = conv.messages[0] || null;
            const otherMembers = conv.members.filter(mem => mem.userId !== user.userId);

            // For DM, display the other user's name
            let displayTitle = conv.title;
            let displayAvatar = conv.avatarUrl;
            if (conv.type === 'DM' && otherMembers.length > 0) {
                displayTitle = otherMembers[0].user.displayName;
                displayAvatar = otherMembers[0].user.avatarUrl;
            }

            return {
                id: conv.id,
                type: conv.type,
                title: displayTitle,
                avatarUrl: displayAvatar,
                isAnnouncement: conv.isAnnouncement,
                isMuted: m.isMuted,
                myRole: m.role,
                memberCount: conv.members.length,
                members: conv.members.map(mem => ({
                    userId: mem.userId,
                    displayName: mem.user.displayName,
                    avatarUrl: mem.user.avatarUrl,
                    role: mem.role,
                })),
                lastMessage: lastMessage ? {
                    id: lastMessage.id,
                    content: lastMessage.type === 'TEXT' ? lastMessage.content : `[${lastMessage.type}]`,
                    senderName: lastMessage.sender?.displayName || 'System',
                    senderId: lastMessage.senderId,
                    type: lastMessage.type,
                    createdAt: lastMessage.createdAt,
                } : null,
                updatedAt: conv.updatedAt,
            };
        });

        return apiSuccess(paginatedResponse(conversations, total, pagination));
    } catch (error) {
        console.error('[Conversations/List] Error:', error);
        return apiError('Internal server error', 500);
    }
}

// POST /api/conversations — Create conversation (DM or Group)
export async function POST(req: NextRequest) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    try {
        const body = await req.json();
        const { type, title, memberIds } = body as {
            type: 'DM' | 'GROUP';
            title?: string;
            memberIds: string[];
        };

        if (!type || !memberIds || !Array.isArray(memberIds)) {
            return apiError('Type and memberIds are required', 400);
        }

        // DM validation: exactly 1 other user
        if (type === 'DM') {
            if (memberIds.length !== 1) {
                return apiError('DM requires exactly one other member', 400);
            }

            // Check if DM already exists between these two users
            const existingDMs = await prisma.conversation.findMany({
                where: {
                    workspaceId: user.workspaceId,
                    type: 'DM',
                    members: {
                        every: {
                            userId: { in: [user.userId, memberIds[0]] },
                            leftAt: null,
                        },
                    },
                },
                include: {
                    members: { where: { leftAt: null } },
                },
            });

            const existingDM = existingDMs.find(
                dm => dm.members.length === 2 &&
                    dm.members.some(m => m.userId === user.userId) &&
                    dm.members.some(m => m.userId === memberIds[0])
            );

            if (existingDM) {
                return apiSuccess({ id: existingDM.id, existing: true });
            }
        }

        // GROUP validation
        if (type === 'GROUP') {
            if (!title) {
                return apiError('Group title is required', 400);
            }
            if (memberIds.length < 1) {
                return apiError('Group must have at least one other member', 400);
            }
        }

        // Verify all members exist in workspace
        const validMembers = await prisma.user.findMany({
            where: {
                id: { in: memberIds },
                workspaceId: user.workspaceId,
                status: 'ACTIVE',
            },
            select: { id: true },
        });

        if (validMembers.length !== memberIds.length) {
            return apiError('One or more members not found or inactive', 400);
        }

        // Create conversation
        const allMemberIds = [user.userId, ...memberIds.filter(id => id !== user.userId)];

        const conversation = await prisma.conversation.create({
            data: {
                workspaceId: user.workspaceId,
                type,
                title: type === 'GROUP' ? title : null,
                members: {
                    create: allMemberIds.map((userId, i) => ({
                        userId,
                        role: i === 0 ? 'OWNER' : 'MEMBER',
                    })),
                },
            },
            include: {
                members: {
                    include: {
                        user: {
                            select: { id: true, displayName: true, avatarUrl: true },
                        },
                    },
                },
            },
        });

        // Create system message
        await prisma.message.create({
            data: {
                conversationId: conversation.id,
                type: 'SYSTEM',
                content: type === 'DM'
                    ? 'Cuộc trò chuyện đã được tạo'
                    : `Nhóm "${title}" đã được tạo`,
            },
        });

        await logAudit({
            workspaceId: user.workspaceId,
            actorId: user.userId,
            action: 'conversation.create',
            entityType: 'Conversation',
            entityId: conversation.id,
            meta: { type, title, memberCount: allMemberIds.length },
            ipAddress: getClientIp(req),
            userAgent: getUserAgent(req),
        });

        return apiCreated({
            id: conversation.id,
            type: conversation.type,
            title: conversation.title,
            members: conversation.members.map(m => ({
                userId: m.userId,
                displayName: m.user.displayName,
                avatarUrl: m.user.avatarUrl,
                role: m.role,
            })),
        });
    } catch (error) {
        console.error('[Conversations] Create error:', error);
        return apiError('Internal server error', 500);
    }
}
