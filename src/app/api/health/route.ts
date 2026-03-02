import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/health — Health check endpoint
export async function GET() {
    const checks: Record<string, { status: string; latency?: number }> = {};

    // Database check
    try {
        const start = Date.now();
        await prisma.$queryRaw`SELECT 1`;
        checks.database = { status: 'ok', latency: Date.now() - start };
    } catch {
        checks.database = { status: 'error' };
    }

    // Memory
    const mem = process.memoryUsage();
    checks.memory = {
        status: mem.heapUsed / mem.heapTotal < 0.9 ? 'ok' : 'warning',
        latency: Math.round(mem.heapUsed / 1024 / 1024), // MB used
    };

    const allOk = Object.values(checks).every(c => c.status === 'ok');

    return NextResponse.json({
        status: allOk ? 'healthy' : 'degraded',
        version: process.env.npm_package_version || '0.1.0',
        uptime: Math.round(process.uptime()),
        checks,
        timestamp: new Date().toISOString(),
    }, { status: allOk ? 200 : 503 });
}
