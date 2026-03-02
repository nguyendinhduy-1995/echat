'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth, useAuthFetch } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';

type DashboardData = {
    taskStats: { todo: number; inProgress: number; review: number; done: number; overdue: number; total: number };
    upcomingTasks: { id: string; title: string; deadline: string; priority: string; status: string }[];
    supportStats: { open: number; inProgress: number; resolved: number };
    unreadNotifications: number;
    recentAnnouncements: { id: string; title: string; priority: string; isPinned: boolean; publishedAt: string }[];
    totalConversations: number;
    greeting: string;
};

const PRIORITY_COLORS: Record<string, string> = { LOW: 'text-surface-500', MEDIUM: 'text-blue-500', HIGH: 'text-orange-500', URGENT: 'text-red-500' };

export default function DashboardPage() {
    const { user } = useAuth();
    const authFetch = useAuthFetch();
    const router = useRouter();
    const [data, setData] = useState<DashboardData | null>(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        const res = await authFetch('/api/dashboard');
        if (res.ok) { const d = await res.json(); setData(d.data); }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    const formatDate = (d: string) => new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    const daysLeft = (d: string) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center"><div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center animate-pulse mx-auto mb-3 shadow-xl"><svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25a2.25 2.25 0 0 1-2.25-2.25v-2.25Z" /></svg></div><p className="text-sm text-surface-500">Đang tải dashboard...</p></div>
        </div>
    );

    if (!data) return null;

    return (
        <div className="flex-1 overflow-y-auto scrollbar-thin">
            <div className="p-4 max-w-2xl mx-auto space-y-4">
                {/* Greeting */}
                <div className="glass-card p-5 bg-gradient-to-br from-brand-500/10 to-purple-500/10 animate-slide-up">
                    <h1 className="text-xl font-bold text-surface-900">{data.greeting}, {user?.displayName?.split(' ').pop()}</h1>
                    <p className="text-sm text-surface-500 mt-1">Đây là tổng quan ngày hôm nay</p>
                </div>

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-2 gap-3 animate-slide-up" style={{ animationDelay: '50ms' }}>
                    <button onClick={() => router.push('/tasks')} className="glass-card p-4 text-left hover:shadow-lg transition-all">
                        <div className="flex items-center justify-between mb-2">
                            <span className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center"><svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z" /></svg></span>
                            {data.taskStats.overdue > 0 && <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full animate-pulse">{data.taskStats.overdue} quá hạn</span>}
                        </div>
                        <div className="text-2xl font-bold text-surface-900">{data.taskStats.todo + data.taskStats.inProgress}</div>
                        <div className="text-xs text-surface-500">Công việc cần làm</div>
                        <div className="flex gap-2 mt-2">
                            <span className="text-[10px] bg-surface-100 text-surface-600 px-1.5 py-0.5 rounded">{data.taskStats.todo} chờ</span>
                            <span className="text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded">{data.taskStats.inProgress} đang làm</span>
                        </div>
                    </button>

                    <button onClick={() => router.push('/support')} className="glass-card p-4 text-left hover:shadow-lg transition-all">
                        <div className="flex items-center justify-between mb-2">
                            <span className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center"><svg className="w-4 h-4 text-amber-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z" /></svg></span>
                            {data.supportStats.open > 0 && <span className="bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{data.supportStats.open} chờ</span>}
                        </div>
                        <div className="text-2xl font-bold text-surface-900">{data.supportStats.open + data.supportStats.inProgress}</div>
                        <div className="text-xs text-surface-500">Yêu cầu hỗ trợ</div>
                        <div className="flex gap-2 mt-2">
                            <span className="text-[10px] bg-amber-100 text-amber-600 px-1.5 py-0.5 rounded">{data.supportStats.open} mở</span>
                            <span className="text-[10px] bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded">{data.supportStats.resolved} xong</span>
                        </div>
                    </button>

                    <button onClick={() => router.push('/inbox')} className="glass-card p-4 text-left hover:shadow-lg transition-all">
                        <span className="w-8 h-8 rounded-lg bg-brand-100 flex items-center justify-center"><svg className="w-4 h-4 text-brand-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" /></svg></span>
                        <div className="text-2xl font-bold text-surface-900 mt-2">{data.totalConversations}</div>
                        <div className="text-xs text-surface-500">Cuộc trò chuyện</div>
                    </button>

                    <button onClick={() => router.push('/announcements')} className="glass-card p-4 text-left hover:shadow-lg transition-all">
                        <div className="flex items-center justify-between">
                            <span className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center"><svg className="w-4 h-4 text-purple-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 1 1 0-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 0 1-1.44-4.282m3.102.069a18.03 18.03 0 0 1-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 0 1 8.835 2.535M10.34 6.66a23.847 23.847 0 0 0 8.835-2.535m0 0A23.74 23.74 0 0 0 18.795 3m.38 1.125a23.91 23.91 0 0 1 1.014 5.395m-1.014 8.855c-.118.38-.245.754-.38 1.125m.38-1.125a23.91 23.91 0 0 0 1.014-5.395m0-3.46c.495.413.811 1.035.811 1.73 0 .695-.316 1.317-.811 1.73m0-3.46a24.347 24.347 0 0 1 0 3.46" /></svg></span>
                            {data.recentAnnouncements.length > 0 && <span className="bg-brand-100 text-brand-700 text-[10px] font-bold px-2 py-0.5 rounded-full">{data.recentAnnouncements.length} mới</span>}
                        </div>
                        <div className="text-2xl font-bold text-surface-900 mt-2">{data.recentAnnouncements.length}</div>
                        <div className="text-xs text-surface-500">Thông báo mới (7 ngày)</div>
                    </button>
                </div>

                {/* Today's Tasks — Urgent */}
                {data.upcomingTasks.filter(t => daysLeft(t.deadline) <= 0 && t.status !== 'DONE').length > 0 && (
                    <div className="glass-card p-4 animate-slide-up border-l-4 border-red-500" style={{ animationDelay: '80ms' }}>
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-red-600">Cần hoàn thành hôm nay</h3>
                            <span className="text-[10px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-bold">
                                {data.upcomingTasks.filter(t => daysLeft(t.deadline) <= 0 && t.status !== 'DONE').length} việc
                            </span>
                        </div>
                        <div className="space-y-2">
                            {data.upcomingTasks.filter(t => daysLeft(t.deadline) <= 0 && t.status !== 'DONE').slice(0, 5).map((task, i) => (
                                <div key={task.id} className="flex items-center gap-3 p-2 rounded-xl bg-red-50/50 dark:bg-red-900/10 animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                                    <div className={`w-1 h-8 rounded-full ${task.priority === 'URGENT' ? 'bg-red-500' : task.priority === 'HIGH' ? 'bg-orange-500' : 'bg-blue-500'}`} />
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-xs font-semibold text-surface-800 truncate">{task.title}</h4>
                                        <span className={`text-[10px] ${task.status === 'TODO' ? 'text-surface-400' : 'text-blue-500'}`}>
                                            {task.status === 'TODO' ? 'Chưa bắt đầu' : 'Đang làm'}
                                        </span>
                                    </div>
                                    <button onClick={() => router.push('/tasks')} className="btn-primary !py-1 !px-2 text-[10px]">Mở</button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Upcoming Deadlines */}
                {data.upcomingTasks.length > 0 && (
                    <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '100ms' }}>
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-surface-800">Deadline sắp đến</h3>
                            <button onClick={() => router.push('/tasks')} className="text-[11px] text-brand-500 font-semibold">Xem tất cả</button>
                        </div>
                        <div className="space-y-2">
                            {data.upcomingTasks.map((task, i) => {
                                const days = daysLeft(task.deadline);
                                return (
                                    <button key={task.id} onClick={() => router.push('/tasks')} className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-surface-50/80 hover:bg-surface-100 transition-all text-left animate-list-in" style={{ animationDelay: `${i * 40}ms` }}>
                                        <div className={`w-1 h-8 rounded-full ${days <= 1 ? 'bg-red-500' : days <= 3 ? 'bg-orange-500' : 'bg-blue-500'}`} />
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-xs font-semibold text-surface-800 truncate">{task.title}</h4>
                                            <span className="text-[10px] text-surface-400">{formatDate(task.deadline)}</span>
                                        </div>
                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${days <= 1 ? 'bg-red-100 text-red-600' : days <= 3 ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'}`}>
                                            {days === 0 ? 'Hôm nay' : days === 1 ? 'Ngày mai' : `${days} ngày`}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Recent Announcements */}
                {data.recentAnnouncements.length > 0 && (
                    <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '150ms' }}>
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-bold text-surface-800">Thông báo gần đây</h3>
                            <button onClick={() => router.push('/announcements')} className="text-[11px] text-brand-500 font-semibold">Xem tất cả →</button>
                        </div>
                        <div className="space-y-2">
                            {data.recentAnnouncements.map((ann, i) => (
                                <button key={ann.id} onClick={() => router.push('/announcements')} className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-surface-50/80 hover:bg-surface-100 transition-all text-left animate-list-in" style={{ animationDelay: `${i * 40}ms` }}>
                                    <div className={`w-1 h-8 rounded-full ${ann.priority === 'URGENT' ? 'bg-red-500' : ann.priority === 'HIGH' ? 'bg-orange-500' : 'bg-brand-500'}`} />
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-xs font-semibold text-surface-800 truncate">{ann.isPinned ? '' : ''}{ann.title}</h4>
                                        <span className="text-[10px] text-surface-400">{formatDate(ann.publishedAt)}</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Task Progress Ring */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '200ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">Tiến độ công việc</h3>
                    <div className="flex items-center gap-6">
                        <div className="relative w-20 h-20 flex-shrink-0">
                            <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                                <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(99,102,241,0.1)" strokeWidth="3" />
                                <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgb(99,102,241)" strokeWidth="3"
                                    strokeDasharray={`${data.taskStats.total > 0 ? (data.taskStats.done / data.taskStats.total) * 100 : 0} 100`}
                                    strokeLinecap="round" className="transition-all duration-1000" />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                                <span className="text-lg font-bold text-brand-600">{data.taskStats.total > 0 ? Math.round((data.taskStats.done / data.taskStats.total) * 100) : 0}%</span>
                            </div>
                        </div>
                        <div className="flex-1 space-y-1.5">
                            <div className="flex items-center justify-between"><span className="text-[11px] text-surface-500">Hoàn thành</span><span className="text-xs font-bold text-emerald-600">{data.taskStats.done}</span></div>
                            <div className="flex items-center justify-between"><span className="text-[11px] text-surface-500">Đang làm</span><span className="text-xs font-bold text-blue-600">{data.taskStats.inProgress}</span></div>
                            <div className="flex items-center justify-between"><span className="text-[11px] text-surface-500">Chờ duyệt</span><span className="text-xs font-bold text-amber-600">{data.taskStats.review}</span></div>
                            <div className="flex items-center justify-between"><span className="text-[11px] text-surface-500">Cần làm</span><span className="text-xs font-bold text-surface-600">{data.taskStats.todo}</span></div>
                        </div>
                    </div>
                </div>

                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '250ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">Truy cập nhanh</h3>
                    <div className="grid grid-cols-4 gap-3">
                        {[
                            { label: 'Tin nhắn', href: '/inbox', color: 'from-brand-400 to-brand-600', icon: 'M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z' },
                            { label: 'Công việc', href: '/tasks', color: 'from-blue-400 to-blue-600', icon: 'M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z' },
                            { label: 'Trợ lý AI', href: '/assistant', color: 'from-purple-400 to-purple-600', icon: 'M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z' },
                            { label: 'Báo cáo', href: '/reports', color: 'from-emerald-400 to-emerald-600', icon: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z' },
                            { label: 'Hỗ trợ', href: '/support', color: 'from-amber-400 to-amber-600', icon: 'M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z' },
                            { label: 'Lịch', href: '/calendar', color: 'from-pink-400 to-pink-600', icon: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5' },
                            { label: 'Văn bản', href: '/docs', color: 'from-teal-400 to-teal-600', icon: 'M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z' },
                            { label: 'Cài đặt', href: '/settings', color: 'from-slate-400 to-slate-600', icon: 'M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.431.992a7.723 7.723 0 0 1 0 .255c-.007.378.138.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z' },
                        ].map((item) => (
                            <button key={item.href} onClick={() => router.push(item.href)} className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl hover:bg-surface-50 dark:hover:bg-slate-800/50 transition-all group">
                                <span className={`w-9 h-9 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center shadow-sm group-hover:shadow-md group-hover:scale-105 transition-all`}>
                                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d={item.icon} /></svg>
                                </span>
                                <span className="text-[10px] text-surface-600 font-medium">{item.label}</span>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
