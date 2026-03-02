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

const STATUS_LABELS: Record<string, string> = { TODO: 'Cần làm', IN_PROGRESS: 'Đang làm', REVIEW: 'Chờ duyệt', DONE: 'Hoàn thành', CANCELLED: 'Đã hủy' };
const PRIORITY_LABELS: Record<string, string> = { LOW: 'Thấp', MEDIUM: 'Trung bình', HIGH: 'Cao', URGENT: 'Khẩn cấp' };
const PRIORITY_COLORS: Record<string, string> = { LOW: 'bg-surface-200 text-surface-600', MEDIUM: 'bg-blue-100 text-blue-700', HIGH: 'bg-orange-100 text-orange-700', URGENT: 'bg-red-100 text-red-700' };
const STATUS_COLORS: Record<string, string> = { TODO: 'bg-surface-100 text-surface-600', IN_PROGRESS: 'bg-blue-100 text-blue-700', REVIEW: 'bg-amber-100 text-amber-700', DONE: 'bg-emerald-100 text-emerald-700', CANCELLED: 'bg-red-100 text-red-600' };

export default function AdminTasksPage() {
    const { user } = useAuth();
    const authFetch = useAuthFetch();
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [employees, setEmployees] = useState<{ id: string; displayName: string; email: string }[]>([]);
    const [tab, setTab] = useState<'assigned' | 'review'>('assigned');
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);
    const [rating, setRating] = useState(0);
    const [feedback, setFeedback] = useState('');
    const [toast, setToast] = useState('');
    const [templates, setTemplates] = useState<{ id: string; title: string; description: string | null; period: string; priority: string }[]>([]);

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

    // Create form
    const [form, setForm] = useState({
        title: '', description: '', period: 'DAILY', priority: 'MEDIUM',
        assigneeId: '', deadline: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    });

    const loadTasks = useCallback(async () => {
        const params = new URLSearchParams();
        params.set('role', 'assigner');
        if (tab === 'review') params.set('status', 'REVIEW');
        const res = await authFetch(`/api/tasks?${params}`);
        if (res.ok) {
            const data = await res.json();
            setTasks(data.data?.tasks || []);
        }
        setLoading(false);
    }, [authFetch, tab]);

    const loadEmployees = useCallback(async () => {
        const res = await authFetch('/api/admin/users?limit=200');
        if (res.ok) {
            const data = await res.json();
            setEmployees((data.data?.items || data.data || []).map((u: any) => ({
                id: u.id, displayName: u.displayName, email: u.email,
            })));
        }
    }, [authFetch]);

    useEffect(() => { loadTasks(); }, [loadTasks]);
    useEffect(() => { loadEmployees(); }, [loadEmployees]);
    useEffect(() => {
        authFetch('/api/tasks/templates').then(r => r.ok ? r.json() : []).then(setTemplates).catch(() => { });
    }, [authFetch]);

    const createTask = async () => {
        if (!form.title.trim() || !form.assigneeId || !form.deadline) { showToast('Vui lòng điền đầy đủ thông tin'); return; }
        const res = await authFetch('/api/tasks', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...form, deadline: new Date(form.deadline).toISOString() }),
        });
        if (res.ok) {
            showToast('Đã giao việc thành công!');
            setShowCreate(false);
            setForm({ title: '', description: '', period: 'DAILY', priority: 'MEDIUM', assigneeId: '', deadline: new Date(Date.now() + 86400000).toISOString().split('T')[0] });
            loadTasks();
        }
    };

    const approveTask = async (taskId: string) => {
        const res = await authFetch(`/api/tasks/${taskId}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'DONE', reportRating: rating || undefined, reportFeedback: feedback.trim() || undefined }),
        });
        if (res.ok) { showToast('Đã duyệt hoàn thành!'); setSelectedTask(null); setRating(0); setFeedback(''); loadTasks(); }
    };

    const rejectTask = async (taskId: string) => {
        const res = await authFetch(`/api/tasks/${taskId}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'IN_PROGRESS', reportFeedback: feedback.trim() || 'Cần bổ sung thêm' }),
        });
        if (res.ok) { showToast('Đã yêu cầu làm lại!'); setSelectedTask(null); setFeedback(''); loadTasks(); }
    };

    const deleteTask = async (taskId: string) => {
        if (!confirm('Xóa công việc này?')) return;
        const res = await authFetch(`/api/tasks/${taskId}`, { method: 'DELETE' });
        if (res.ok) { showToast('Đã xóa!'); loadTasks(); }
    };

    const isOverdue = (t: Task) => new Date(t.deadline) < new Date() && t.status !== 'DONE' && t.status !== 'CANCELLED';
    const formatDate = (d: string) => new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });

    const reviewTasks = tasks.filter(t => t.status === 'REVIEW');
    const stats = {
        total: tasks.length,
        review: reviewTasks.length,
        done: tasks.filter(t => t.status === 'DONE').length,
        overdue: tasks.filter(t => isOverdue(t)).length,
    };

    return (
        <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-4 lg:px-6 pt-4 pb-3 border-b border-surface-200/50">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h1 className="text-xl font-bold text-surface-900">Giao Việc</h1>
                        <p className="text-xs text-surface-500 mt-0.5">Quản lý và theo dõi công việc nhân sự</p>
                    </div>
                    <button onClick={() => setShowCreate(true)} className="btn-primary text-sm py-2 px-4 flex items-center gap-1.5">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                        Giao việc mới
                    </button>
                </div>

                {/* Summary cards */}
                <div className="grid grid-cols-4 gap-2 mb-3">
                    <div className="bg-brand-50 rounded-xl p-3 text-center">
                        <div className="text-2xl font-bold text-brand-700">{stats.total}</div>
                        <div className="text-[10px] text-brand-600 font-medium">Tổng việc</div>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-3 text-center">
                        <div className="text-2xl font-bold text-amber-700">{stats.review}</div>
                        <div className="text-[10px] text-amber-600 font-medium">Chờ duyệt</div>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-3 text-center">
                        <div className="text-2xl font-bold text-emerald-700">{stats.done}</div>
                        <div className="text-[10px] text-emerald-600 font-medium">Hoàn thành</div>
                    </div>
                    <div className="bg-red-50 rounded-xl p-3 text-center">
                        <div className="text-2xl font-bold text-red-700">{stats.overdue}</div>
                        <div className="text-[10px] text-red-600 font-medium">Quá hạn</div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 bg-surface-100 rounded-xl p-1">
                    <button onClick={() => setTab('assigned')} className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${tab === 'assigned' ? 'bg-white shadow text-surface-800' : 'text-surface-500'}`}>
                        Tất cả việc đã giao ({stats.total})
                    </button>
                    <button onClick={() => setTab('review')} className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${tab === 'review' ? 'bg-white shadow text-amber-700' : 'text-surface-500'}`}>
                        Chờ duyệt ({stats.review})
                    </button>
                </div>
            </div>

            {/* Task list */}
            <div className="flex-1 overflow-y-auto scrollbar-thin">
                {loading ? (
                    <div className="p-8 text-center text-surface-400 text-sm">Đang tải...</div>
                ) : tasks.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="text-center py-4"><p className="text-sm text-surface-500">Chưa có công việc</p></div>
                        <h3 className="text-base font-semibold text-surface-700">Chưa có công việc nào</h3>
                        <p className="text-sm text-surface-500 mt-1">Bấm "Giao việc mới" để bắt đầu</p>
                    </div>
                ) : (
                    <div className="divide-y divide-surface-100/50">
                        {tasks.map((task, i) => (
                            <div key={task.id} className="flex items-center gap-3 px-4 lg:px-6 py-3.5 hover:bg-surface-50/80 transition-all animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                                <div className={`w-1.5 h-12 rounded-full flex-shrink-0 ${task.priority === 'URGENT' ? 'bg-red-500' : task.priority === 'HIGH' ? 'bg-orange-500' : task.priority === 'MEDIUM' ? 'bg-blue-500' : 'bg-surface-300'}`} />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${STATUS_COLORS[task.status]}`}>{STATUS_LABELS[task.status]}</span>
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${PRIORITY_COLORS[task.priority]}`}>{PRIORITY_LABELS[task.priority]}</span>
                                        {isOverdue(task) && <span className="text-[9px] text-red-500 font-bold">QUÁ HẠN</span>}
                                    </div>
                                    <h4 className="text-sm font-semibold text-surface-800 truncate">{task.title}</h4>
                                    <div className="flex items-center gap-3 mt-1">
                                        <span className="text-[10px] text-surface-400">{task.assignee?.displayName || 'N/A'}</span>
                                        <span className="text-[10px] text-surface-400">{formatDate(task.deadline)}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                    {task.status === 'REVIEW' && (
                                        <button onClick={() => { setSelectedTask(task); setRating(0); setFeedback(''); }} className="btn-primary text-[10px] py-1.5 px-2.5 !bg-amber-500 hover:!bg-amber-600">Duyệt</button>
                                    )}
                                    <button onClick={() => deleteTask(task.id)} className="btn-ghost p-1.5 text-surface-300 hover:text-red-500">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create Task Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setShowCreate(false)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="p-5">
                            <div className="flex items-center justify-between mb-5">
                                <h2 className="text-base font-bold text-surface-900">Giao việc mới</h2>
                                <button onClick={() => setShowCreate(false)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>

                            <div className="space-y-4">
                                {templates.length > 0 && (
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Từ mẫu</label>
                                        <select onChange={e => { const t = templates.find(x => x.id === e.target.value); if (t) setForm(f => ({ ...f, title: t.title, description: t.description || '', period: t.period, priority: t.priority })); }} className="input-field !rounded-xl !text-sm" defaultValue="">
                                            <option value="">Chọn mẫu công việc...</option>
                                            {templates.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
                                        </select>
                                    </div>
                                )}
                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Tiêu đề *</label>
                                    <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Nhập tiêu đề công việc" className="input-field !rounded-xl" />
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Mô tả chi tiết</label>
                                    <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Mô tả yêu cầu, kết quả mong đợi..." className="input-field !rounded-xl min-h-[80px] resize-none" />
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Giao cho *</label>
                                    <select value={form.assigneeId} onChange={e => setForm(f => ({ ...f, assigneeId: e.target.value }))} className="input-field !rounded-xl">
                                        <option value="">Chọn nhân sự...</option>
                                        {employees.map(e => <option key={e.id} value={e.id}>{e.displayName} ({e.email})</option>)}
                                    </select>
                                </div>

                                <div className="grid grid-cols-3 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Chu kỳ</label>
                                        <select value={form.period} onChange={e => setForm(f => ({ ...f, period: e.target.value }))} className="input-field !rounded-xl !text-sm">
                                            <option value="DAILY">Hàng ngày</option>
                                            <option value="WEEKLY">Hàng tuần</option>
                                            <option value="MONTHLY">Hàng tháng</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Ưu tiên</label>
                                        <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))} className="input-field !rounded-xl !text-sm">
                                            <option value="LOW">Thấp</option>
                                            <option value="MEDIUM">Trung bình</option>
                                            <option value="HIGH">Cao</option>
                                            <option value="URGENT">Khẩn cấp</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Hạn chót *</label>
                                        <input type="date" value={form.deadline} onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))} className="input-field !rounded-xl !text-sm" />
                                    </div>
                                </div>

                                <button onClick={createTask} className="w-full btn-primary py-3 text-sm font-semibold">Giao việc</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Review / Approve Modal */}
            {selectedTask && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setSelectedTask(null)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-base font-bold text-surface-900">Duyệt báo cáo</h2>
                                <button onClick={() => setSelectedTask(null)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <h3 className="text-sm font-bold text-surface-800">{selectedTask.title}</h3>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="text-[10px] text-surface-400">{selectedTask.assignee?.displayName}</span>
                                        <span className="text-[10px] text-surface-400">{formatDate(selectedTask.deadline)}</span>
                                    </div>
                                </div>

                                {selectedTask.reportContent && (
                                    <div className="bg-surface-50 rounded-xl p-4">
                                        <h4 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2">Báo cáo kết quả</h4>
                                        <p className="text-sm text-surface-700 whitespace-pre-wrap">{selectedTask.reportContent}</p>
                                    </div>
                                )}

                                {/* Star Rating */}
                                <div>
                                    <h4 className="text-xs font-semibold text-surface-600 mb-2">Đánh giá (1-5 sao)</h4>
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4, 5].map(s => (
                                            <button key={s} onClick={() => setRating(s)} className={`text-2xl transition-transform hover:scale-110 ${s <= rating ? 'text-amber-400' : 'text-surface-300'}`}>★</button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Phản hồi</label>
                                    <textarea value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="Nhận xét, phản hồi cho nhân sự..." className="input-field !rounded-xl min-h-[80px] resize-none" />
                                </div>

                                <div className="flex gap-2">
                                    <button onClick={() => approveTask(selectedTask.id)} className="flex-1 btn-primary py-2.5 text-sm">Duyệt hoàn thành</button>
                                    <button onClick={() => rejectTask(selectedTask.id)} className="flex-1 py-2.5 text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors">↩️ Yêu cầu làm lại</button>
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
