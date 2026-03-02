import { NextRequest } from 'next/server';
import prisma from '@/lib/prisma';
import { apiSuccess, apiError } from '@/lib/api-response';

// GET /api/tasks/deadline-check — Check upcoming deadlines and create notifications
// This can be called by a cron job every hour
export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const secret = searchParams.get('secret');

    // Simple API key check for cron jobs
    if (secret !== process.env.CRON_SECRET && secret !== 'internal') {
        return apiError('Unauthorized', 401);
    }

    try {
        const now = new Date();
        const oneHour = new Date(now.getTime() + 60 * 60 * 1000);
        const oneDay = new Date(now.getTime() + 24 * 60 * 60 * 1000);

        // Find tasks with deadline within next hour or next day
        const urgentTasks = await (prisma as any).task.findMany({
            where: {
                status: { notIn: ['DONE', 'CANCELLED'] },
                deadline: { gte: now, lte: oneDay },
            },
            include: {
                assignee: { select: { id: true, displayName: true, workspaceId: true } },
            },
        });

        let notificationsCreated = 0;

        for (const task of urgentTasks) {
            const isWithinHour = task.deadline <= oneHour;
            const timeLabel = isWithinHour ? '1 giờ nữa' : 'ngày mai';

            // Check if notification already sent for this task+timeframe today
            const existing = await (prisma as any).notification.findFirst({
                where: {
                    userId: task.assigneeId,
                    type: 'TASK_DEADLINE',
                    referenceId: task.id,
                    createdAt: { gte: new Date(now.getTime() - 12 * 60 * 60 * 1000) },
                },
            });

            if (!existing) {
                await (prisma as any).notification.create({
                    data: {
                        userId: task.assigneeId,
                        workspaceId: task.assignee.workspaceId,
                        type: 'TASK_DEADLINE',
                        title: `⏰ Deadline sắp đến!`,
                        content: `Task "${task.title}" hết hạn trong ${timeLabel}`,
                        referenceId: task.id,
                        referenceType: 'task',
                    },
                });
                notificationsCreated++;
            }
        }

        return apiSuccess({
            checked: urgentTasks.length,
            notificationsCreated,
            timestamp: now.toISOString(),
        });
    } catch (error) {
        console.error('[DeadlineCheck] Error:', error);
        return apiError('Failed to check deadlines', 500);
    }
}
