import prisma from '@/lib/prisma';

type CreateNotificationParams = {
    workspaceId: string;
    userId: string;
    type: string;
    title: string;
    body?: string;
    link?: string;
    actorId?: string;
    entityId?: string;
};

export async function createNotification(params: CreateNotificationParams) {
    try {
        return await prisma.notification.create({
            data: {
                workspaceId: params.workspaceId,
                userId: params.userId,
                type: params.type as any,
                title: params.title,
                body: params.body || null,
                link: params.link || null,
                actorId: params.actorId || null,
                entityId: params.entityId || null,
            },
        });
    } catch (e) {
        console.error('[Notification] Create error:', e);
        return null;
    }
}

export async function createNotificationsForMany(userIds: string[], params: Omit<CreateNotificationParams, 'userId'>) {
    try {
        return await prisma.notification.createMany({
            data: userIds.map(userId => ({
                workspaceId: params.workspaceId,
                userId,
                type: params.type as any,
                title: params.title,
                body: params.body || null,
                link: params.link || null,
                actorId: params.actorId || null,
                entityId: params.entityId || null,
            })),
        });
    } catch (e) {
        console.error('[Notification] CreateMany error:', e);
        return null;
    }
}
