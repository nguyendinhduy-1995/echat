'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth, useAuthFetch } from '@/contexts/AuthContext';

type Task = {
    id: string; title: string; description: string | null; period: string; priority: string;
    status: string; assigneeId: string; assignerId: string; deadline: string;
    completedAt: string | null; reportContent: string | null; reportRating: number | null;
    reportFeedback: string | null; startDate: string; createdAt: string;
    assignee?: { id: string; displayName: string; email: string };
    assigner?: { id: string; displayName: string; email: string };
};

type Stats = { total: number; todo: number; inProgress: number; review: number; done: number; overdue: number };

const PERIOD_LABELS: Record<string, string> = { DAILY: 'Hàng ngày', WEEKLY: 'Hàng tuần', MONTHLY: 'Hàng tháng' };
const STATUS_LABELS: Record<string, string> = { TODO: 'Cần làm', IN_PROGRESS: 'Đang làm', REVIEW: 'Chờ duyệt', DONE: 'Hoàn thành', CANCELLED: 'Đã hủy' };
const PRIORITY_LABELS: Record<string, string> = { LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp' };
const PRIORITY_COLORS: Record<string, string> = { LOW: 'bg-surface-200 text-surface-600', MEDIUM: 'bg-blue-100 text-blue-700', HIGH: 'bg-orange-100 text-orange-700', URGENT: 'bg-red-100 text-red-700' };
const STATUS_COLORS: Record<string, string> = { TODO: 'bg-surface-100 text-surface-600', IN_PROGRESS: 'bg-blue-100 text-blue-700', REVIEW: 'bg-amber-100 text-amber-700', DONE: 'bg-emerald-100 text-emerald-700', CANCELLED: 'bg-red-100 text-red-600' };

export default function TasksPage() {
    const { user } = useAuth();
    const authFetch = useAuthFetch();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [stats, setStats] = useState<Stats>({ total: 0, todo: 0, inProgress: 0, review: 0, done: 0, overdue: 0 });
    const [loading, setLoading] = useState(true);
    const [filterPeriod, setFilterPeriod] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
    const [selected, setSelected] = useState<Task | null>(null);
    const [reportContent, setReportContent] = useState('');
    const [comment, setComment] = useState('');
    const [comments, setComments] = useState<any[]>([]);
    const [toast, setToast] = useState('');

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

    const loadTasks = useCallback(async () => {
        const params = new URLSearchParams();
        if (filterPeriod) params.set('period', filterPeriod);
        if (filterStatus) params.set('status', filterStatus);
        params.set('role', 'assignee');
        const res = await authFetch(`/api/tasks?${params}`);
        if (res.ok) {
            const data = await res.json();
            setTasks(data.data?.tasks || []);
            setStats(data.data?.stats || { total: 0, todo: 0, inProgress: 0, review: 0, done: 0, overdue: 0 });
        }
        setLoading(false);
    }, [authFetch, filterPeriod, filterStatus]);

    useEffect(() => { loadTasks(); }, [loadTasks]);

    const openDetail = async (task: Task) => {
        setSelected(task);
        setReportContent(task.reportContent || '');
        const res = await authFetch(`/api/tasks/${task.id}`);
        if (res.ok) {
            const data = await res.json();
            setComments(data.data?.comments || []);
        }
    };

    const updateStatus = async (taskId: string, status: string) => {
        const res = await authFetch(`/api/tasks/${taskId}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
        });
        if (res.ok) { showToast('Đã cập nhật trạng thái!'); loadTasks(); if (selected?.id === taskId) setSelected(prev => prev ? { ...prev, status } : null); }
    };

    const submitReport = async () => {
        if (!selected || !reportContent.trim()) return;
        const res = await authFetch(`/api/tasks/${selected.id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reportContent: reportContent.trim(), status: 'REVIEW' }),
        });
        if (res.ok) { showToast('Đã gửi báo cáo!'); loadTasks(); setSelected(prev => prev ? { ...prev, status: 'REVIEW', reportContent: reportContent.trim() } : null); }
    };

    const addComment = async () => {
        if (!selected || !comment.trim()) return;
        const res = await authFetch(`/api/tasks/${selected.id}/comment`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: comment.trim() }),
        });
        if (res.ok) {
            const data = await res.json();
            setComments(prev => [...prev, { ...data.data, user: { displayName: user?.displayName } }]);
            setComment('');
        }
    };

    const isOverdue = (t: Task) => new Date(t.deadline) < new Date() && t.status !== 'DONE' && t.status !== 'CANCELLED';
    const formatDate = (d: string) => new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const formatTime = (d: string) => new Date(d).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const daysLeft = (d: string) => { const diff = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000); return diff; };

    const quickUpdateStatus = async (taskId: string, status: string) => {
        const res = await authFetch(`/api/tasks/${taskId}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
        });
        if (res.ok) { showToast(status === 'DONE' ? 'Đã hoàn thành!' : 'Đã bắt đầu!'); loadTasks(); }
    };

    const groupedByStatus = {
        TODO: tasks.filter(t => t.status === 'TODO'),
        IN_PROGRESS: tasks.filter(t => t.status === 'IN_PROGRESS'),
        REVIEW: tasks.filter(t => t.status === 'REVIEW'),
        DONE: tasks.filter(t => t.status === 'DONE'),
        CANCELLED: tasks.filter(t => t.status === 'CANCELLED'),
    };

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center"><div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center animate-pulse mx-auto mb-3 shadow-xl shadow-brand-500/30"><svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25Z" /></svg></div><p className="text-sm text-surface-500">Đang tải công việc...</p></div>
        </div>
    );

    return (
        <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-4 pt-4 pb-3 border-b border-surface-200/50">
                <div className="flex items-center justify-between mb-3">
                    <div>
                        <h1 className="text-lg font-bold text-surface-900">Công việc của tôi</h1>
                        <p className="text-xs text-surface-500 mt-0.5">Quản lý và báo cáo tiến độ công việc</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={() => setViewMode(viewMode === 'list' ? 'board' : 'list')} className="btn-ghost p-2 text-surface-500" title={viewMode === 'list' ? 'Kanban board' : 'Danh sách'}>
                            {viewMode === 'list' ? (
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25a2.25 2.25 0 0 1-2.25-2.25v-2.25Z" /></svg>
                            ) : (
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" /></svg>
                            )}
                        </button>
                    </div>
                </div>

                {/* Stats cards */}
                <div className="grid grid-cols-4 gap-2 mb-3">
                    <div className="bg-surface-50 rounded-xl p-2.5 text-center">
                        <div className="text-lg font-bold text-surface-800">{stats.todo}</div>
                        <div className="text-[10px] text-surface-500">Cần làm</div>
                    </div>
                    <div className="bg-blue-50 rounded-xl p-2.5 text-center">
                        <div className="text-lg font-bold text-blue-700">{stats.inProgress}</div>
                        <div className="text-[10px] text-blue-600">Đang làm</div>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-2.5 text-center">
                        <div className="text-lg font-bold text-amber-700">{stats.review}</div>
                        <div className="text-[10px] text-amber-600">Chờ duyệt</div>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-2.5 text-center">
                        <div className="text-lg font-bold text-emerald-700">{stats.done}</div>
                        <div className="text-[10px] text-emerald-600">Hoàn thành</div>
                    </div>
                </div>

                {/* Filters */}
                <div className="flex gap-2">
                    <select value={filterPeriod} onChange={e => setFilterPeriod(e.target.value)} className="input-field !py-1.5 !text-xs !rounded-lg flex-1">
                        <option value="">Tất cả chu kỳ</option>
                        <option value="DAILY">Hàng ngày</option>
                        <option value="WEEKLY">Hàng tuần</option>
                        <option value="MONTHLY">Hàng tháng</option>
                    </select>
                    <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="input-field !py-1.5 !text-xs !rounded-lg flex-1">
                        <option value="">Tất cả trạng thái</option>
                        <option value="TODO">Cần làm</option>
                        <option value="IN_PROGRESS">Đang làm</option>
                        <option value="REVIEW">Chờ duyệt</option>
                        <option value="DONE">Hoàn thành</option>
                    </select>
                </div>
            </div>

            {/* Task content */}
            <div className="flex-1 overflow-y-auto scrollbar-thin">
                {tasks.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center p-12 text-center">
                        <div>
                            <div className="text-center py-8"><p className="text-sm text-surface-500">Không có công việc</p></div>
                            <h3 className="text-base font-semibold text-surface-700">Không có công việc</h3>
                            <p className="text-sm text-surface-500 mt-1">Bạn chưa được giao công việc nào</p>
                        </div>
                    </div>
                ) : viewMode === 'board' ? (
                    /* Kanban Board View */
                    <div className="flex gap-3 p-4 overflow-x-auto min-h-full">
                        {Object.entries(groupedByStatus).map(([status, statusTasks]) => (
                            <div key={status} className="flex-shrink-0 w-64">
                                <div className="flex items-center gap-2 mb-3">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_COLORS[status]}`}>{STATUS_LABELS[status]}</span>
                                    <span className="text-xs text-surface-400">{statusTasks.length}</span>
                                </div>
                                <div className="space-y-2">
                                    {statusTasks.map(task => (
                                        <button key={task.id} onClick={() => openDetail(task)} className="w-full text-left glass-card p-3 hover:shadow-md transition-all animate-list-in">
                                            <div className="flex items-start gap-2 mb-2">
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${PRIORITY_COLORS[task.priority]}`}>{PRIORITY_LABELS[task.priority]}</span>
                                                <span className="text-[9px] text-surface-400 bg-surface-100 px-1.5 py-0.5 rounded">{PERIOD_LABELS[task.period]}</span>
                                            </div>
                                            <h4 className="text-sm font-semibold text-surface-800 mb-1 line-clamp-2">{task.title}</h4>
                                            {task.description && <p className="text-[11px] text-surface-500 line-clamp-2 mb-2">{task.description}</p>}
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-surface-400">{task.assigner?.displayName}</span>
                                                <span className={`text-[10px] font-medium ${isOverdue(task) ? 'text-red-500' : 'text-surface-400'}`}>
                                                    {isOverdue(task) ? 'Quá hạn' : `${formatDate(task.deadline)}`}
                                                </span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    /* List View with Swipe Actions */
                    <div className="divide-y divide-surface-100/50">
                        {tasks.map((task, i) => {
                            const canSwipe = task.status !== 'DONE' && task.status !== 'CANCELLED';
                            return (
                                <div key={task.id} className="relative overflow-hidden animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                                    {/* Swipe backgrounds */}
                                    {canSwipe && (
                                        <>
                                            <div className="absolute inset-y-0 left-0 w-full flex items-center pl-5 bg-blue-500 text-white text-xs font-bold">
                                                <svg className="w-5 h-5 mr-1.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 0 1 0 1.972l-11.54 6.347a1.125 1.125 0 0 1-1.667-.986V5.653Z" /></svg>
                                                Bắt đầu
                                            </div>
                                            <div className="absolute inset-y-0 right-0 w-full flex items-center justify-end pr-5 bg-emerald-500 text-white text-xs font-bold">
                                                Hoàn thành
                                                <svg className="w-5 h-5 ml-1.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                                            </div>
                                        </>
                                    )}
                                    <div
                                        className="relative bg-white dark:bg-slate-900 w-full text-left flex items-center gap-3 px-4 py-3.5 hover:bg-surface-50/80 transition-all cursor-pointer touch-pan-y"
                                        onClick={() => openDetail(task)}
                                        onTouchStart={canSwipe ? (e) => {
                                            const el = e.currentTarget;
                                            const startX = e.touches[0].clientX;
                                            let moved = 0;
                                            const onMove = (ev: TouchEvent) => {
                                                moved = ev.touches[0].clientX - startX;
                                                el.style.transform = `translateX(${Math.max(-100, Math.min(100, moved))}px)`;
                                                el.style.transition = 'none';
                                            };
                                            const onEnd = () => {
                                                el.style.transition = 'transform 0.3s ease';
                                                el.style.transform = 'translateX(0)';
                                                if (moved > 70 && task.status === 'TODO') {
                                                    quickUpdateStatus(task.id, 'IN_PROGRESS');
                                                } else if (moved < -70) {
                                                    quickUpdateStatus(task.id, 'DONE');
                                                }
                                                document.removeEventListener('touchmove', onMove);
                                                document.removeEventListener('touchend', onEnd);
                                            };
                                            document.addEventListener('touchmove', onMove, { passive: true });
                                            document.addEventListener('touchend', onEnd);
                                        } : undefined}
                                    >
                                        <div className={`w-1.5 h-10 rounded-full ${task.priority === 'URGENT' ? 'bg-red-500' : task.priority === 'HIGH' ? 'bg-orange-500' : task.priority === 'MEDIUM' ? 'bg-blue-500' : 'bg-surface-300'}`} />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-0.5">
                                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${STATUS_COLORS[task.status]}`}>{STATUS_LABELS[task.status]}</span>
                                                <span className="text-[9px] text-surface-400 bg-surface-100 px-1.5 py-0.5 rounded">{PERIOD_LABELS[task.period]}</span>
                                                {isOverdue(task) && <span className="text-[9px] text-red-500 font-bold">QUÁ HẠN</span>}
                                            </div>
                                            <h4 className="text-sm font-semibold text-surface-800 truncate">{task.title}</h4>
                                            <div className="flex items-center gap-3 mt-1">
                                                <span className="text-[10px] text-surface-400">{task.assigner?.displayName}</span>
                                                <span className="text-[10px] text-surface-400">{formatDate(task.deadline)}</span>
                                                {daysLeft(task.deadline) > 0 && task.status !== 'DONE' && (
                                                    <span className="text-[10px] text-brand-500 font-medium">Còn {daysLeft(task.deadline)} ngày</span>
                                                )}
                                            </div>
                                        </div>
                                        <svg className="w-4 h-4 text-surface-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Task Detail / Report Modal */}
            {selected && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setSelected(null)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        {/* Header */}
                        <div className="sticky top-0 bg-white/95 backdrop-blur-md px-5 pt-5 pb-3 border-b border-surface-100 z-10">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_COLORS[selected.status]}`}>{STATUS_LABELS[selected.status]}</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${PRIORITY_COLORS[selected.priority]}`}>{PRIORITY_LABELS[selected.priority]}</span>
                                    <span className="text-[10px] text-surface-400 bg-surface-100 px-1.5 py-0.5 rounded">{PERIOD_LABELS[selected.period]}</span>
                                </div>
                                <button onClick={() => setSelected(null)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>
                            <h2 className="text-base font-bold text-surface-900">{selected.title}</h2>
                        </div>

                        <div className="p-5 space-y-5">
                            {/* Details */}
                            {selected.description && (
                                <div>
                                    <h4 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-1.5">Mô tả</h4>
                                    <p className="text-sm text-surface-700 whitespace-pre-wrap">{selected.description}</p>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-surface-50 rounded-xl p-3">
                                    <div className="text-[10px] text-surface-400 mb-1">Người giao</div>
                                    <div className="text-sm font-semibold text-surface-800">{selected.assigner?.displayName}</div>
                                </div>
                                <div className="bg-surface-50 rounded-xl p-3">
                                    <div className="text-[10px] text-surface-400 mb-1">Hạn chót</div>
                                    <div className={`text-sm font-semibold ${isOverdue(selected) ? 'text-red-500' : 'text-surface-800'}`}>{formatDate(selected.deadline)}</div>
                                </div>
                            </div>

                            {/* Status actions */}
                            {selected.status !== 'DONE' && selected.status !== 'CANCELLED' && (
                                <div>
                                    <h4 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2">Cập nhật trạng thái</h4>
                                    <div className="flex gap-2 flex-wrap">
                                        {selected.status === 'TODO' && (
                                            <button onClick={() => updateStatus(selected.id, 'IN_PROGRESS')} className="btn-primary text-xs py-2 px-3">▶️ Bắt đầu làm</button>
                                        )}
                                        {selected.status === 'IN_PROGRESS' && (
                                            <button onClick={() => updateStatus(selected.id, 'REVIEW')} className="btn-primary text-xs py-2 px-3 !bg-amber-500 hover:!bg-amber-600">Gửi duyệt</button>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Report */}
                            {(selected.status === 'IN_PROGRESS' || selected.status === 'REVIEW' || selected.status === 'DONE') && (
                                <div>
                                    <h4 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2">Báo cáo kết quả</h4>
                                    {selected.status === 'DONE' || selected.status === 'REVIEW' ? (
                                        <div className="bg-emerald-50 rounded-xl p-3">
                                            <p className="text-sm text-emerald-800 whitespace-pre-wrap">{selected.reportContent || 'Chưa có báo cáo'}</p>
                                            {selected.reportRating && (
                                                <div className="mt-2 flex items-center gap-1">
                                                    <span className="text-[10px] text-surface-500">Đánh giá:</span>
                                                    {[1, 2, 3, 4, 5].map(s => <span key={s} className={`text-sm ${s <= selected.reportRating! ? 'text-amber-400' : 'text-surface-300'}`}>★</span>)}
                                                </div>
                                            )}
                                            {selected.reportFeedback && (
                                                <div className="mt-2 bg-white/60 rounded-lg p-2">
                                                    <span className="text-[10px] text-surface-500 block mb-0.5">Phản hồi từ quản lý:</span>
                                                    <p className="text-xs text-surface-700">{selected.reportFeedback}</p>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div>
                                            <textarea
                                                value={reportContent}
                                                onChange={e => setReportContent(e.target.value)}
                                                placeholder="Mô tả chi tiết kết quả công việc, những gì đã làm được, kết quả đạt được..."
                                                className="input-field !rounded-xl text-sm min-h-[100px] resize-none mb-2"
                                            />
                                            <button onClick={submitReport} disabled={!reportContent.trim()} className="btn-primary text-xs py-2 px-4 disabled:opacity-40">Gửi báo cáo & Chờ duyệt</button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Comments */}
                            <div>
                                <h4 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2">Trao đổi ({comments.length})</h4>
                                <div className="space-y-2 max-h-40 overflow-y-auto mb-3">
                                    {comments.map((c: any) => (
                                        <div key={c.id} className="flex items-start gap-2">
                                            <div className="avatar avatar-xs text-[8px] mt-0.5">{c.user?.displayName?.charAt(0) || '?'}</div>
                                            <div className="bg-surface-50 rounded-xl rounded-tl-md px-3 py-2 flex-1">
                                                <span className="text-[10px] font-semibold text-surface-700">{c.user?.displayName}</span>
                                                <p className="text-xs text-surface-600">{c.content}</p>
                                                <span className="text-[9px] text-surface-400">{formatTime(c.createdAt)}</span>
                                            </div>
                                        </div>
                                    ))}
                                    {comments.length === 0 && <p className="text-xs text-surface-400 text-center py-2">Chưa có trao đổi</p>}
                                </div>
                                <div className="flex gap-2">
                                    <input value={comment} onChange={e => setComment(e.target.value)} onKeyDown={e => e.key === 'Enter' && addComment()} placeholder="Nhập trao đổi..." className="input-field !rounded-full text-xs flex-1" />
                                    <button onClick={addComment} disabled={!comment.trim()} className="btn-primary !rounded-full !px-3 text-xs disabled:opacity-40">Gửi</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Toast */}
            {toast && (
                <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-surface-800 text-white text-xs px-4 py-2.5 rounded-full shadow-xl animate-slide-up">{toast}</div>
            )}
        </div>
    );
}
