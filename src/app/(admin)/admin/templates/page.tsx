'use client';
import { useState, useEffect, useCallback } from 'react';
import { useAuth, useAuthFetch } from '@/contexts/AuthContext';

type Template = {
    id: string;
    title: string;
    description: string | null;
    period: string;
    priority: string;
    checklistItems: { text: string }[] | null;
    tags: string[];
    isActive: boolean;
    createdAt: string;
};

const PERIOD_LABELS: Record<string, string> = { DAILY: 'Hàng ngày', WEEKLY: 'Hàng tuần', MONTHLY: 'Hàng tháng', QUARTERLY: 'Hàng quý', YEARLY: 'Hàng năm', ONE_TIME: 'Một lần' };
const PRIORITY_LABELS: Record<string, string> = { LOW: 'Thấp', MEDIUM: 'TB', HIGH: 'Cao', CRITICAL: 'Khẩn' };
const PRIORITY_COLORS: Record<string, string> = { LOW: 'bg-surface-100 text-surface-600', MEDIUM: 'bg-blue-100 text-blue-700', HIGH: 'bg-orange-100 text-orange-700', CRITICAL: 'bg-red-100 text-red-700' };

export default function AdminTaskTemplates() {
    const authFetch = useAuthFetch();
    const [templates, setTemplates] = useState<Template[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ title: '', description: '', period: 'DAILY', priority: 'MEDIUM', tags: '', checklist: '' });

    const load = useCallback(async () => {
        const res = await authFetch('/api/tasks/templates');
        if (res.ok) setTemplates(await res.json());
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    const create = async () => {
        if (!form.title.trim()) return;
        const checklistItems = form.checklist.trim()
            ? form.checklist.split('\n').filter(t => t.trim()).map(text => ({ text: text.trim() }))
            : null;
        const tags = form.tags.trim() ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : [];

        const res = await authFetch('/api/tasks/templates', {
            method: 'POST',
            body: JSON.stringify({ ...form, checklistItems, tags }),
        });
        if (res.ok) {
            setShowCreate(false);
            setForm({ title: '', description: '', period: 'DAILY', priority: 'MEDIUM', tags: '', checklist: '' });
            load();
        }
    };

    const remove = async (id: string) => {
        if (!confirm('Xóa mẫu này?')) return;
        await authFetch('/api/tasks/templates', { method: 'DELETE', body: JSON.stringify({ id }) });
        load();
    };

    return (
        <div className="p-4 lg:p-6 max-w-4xl mx-auto space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-surface-900">Mẫu công việc</h1>
                    <p className="text-xs text-surface-500 mt-0.5">Tạo và quản lý mẫu task tái sử dụng</p>
                </div>
                <button onClick={() => setShowCreate(true)} className="btn-primary text-sm py-2 px-4">
                    <svg className="w-4 h-4 inline mr-1" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                    Tạo mẫu
                </button>
            </div>

            {loading ? (
                <div className="p-8 text-center text-surface-400 text-sm">Đang tải...</div>
            ) : templates.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <svg className="w-12 h-12 mx-auto text-surface-300 mb-3" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m3.75 9v6m3-3H9m1.5-12H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" /></svg>
                    <h3 className="text-base font-semibold text-surface-700">Chưa có mẫu</h3>
                    <p className="text-sm text-surface-500 mt-1">Tạo mẫu để sử dụng lại khi giao việc</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {templates.map((t, i) => (
                        <div key={t.id} className="glass-card p-4 animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h3 className="text-sm font-bold text-surface-900">{t.title}</h3>
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${PRIORITY_COLORS[t.priority]}`}>{PRIORITY_LABELS[t.priority]}</span>
                                        <span className="text-[9px] text-surface-400 bg-surface-100 px-1.5 py-0.5 rounded">{PERIOD_LABELS[t.period]}</span>
                                    </div>
                                    {t.description && <p className="text-xs text-surface-500 mt-0.5">{t.description}</p>}
                                    {t.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                            {t.tags.map(tag => (
                                                <span key={tag} className="text-[9px] bg-brand-50 text-brand-600 px-1.5 py-0.5 rounded font-medium">{tag}</span>
                                            ))}
                                        </div>
                                    )}
                                    {t.checklistItems && Array.isArray(t.checklistItems) && t.checklistItems.length > 0 && (
                                        <div className="mt-2 text-[10px] text-surface-400">
                                            {t.checklistItems.length} bước checklist
                                        </div>
                                    )}
                                </div>
                                <button onClick={() => remove(t.id)} className="btn-ghost p-1.5 text-surface-300 hover:text-red-500 flex-shrink-0">
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Create Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setShowCreate(false)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="p-5">
                            <div className="flex items-center justify-between mb-5">
                                <h2 className="text-base font-bold text-surface-900">Tạo mẫu công việc</h2>
                                <button onClick={() => setShowCreate(false)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Tên mẫu</label>
                                    <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="VD: Báo cáo cuối tuần" className="input-field !rounded-xl" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Mô tả</label>
                                    <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Mô tả chi tiết..." className="input-field !rounded-xl min-h-[60px] resize-none" />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Chu kỳ</label>
                                        <select value={form.period} onChange={e => setForm(f => ({ ...f, period: e.target.value }))} className="input-field !rounded-xl !text-sm">
                                            <option value="DAILY">Hàng ngày</option>
                                            <option value="WEEKLY">Hàng tuần</option>
                                            <option value="MONTHLY">Hàng tháng</option>
                                            <option value="QUARTERLY">Hàng quý</option>
                                            <option value="ONE_TIME">Một lần</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Mức độ</label>
                                        <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))} className="input-field !rounded-xl !text-sm">
                                            <option value="LOW">Thấp</option>
                                            <option value="MEDIUM">Trung bình</option>
                                            <option value="HIGH">Cao</option>
                                            <option value="CRITICAL">Khẩn cấp</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Tags (phân cách bằng dấu phẩy)</label>
                                    <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} placeholder="VD: Marketing, Dev, Gấp" className="input-field !rounded-xl" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Checklist (mỗi dòng 1 mục)</label>
                                    <textarea value={form.checklist} onChange={e => setForm(f => ({ ...f, checklist: e.target.value }))} placeholder="VD:\nChuẩn bị dữ liệu\nViết báo cáo\nGửi review" className="input-field !rounded-xl min-h-[80px] resize-none" />
                                </div>
                                <button onClick={create} className="w-full btn-primary py-3 text-sm font-semibold">Tạo mẫu</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
