'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

type ReportData = {
    range: string;
    tasks: { total: number; done: number; overdue: number; inProgress: number };
    support: { total: number; resolved: number };
    dailyStats: { date: string; done: number; created: number }[];
    topPerformers: { name: string; count: number }[];
    completionRate: number;
};

export default function ReportsPage() {
    const authFetch = useAuthFetch();
    const [data, setData] = useState<ReportData | null>(null);
    const [range, setRange] = useState<'week' | 'month'>('week');
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await authFetch(`/api/reports?range=${range}`);
            if (res.ok) setData(await res.json());
        } catch (e) { /* ignore */ }
        setLoading(false);
    }, [range, authFetch]);

    useEffect(() => { load(); }, [load]);

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center animate-pulse mx-auto mb-3 shadow-xl">
                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z" /></svg>
                </div>
                <p className="text-sm text-surface-500">Đang tải báo cáo...</p>
            </div>
        </div>
    );

    if (!data) return <div className="flex-1 flex items-center justify-center text-sm text-surface-500">Không thể tải báo cáo</div>;

    const maxDaily = Math.max(...data.dailyStats.map(d => Math.max(d.done, d.created)), 1);

    return (
        <div className="flex-1 overflow-y-auto scrollbar-thin">
            <div className="p-4 max-w-2xl mx-auto space-y-4">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-lg font-bold text-surface-900">Báo cáo</h1>
                        <p className="text-xs text-surface-500 mt-0.5">Tổng hợp hiệu suất công việc</p>
                    </div>
                    <div className="flex bg-surface-100 rounded-xl p-0.5">
                        <button onClick={() => setRange('week')} className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-all ${range === 'week' ? 'bg-white shadow-sm text-surface-900' : 'text-surface-500'}`}>7 ngày</button>
                        <button onClick={() => setRange('month')} className={`px-3 py-1.5 text-xs rounded-lg font-medium transition-all ${range === 'month' ? 'bg-white shadow-sm text-surface-900' : 'text-surface-500'}`}>30 ngày</button>
                    </div>
                </div>

                {/* Completion Ring */}
                <div className="glass-card p-4 sm:p-5 bg-gradient-to-br from-brand-500/10 to-purple-500/10 animate-slide-up">
                    <div className="flex items-center gap-3 sm:gap-6">
                        <div className="relative w-20 h-20 flex-shrink-0">
                            <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" className="text-surface-200" strokeWidth="3" />
                                <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" className="text-brand-500" strokeWidth="3" strokeDasharray={`${data.completionRate}, 100`} strokeLinecap="round" />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                                <span className="text-lg font-bold text-brand-600">{data.completionRate}%</span>
                            </div>
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-surface-900">Tỷ lệ hoàn thành</h3>
                            <p className="text-xs text-surface-500 mt-1">{data.tasks.done}/{data.tasks.total} công việc đã hoàn thành</p>
                        </div>
                    </div>
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-2 gap-3 animate-slide-up" style={{ animationDelay: '50ms' }}>
                    <div className="glass-card p-4">
                        <div className="text-2xl font-bold text-surface-900">{data.tasks.total}</div>
                        <div className="text-xs text-surface-500">Tổng công việc</div>
                    </div>
                    <div className="glass-card p-4">
                        <div className="text-2xl font-bold text-emerald-600">{data.tasks.done}</div>
                        <div className="text-xs text-surface-500">Hoàn thành</div>
                    </div>
                    <div className="glass-card p-4">
                        <div className="text-2xl font-bold text-amber-600">{data.tasks.inProgress}</div>
                        <div className="text-xs text-surface-500">Đang thực hiện</div>
                    </div>
                    <div className="glass-card p-4">
                        <div className="text-2xl font-bold text-red-600">{data.tasks.overdue}</div>
                        <div className="text-xs text-surface-500">Quá hạn</div>
                    </div>
                </div>

                {/* Daily Chart */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '100ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">Biểu đồ hàng ngày</h3>
                    <div className="flex items-end gap-1 h-32">
                        {data.dailyStats.map((day, i) => (
                            <div key={day.date} className="flex-1 flex flex-col items-center gap-0.5">
                                <div className="w-full flex flex-col gap-0.5">
                                    <div className="w-full bg-brand-400 rounded-t-sm transition-all" style={{ height: `${(day.done / maxDaily) * 80}px`, animationDelay: `${i * 30}ms` }} title={`${day.done} hoàn thành`} />
                                    <div className="w-full bg-surface-300 rounded-b-sm transition-all" style={{ height: `${(day.created / maxDaily) * 80}px` }} title={`${day.created} tạo mới`} />
                                </div>
                                <span className="text-[8px] text-surface-400 leading-none">{new Date(day.date).getDate()}</span>
                            </div>
                        ))}
                    </div>
                    <div className="flex items-center gap-4 mt-3">
                        <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-brand-400" /><span className="text-[10px] text-surface-500">Hoàn thành</span></div>
                        <div className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-surface-300" /><span className="text-[10px] text-surface-500">Tạo mới</span></div>
                    </div>
                </div>

                {/* Support Stats */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '150ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">Yêu cầu hỗ trợ</h3>
                    <div className="flex items-center gap-3 sm:gap-6">
                        <div>
                            <div className="text-2xl font-bold text-surface-900">{data.support.total}</div>
                            <div className="text-xs text-surface-500">Tổng yêu cầu</div>
                        </div>
                        <div>
                            <div className="text-2xl font-bold text-emerald-600">{data.support.resolved}</div>
                            <div className="text-xs text-surface-500">Đã giải quyết</div>
                        </div>
                        <div>
                            <div className="text-2xl font-bold text-amber-600">{data.support.total - data.support.resolved}</div>
                            <div className="text-xs text-surface-500">Đang chờ</div>
                        </div>
                    </div>
                </div>

                {/* Top Performers */}
                {data.topPerformers.length > 0 && (
                    <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '200ms' }}>
                        <h3 className="text-sm font-bold text-surface-800 mb-3">Nhân viên xuất sắc</h3>
                        <div className="space-y-2">
                            {data.topPerformers.map((p, i) => (
                                <div key={i} className="flex items-center gap-3">
                                    <span className="w-6 h-6 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-[10px] font-bold">{i + 1}</span>
                                    <span className="flex-1 text-sm text-surface-800">{p.name}</span>
                                    <span className="text-xs font-semibold text-brand-600">{p.count} việc</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
