import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { authenticateRequest } from '@/lib/rbac';
import { logAudit, getClientIp, getUserAgent } from '@/lib/audit';
import { apiError, apiSuccess, apiUnauthorized, apiNotFound, apiForbidden } from '@/lib/api-response';

// GET /api/conversations/:id — Get conversation details
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;

    const membership = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId: id, userId: user.userId } },
    });
    if (!membership || membership.leftAt) return apiForbidden('Not a member of this conversation');

    const conversation = await prisma.conversation.findUnique({
        where: { id },
        include: {
            members: {
                where: { leftAt: null },
                include: {
                    user: {
                        select: { id: true, displayName: true, avatarUrl: true, email: true },
                    },
                },
            },
        },
    });

    if (!conversation) return apiNotFound('Conversation not found');

    const otherMembers = conversation.members.filter(m => m.userId !== user.userId);
    let displayTitle = conversation.title;
    let displayAvatar = conversation.avatarUrl;
    if (conversation.type === 'DM' && otherMembers.length > 0) {
        displayTitle = otherMembers[0].user.displayName;
        displayAvatar = otherMembers[0].user.avatarUrl;
    }

    return apiSuccess({
        id: conversation.id,
        type: conversation.type,
        title: displayTitle,
        avatarUrl: displayAvatar,
        isAnnouncement: conversation.isAnnouncement,
        isMuted: membership.isMuted,
        myRole: membership.role,
        members: conversation.members.map(m => ({
            userId: m.userId,
            displayName: m.user.displayName,
            avatarUrl: m.user.avatarUrl,
            email: m.user.email,
            role: m.role,
            isMuted: m.isMuted,
        })),
        updatedAt: conversation.updatedAt,
    });
}

// PATCH /api/conversations/:id — Update conversation (title, add/remove members, mute, announcement)
export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const user = await authenticateRequest(req);
    if (!user) return apiUnauthorized();

    const { id } = await params;

    const membership = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId: id, userId: user.userId } },
    });
    if (!membership || membership.leftAt) return apiForbidden('Not a member');

    const conversation = await prisma.conversation.findUnique({ where: { id } });
    if (!conversation) return apiNotFound();

    const body = await req.json();
    const { title, avatarUrl, isAnnouncement, addMemberIds, removeMemberIds, mute } = body;

    // Mute — any member can toggle for themselves
    if (mute !== undefined) {
        await prisma.conversationMember.update({
            where: { id: membership.id },
            data: { isMuted: mute },
        });
    }

    // Only OWNER/ADMIN can change group settings
    const isAdmin = membership.role === 'OWNER' || membership.role === 'ADMIN';

    if (conversation.type === 'GROUP') {
        if ((title !== undefined || avatarUrl !== undefined || isAnnouncement !== undefined) && !isAdmin) {
            return apiForbidden('Only admins can change group settings');
        }

        // Update group info
        if (title !== undefined || avatarUrl !== undefined || isAnnouncement !== undefined) {
            await prisma.conversation.update({
                where: { id },
                data: {
                    ...(title !== undefined ? { title } : {}),
                    ...(avatarUrl !== undefined ? { avatarUrl } : {}),
                    ...(isAnnouncement !== undefined ? { isAnnouncement } : {}),
                },
            });

            if (title !== undefined) {
                await prisma.message.create({
                    data: { conversationId: id, type: 'SYSTEM', content: `Tên nhóm đã đổi thành "${title}"` },
                });
            }
        }

        // Add members
        if (addMemberIds && Array.isArray(addMemberIds) && addMemberIds.length > 0) {
            if (!isAdmin) return apiForbidden('Only admins can add members');

            for (const memberId of addMemberIds) {
                const existing = await prisma.conversationMember.findUnique({
                    where: { conversationId_userId: { conversationId: id, userId: memberId } },
                });
                if (existing && !existing.leftAt) continue; // Already a member

                if (existing) {
                    // Re-join
                    await prisma.conversationMember.update({
                        where: { id: existing.id },
                        data: { leftAt: null, role: 'MEMBER' },
                    });
                } else {
                    await prisma.conversationMember.create({
                        data: { conversationId: id, userId: memberId, role: 'MEMBER' },
                    });
                }

                const addedUser = await prisma.user.findUnique({ where: { id: memberId }, select: { displayName: true } });
                await prisma.message.create({
                    data: { conversationId: id, type: 'SYSTEM', content: `${addedUser?.displayName} đã được thêm vào nhóm` },
                });
            }
        }

        // Remove members
        if (removeMemberIds && Array.isArray(removeMemberIds) && removeMemberIds.length > 0) {
            if (!isAdmin) return apiForbidden('Only admins can remove members');

            for (const memberId of removeMemberIds) {
                if (memberId === user.userId) continue; // Can't remove yourself via this

                await prisma.conversationMember.updateMany({
                    where: { conversationId: id, userId: memberId, leftAt: null },
                    data: { leftAt: new Date() },
                });

                const removedUser = await prisma.user.findUnique({ where: { id: memberId }, select: { displayName: true } });
                await prisma.message.create({
                    data: { conversationId: id, type: 'SYSTEM', content: `${removedUser?.displayName} đã bị xóa khỏi nhóm` },
                });
            }
        }
    }

    await prisma.conversation.update({ where: { id }, data: { updatedAt: new Date() } });

    await logAudit({
        workspaceId: user.workspaceId,
        actorId: user.userId,
        action: 'conversation.update',
        entityType: 'Conversation',
        entityId: id,
        meta: body,
        ipAddress: getClientIp(req),
        userAgent: getUserAgent(req),
    });

    return apiSuccess({ message: 'Conversation updated' });
}
