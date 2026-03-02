'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

type Task = { id: string; title: string; deadline: string; priority: string; status: string; assignee?: { displayName: string } };

const PRIORITY_DOT: Record<string, string> = { LOW: 'bg-emerald-400', MEDIUM: 'bg-blue-400', HIGH: 'bg-orange-400', URGENT: 'bg-red-500' };
const STATUS_LABELS: Record<string, string> = { TODO: 'Cần làm', IN_PROGRESS: 'Đang làm', REVIEW: 'Chờ duyệt', DONE: 'Hoàn thành', CANCELLED: 'Đã hủy' };
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const MONTHS = ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

export default function CalendarPage() {
    const authFetch = useAuthFetch();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [selectedDate, setSelectedDate] = useState<Date>(new Date());
    const [viewMonth, setViewMonth] = useState(new Date());
    const [loading, setLoading] = useState(true);

    const loadTasks = useCallback(async () => {
        const res = await authFetch('/api/tasks?limit=200');
        if (res.ok) { const d = await res.json(); setTasks(d.data?.tasks || []); }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { loadTasks(); }, [loadTasks]);

    // Calendar data
    const calendarDays = useMemo(() => {
        const year = viewMonth.getFullYear(), month = viewMonth.getMonth();
        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();

        const days: { date: Date; isCurrentMonth: boolean }[] = [];
        for (let i = firstDay - 1; i >= 0; i--) days.push({ date: new Date(year, month - 1, daysInPrevMonth - i), isCurrentMonth: false });
        for (let i = 1; i <= daysInMonth; i++) days.push({ date: new Date(year, month, i), isCurrentMonth: true });
        const remaining = 42 - days.length;
        for (let i = 1; i <= remaining; i++) days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
        return days;
    }, [viewMonth]);

    const isSameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

    const getTasksForDate = (date: Date) => tasks.filter(t => isSameDay(new Date(t.deadline), date));

    const selectedTasks = useMemo(() => getTasksForDate(selectedDate), [selectedDate, tasks]);

    const today = new Date();

    const prevMonth = () => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1));
    const nextMonth = () => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1));
    const goToday = () => { setViewMonth(new Date()); setSelectedDate(new Date()); };

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center"><div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center animate-pulse mx-auto mb-3 shadow-xl"><svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5" /></svg></div><p className="text-sm text-surface-500">Đang tải lịch...</p></div>
        </div>
    );

    return (
        <div className="flex-1 overflow-y-auto scrollbar-thin">
            <div className="p-4 max-w-2xl mx-auto space-y-4">
                {/* Header with month navigation */}
                <div className="glass-card p-4 animate-slide-up">
                    <div className="flex items-center justify-between mb-4">
                        <button onClick={prevMonth} className="w-9 h-9 rounded-xl bg-surface-100 flex items-center justify-center hover:bg-surface-200 transition-all">
                            <svg className="w-4 h-4 text-surface-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                        </button>
                        <div className="text-center">
                            <h2 className="text-base font-bold text-surface-900">{MONTHS[viewMonth.getMonth()]} {viewMonth.getFullYear()}</h2>
                        </div>
                        <button onClick={nextMonth} className="w-9 h-9 rounded-xl bg-surface-100 flex items-center justify-center hover:bg-surface-200 transition-all">
                            <svg className="w-4 h-4 text-surface-600" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                        </button>
                    </div>

                    <button onClick={goToday} className="text-[10px] font-semibold text-brand-500 mb-3 block mx-auto">Hôm nay</button>

                    {/* Weekday headers */}
                    <div className="grid grid-cols-7 gap-0 mb-1">
                        {WEEKDAYS.map(d => <div key={d} className="text-center text-[10px] font-bold text-surface-400 py-1">{d}</div>)}
                    </div>

                    {/* Calendar grid */}
                    <div className="grid grid-cols-7 gap-0">
                        {calendarDays.map((day, i) => {
                            const dayTasks = getTasksForDate(day.date);
                            const isToday = isSameDay(day.date, today);
                            const isSelected = isSameDay(day.date, selectedDate);
                            const hasOverdue = dayTasks.some(t => t.status !== 'DONE' && t.status !== 'CANCELLED' && new Date(t.deadline) < today);

                            return (
                                <button key={i} onClick={() => setSelectedDate(day.date)} className={`relative p-1 aspect-square flex flex-col items-center justify-center rounded-xl transition-all ${!day.isCurrentMonth ? 'opacity-30' : ''} ${isSelected ? 'bg-brand-500 text-white shadow-lg scale-105' : isToday ? 'bg-brand-50 text-brand-600 ring-1 ring-brand-200' : 'hover:bg-surface-50'}`}>
                                    <span className={`text-xs font-semibold ${isSelected ? 'text-white' : ''}`}>{day.date.getDate()}</span>
                                    {dayTasks.length > 0 && (
                                        <div className="flex gap-0.5 mt-0.5">
                                            {dayTasks.slice(0, 3).map((t, j) => (
                                                <div key={j} className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white/70' : hasOverdue ? 'bg-red-500' : 'bg-brand-500'}`} />
                                            ))}
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Selected date tasks */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '50ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">
                        {selectedDate.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })}
                        {selectedTasks.length > 0 && <span className="ml-2 text-[10px] font-bold text-brand-500 bg-brand-50 px-2 py-0.5 rounded-full">{selectedTasks.length} việc</span>}
                    </h3>

                    {selectedTasks.length === 0 ? (
                        <div className="text-center py-6">
                            <p className="text-sm text-surface-500">Không có công việc</p>
                            <p className="text-xs text-surface-400 mt-2">Không có deadline ngày này</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {selectedTasks.map((task, i) => (
                                <div key={task.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-50/80 hover:bg-surface-100 transition-all animate-list-in" style={{ animationDelay: `${i * 40}ms` }}>
                                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${PRIORITY_DOT[task.priority] || 'bg-blue-400'}`} />
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-xs font-semibold text-surface-800 truncate">{task.title}</h4>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded ${task.status === 'DONE' ? 'bg-emerald-100 text-emerald-600' : task.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-600' : 'bg-surface-100 text-surface-500'}`}>
                                                {STATUS_LABELS[task.status] || task.status}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Tasks timeline for current month */}
                <div className="glass-card p-4 animate-slide-up" style={{ animationDelay: '100ms' }}>
                    <h3 className="text-sm font-bold text-surface-800 mb-3">Tổng quan tháng</h3>
                    {(() => {
                        const monthTasks = tasks.filter(t => {
                            const d = new Date(t.deadline);
                            return d.getMonth() === viewMonth.getMonth() && d.getFullYear() === viewMonth.getFullYear();
                        });
                        const doneTasks = monthTasks.filter(t => t.status === 'DONE').length;
                        const total = monthTasks.length;
                        return (
                            <div>
                                <div className="flex items-center justify-between text-xs text-surface-500 mb-2">
                                    <span>{total} công việc</span>
                                    <span className="font-semibold text-emerald-600">{doneTasks}/{total} hoàn thành</span>
                                </div>
                                <div className="w-full h-2 bg-surface-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-gradient-to-r from-brand-500 to-emerald-500 rounded-full transition-all duration-700" style={{ width: `${total > 0 ? (doneTasks / total) * 100 : 0}%` }} />
                                </div>
                            </div>
                        );
                    })()}
                </div>
            </div>
        </div>
    );
}
