'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface DashboardStats {
    totalUsers: number;
    activeUsers: number;
    totalDepartments: number;
    totalConversations: number;
    totalMessages: number;
    recentActivity: { action: string; entityType: string; createdAt: string; user?: { displayName: string } }[];
}

export default function AdminDashboardPage() {
    const authFetch = useAuthFetch();
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);

    const loadStats = useCallback(async () => {
        setLoading(true);
        try {
            const [usersRes, deptsRes, auditRes] = await Promise.all([
                authFetch('/api/admin/users'),
                authFetch('/api/admin/departments'),
                authFetch('/api/admin/audit?limit=5'),
            ]);

            const users = usersRes.ok ? (await usersRes.json()).data || [] : [];
            const depts = deptsRes.ok ? (await deptsRes.json()).data || [] : [];
            const audit = auditRes.ok ? (await auditRes.json()).data?.items || [] : [];

            setStats({
                totalUsers: Array.isArray(users) ? users.length : 0,
                activeUsers: Array.isArray(users) ? users.filter((u: any) => u.status === 'ACTIVE').length : 0,
                totalDepartments: Array.isArray(depts) ? depts.length : 0,
                totalConversations: 0,
                totalMessages: 0,
                recentActivity: Array.isArray(audit) ? audit : [],
            });
        } catch (err) { console.error(err); }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { loadStats(); }, [loadStats]);

    const cards = [
        { label: 'Nhân viên', value: stats?.totalUsers || 0, sub: `${stats?.activeUsers || 0} đang hoạt động`, icon: 'NV', color: 'from-blue-500 to-indigo-600', href: '/admin/users' },
        { label: 'Phòng ban', value: stats?.totalDepartments || 0, sub: 'Bộ phận', icon: 'PB', color: 'from-emerald-500 to-teal-600', href: '/admin/departments' },
        { label: 'Nhật ký', value: stats?.recentActivity?.length || 0, sub: 'Hoạt động gần đây', icon: 'NK', color: 'from-amber-500 to-orange-600', href: '/admin/audit' },
        { label: 'Kho tài liệu', value: '—', sub: 'Tệp đã tải lên', icon: 'TL', color: 'from-purple-500 to-pink-600', href: '/admin/kb' },
    ];

    const actionLabels: Record<string, string> = {
        CREATE: 'Tạo mới', UPDATE: 'Cập nhật', DELETE: 'Xóa',
        LOGIN: 'Đăng nhập', LOGOUT: 'Đăng xuất',
        APPROVE: 'Phê duyệt', REJECT: 'Từ chối',
        ISSUE: 'Ban hành', SIGN: 'Ký',
    };

    return (
        <div className="p-4 sm:p-6 page-enter">
            <div className="mb-6">
                <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Bảng điều khiển</h2>
                <p className="text-sm text-surface-500 mt-1">Tổng quan hệ thống eChat</p>
            </div>

            {/* Stats cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
                {cards.map((card, i) => (
                    <a key={i} href={card.href} className="glass-card hover-lift p-4 sm:p-5 animate-list-in" style={{ animationDelay: `${i * 60}ms` }}>
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${card.color} flex items-center justify-center text-lg mb-3 shadow-lg`}>
                            {card.icon}
                        </div>
                        <p className="text-2xl sm:text-3xl font-bold text-surface-900">{loading ? '—' : card.value}</p>
                        <p className="text-sm font-medium text-surface-700 mt-0.5">{card.label}</p>
                        <p className="text-xs text-surface-400">{card.sub}</p>
                    </a>
                ))}
            </div>

            {/* Quick actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="glass-card p-5 glass-shine">
                    <h3 className="font-semibold text-surface-900 mb-3 flex items-center gap-2">
                        Thao tác nhanh
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                        <a href="/admin/users" className="btn-secondary text-xs !py-2.5 press-effect">Thêm nhân viên</a>
                        <a href="/admin/departments" className="btn-secondary text-xs !py-2.5 press-effect">Thêm phòng ban</a>
                        <a href="/admin/legal/templates" className="btn-secondary text-xs !py-2.5 press-effect">Mẫu văn bản</a>
                        <a href="/admin/ai" className="btn-secondary text-xs !py-2.5 press-effect">Cấu hình AI</a>
                        <a href="/admin/kb" className="btn-secondary text-xs !py-2.5 press-effect">Kho tài liệu</a>
                        <a href="/admin/settings" className="btn-secondary text-xs !py-2.5 press-effect">Cài đặt HT</a>
                    </div>
                </div>

                {/* Recent activity */}
                <div className="glass-card p-5 glass-shine">
                    <h3 className="font-semibold text-surface-900 mb-3 flex items-center gap-2">
                        Hoạt động gần đây
                    </h3>
                    {loading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map(i => <div key={i} className="skeleton h-10 w-full" />)}
                        </div>
                    ) : stats?.recentActivity?.length ? (
                        <div className="space-y-2">
                            {stats.recentActivity.slice(0, 5).map((a, i) => (
                                <div key={i} className="flex items-center gap-3 py-1.5 animate-list-in" style={{ animationDelay: `${i * 40}ms` }}>
                                    <span className="text-xs">{actionLabels[a.action] || a.action}</span>
                                    <span className="text-xs text-surface-500 truncate flex-1">{a.entityType}</span>
                                    <span className="text-[10px] text-surface-400">{new Date(a.createdAt).toLocaleTimeString('vi')}</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-surface-500">Chưa có hoạt động nào</p>
                    )}
                </div>
            </div>

            {/* System info */}
            <div className="glass-card p-5 glass-shine">
                <h3 className="font-semibold text-surface-900 mb-3 flex items-center gap-2">
                    <span className="text-lg">ℹ️</span> Thông tin hệ thống
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                    <div>
                        <p className="text-surface-400 text-xs">Phiên bản</p>
                        <p className="font-medium text-surface-800">v0.1.0</p>
                    </div>
                    <div>
                        <p className="text-surface-400 text-xs">Framework</p>
                        <p className="font-medium text-surface-800">Next.js 15</p>
                    </div>
                    <div>
                        <p className="text-surface-400 text-xs">Database</p>
                        <p className="font-medium text-surface-800">PostgreSQL</p>
                    </div>
                    <div>
                        <p className="text-surface-400 text-xs">ORM</p>
                        <p className="font-medium text-surface-800">Prisma</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
