'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

type AnalyticsData = {
    users: { total: number; active7d: number };
    tasks: { total: number; todo: number; inProgress: number; review: number; done: number; cancelled: number };
    messages: { total30d: number; perDay: { date: string; count: number }[] };
    conversations: number;
    support: { total: number; open: number; inProgress: number; resolved: number };
    recentTasks: { id: string; title: string; status: string; createdAt: string }[];
    departments: { name: string; memberCount: number }[];
};

const STATUS_LABELS: Record<string, string> = { TODO: 'Cần làm', IN_PROGRESS: 'Đang làm', REVIEW: 'Chờ duyệt', DONE: 'Hoàn thành', CANCELLED: 'Hủy' };
const STATUS_COLORS: Record<string, string> = { TODO: 'bg-surface-200', IN_PROGRESS: 'bg-blue-500', REVIEW: 'bg-amber-500', DONE: 'bg-emerald-500', CANCELLED: 'bg-red-400' };

export default function AdminAnalyticsPage() {
    const authFetch = useAuthFetch();
    const [data, setData] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        const res = await authFetch('/api/admin/analytics');
        if (res.ok) {
            const d = await res.json();
            setData(d.data);
        }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center animate-pulse mx-auto mb-3 shadow-xl">
                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75Z" />
                    </svg>
                </div>
                <p className="text-sm text-surface-500">Đang tải phân tích...</p>
            </div>
        </div>
    );

    if (!data) return null;

    const maxMsg = Math.max(...data.messages.perDay.map(d => d.count), 1);
    const taskCompletionRate = data.tasks.total > 0 ? Math.round((data.tasks.done / data.tasks.total) * 100) : 0;

    return (
        <div className="flex-1 overflow-y-auto scrollbar-thin">
            <div className="p-3 sm:p-4 max-w-2xl mx-auto space-y-3 sm:space-y-4">
                {/* Header */}
                <div className="flex items-center justify-between mb-2">
                    <div>
                        <h1 className="text-lg font-bold text-surface-900">Phân tích hệ thống</h1>
                        <p className="text-xs text-surface-500">Thống kê tổng quan hoạt động</p>
                    </div>
                    <div className="flex gap-1.5">
                        {[{ type: 'tasks', label: 'Tasks' }, { type: 'support', label: 'Support' }, { type: 'users', label: 'Users' }].map(exp => (
                            <button
                                key={exp.type}
                                onClick={async () => {
                                    const res = await authFetch(`/api/export?type=${exp.type}`);
                                    if (res.ok) {
                                        const blob = await res.blob();
                                        const url = URL.createObjectURL(blob);
                                        const a = document.createElement('a');
                                        a.href = url; a.download = `${exp.type}.csv`; a.click();
                                        URL.revokeObjectURL(url);
                                    }
                                }}
                                className="text-[10px] px-2 py-1 rounded-lg bg-surface-100 dark:bg-slate-800 text-surface-600 hover:bg-brand-50 hover:text-brand-600 transition-all font-medium"
                            >
                                {exp.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-slide-up">
                    <div className="glass-card p-4">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center mb-2">
                            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" /></svg>
                        </div>
                        <div className="text-2xl font-bold text-surface-900">{data.users.total}</div>
                        <div className="text-[10px] text-surface-500">Nhân viên</div>
                        <div className="text-[10px] text-emerald-500 font-medium mt-1">{data.users.active7d} hoạt động 7 ngày</div>
                    </div>
                    <div className="glass-card p-4">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center mb-2">
                            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586" /></svg>
                        </div>
                        <div className="text-2xl font-bold text-surface-900">{data.tasks.total}</div>
                        <div className="text-[10px] text-surface-500">Công việc</div>
                        <div className="text-[10px] text-blue-500 font-medium mt-1">{taskCompletionRate}% hoàn thành</div>
                    </div>
                    <div className="glass-card p-4">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-emerald-600 flex items-center justify-center mb-2">
                            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97" /></svg>
                        </div>
                        <div className="text-2xl font-bold text-surface-900">{data.messages.total30d}</div>
                        <div className="text-[10px] text-surface-500">Tin nhắn (30 ngày)</div>
                        <div className="text-[10px] text-emerald-500 font-medium mt-1">{data.conversations} cuộc trò chuyện</div>
                    </div>
                    <div className="glass-card p-4">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center mb-2">
                            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z" /></svg>
                        </div>
                        <div className="text-2xl font-bold text-surface-900">{data.support.total}</div>
                        <div className="text-[10px] text-surface-500">Yêu cầu hỗ trợ</div>
                        <div className="text-[10px] text-amber-500 font-medium mt-1">{data.support.open} đang chờ</div>
                    </div>
                </div>

                {/* Messages Chart */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '50ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-4">Tin nhắn theo ngày</h3>
                    <div className="flex items-end gap-1.5 h-32">
                        {data.messages.perDay.map((day, i) => (
                            <div key={i} className="flex-1 flex flex-col items-center gap-1">
                                <span className="text-[8px] text-surface-400 font-medium">{day.count}</span>
                                <div
                                    className="w-full rounded-t-md bg-gradient-to-t from-brand-500 to-brand-400 transition-all duration-500 min-h-[4px]"
                                    style={{ height: `${(day.count / maxMsg) * 100}%`, animationDelay: `${i * 80}ms` }}
                                />
                                <span className="text-[8px] text-surface-400 truncate w-full text-center">{day.date.split(', ')[0]}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Task Distribution */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '100ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">Phân bố công việc</h3>
                    <div className="flex h-3 rounded-full overflow-hidden bg-surface-100 mb-3">
                        {['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE', 'CANCELLED'].map(status => {
                            const count = data.tasks[status.toLowerCase().replace('_p', 'P').replace('_', '') as keyof typeof data.tasks] as number || 0;
                            const pct = data.tasks.total > 0 ? (count / data.tasks.total) * 100 : 0;
                            return pct > 0 ? (
                                <div key={status} className={`${STATUS_COLORS[status]} transition-all duration-500`} style={{ width: `${pct}%` }} title={`${STATUS_LABELS[status]}: ${count}`} />
                            ) : null;
                        })}
                    </div>
                    <div className="flex flex-wrap gap-3">
                        {Object.entries(STATUS_LABELS).map(([key, label]) => (
                            <div key={key} className="flex items-center gap-1.5">
                                <div className={`w-2.5 h-2.5 rounded-full ${STATUS_COLORS[key]}`} />
                                <span className="text-[10px] text-surface-500">{label}</span>
                                <span className="text-[10px] font-bold text-surface-700">{data.tasks[key.toLowerCase().replace('_p', 'P').replace('_', '') as keyof typeof data.tasks] as number || 0}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Department Members */}
                {data.departments.length > 0 && (
                    <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '150ms' }}>
                        <h3 className="text-sm font-bold text-surface-800 mb-3">Phòng ban</h3>
                        <div className="space-y-2">
                            {data.departments.map((dept, i) => {
                                const maxDept = Math.max(...data.departments.map(d => d.memberCount), 1);
                                return (
                                    <div key={i} className="flex items-center gap-3">
                                        <span className="text-xs text-surface-600 w-24 truncate">{dept.name}</span>
                                        <div className="flex-1 h-2 rounded-full bg-surface-100 overflow-hidden">
                                            <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all duration-500" style={{ width: `${(dept.memberCount / maxDept) * 100}%` }} />
                                        </div>
                                        <span className="text-xs font-bold text-surface-700 w-8 text-right">{dept.memberCount}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Support Stats */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '200ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">Yêu cầu hỗ trợ</h3>
                    <div className="grid grid-cols-3 gap-3">
                        <div className="text-center p-3 rounded-xl bg-amber-50 dark:bg-amber-900/10">
                            <div className="text-xl font-bold text-amber-600">{data.support.open}</div>
                            <div className="text-[10px] text-amber-500">Đang chờ</div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-blue-50 dark:bg-blue-900/10">
                            <div className="text-xl font-bold text-blue-600">{data.support.inProgress}</div>
                            <div className="text-[10px] text-blue-500">Đang xử lý</div>
                        </div>
                        <div className="text-center p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/10">
                            <div className="text-xl font-bold text-emerald-600">{data.support.resolved}</div>
                            <div className="text-[10px] text-emerald-500">Đã giải quyết</div>
                        </div>
                    </div>
                </div>

                {/* Recent Tasks */}
                {data.recentTasks.length > 0 && (
                    <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '250ms' }}>
                        <h3 className="text-sm font-bold text-surface-800 mb-3">Công việc gần đây</h3>
                        <div className="space-y-1.5">
                            {data.recentTasks.map((task, i) => (
                                <div key={task.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-surface-50 dark:hover:bg-slate-800/50 transition-all animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                                    <div className={`w-2 h-2 rounded-full ${STATUS_COLORS[task.status] || 'bg-surface-300'}`} />
                                    <span className="text-xs text-surface-700 flex-1 truncate">{task.title}</span>
                                    <span className="text-[9px] text-surface-400">{new Date(task.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
