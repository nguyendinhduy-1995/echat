'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth, useAuthFetch } from '@/contexts/AuthContext';

type Announcement = {
    id: string; title: string; content: string; priority: string; isPinned: boolean;
    authorId: string; publishedAt: string;
    author?: { id: string; displayName: string };
};

const PRIORITY_LABELS: Record<string, string> = { LOW: 'Thông thường', NORMAL: 'Quan trọng', HIGH: 'Ưu tiên cao', URGENT: 'Khẩn cấp' };

export default function AdminAnnouncementsPage() {
    const authFetch = useAuthFetch();
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ title: '', content: '', priority: 'NORMAL', isPinned: false });
    const [toast, setToast] = useState('');

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

    const load = useCallback(async () => {
        const res = await authFetch('/api/announcements');
        if (res.ok) { const data = await res.json(); setAnnouncements(data.data || []); }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    const create = async () => {
        if (!form.title.trim() || !form.content.trim()) { showToast('Điền đầy đủ thông tin'); return; }
        const res = await authFetch('/api/announcements', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        if (res.ok) { showToast('Đã đăng thông báo!'); setShowCreate(false); setForm({ title: '', content: '', priority: 'NORMAL', isPinned: false }); load(); }
    };

    const togglePin = async (id: string, current: boolean) => {
        await authFetch(`/api/announcements/${id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isPinned: !current }),
        });
        load();
    };

    const remove = async (id: string) => {
        if (!confirm('Xóa thông báo này?')) return;
        await authFetch(`/api/announcements/${id}`, { method: 'DELETE' });
        showToast('Đã xóa!');
        load();
    };

    const formatDate = (d: string) => new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    return (
        <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-4 lg:px-6 pt-4 pb-3 border-b border-surface-200/50">
                <div className="flex items-center justify-between mb-2">
                    <div>
                        <h1 className="text-xl font-bold text-surface-900">Thông Báo Nội Bộ</h1>
                        <p className="text-xs text-surface-500 mt-0.5">Đăng và quản lý thông báo công ty</p>
                    </div>
                    <button onClick={() => setShowCreate(true)} className="btn-primary text-sm py-2 px-4 flex items-center gap-1.5">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                        Đăng thông báo
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin">
                {loading ? (
                    <div className="p-8 text-center text-surface-400 text-sm">Đang tải...</div>
                ) : announcements.length === 0 ? (
                    <div className="p-12 text-center"><div className="text-center py-2"><svg className="w-12 h-12 mx-auto text-surface-300" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 1 1 0-9h.75" /></svg></div><h3 className="text-base font-semibold text-surface-700">Chưa có thông báo</h3></div>
                ) : (
                    <div className="divide-y divide-surface-100/50">
                        {announcements.map((ann, i) => (
                            <div key={ann.id} className="flex items-center gap-3 px-4 lg:px-6 py-3.5 hover:bg-surface-50/80 transition-all animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        {ann.isPinned && <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold">Ghim</span>}
                                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${ann.priority === 'URGENT' ? 'bg-red-100 text-red-700' : ann.priority === 'HIGH' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>{PRIORITY_LABELS[ann.priority]}</span>
                                    </div>
                                    <h4 className="text-sm font-semibold text-surface-800 truncate">{ann.title}</h4>
                                    <p className="text-[11px] text-surface-500 truncate mt-0.5">{ann.content}</p>
                                    <span className="text-[10px] text-surface-400">{formatDate(ann.publishedAt)}</span>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                    <button onClick={() => togglePin(ann.id, ann.isPinned)} className={`btn-ghost p-1.5 text-xs ${ann.isPinned ? 'text-amber-500' : 'text-surface-300'}`} title={ann.isPinned ? 'Bỏ ghim' : 'Ghim'}><svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0 1 11.186 0Z" /></svg></button>
                                    <button onClick={() => remove(ann.id)} className="btn-ghost p-1.5 text-surface-300 hover:text-red-500">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" /></svg>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setShowCreate(false)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="p-5">
                            <div className="flex items-center justify-between mb-5">
                                <h2 className="text-base font-bold text-surface-900">Đăng thông báo mới</h2>
                                <button onClick={() => setShowCreate(false)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>
                            <div className="space-y-4">
                                <div><label className="text-xs font-semibold text-surface-600 block mb-1">Tiêu đề *</label><input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Tiêu đề thông báo" className="input-field !rounded-xl" /></div>
                                <div><label className="text-xs font-semibold text-surface-600 block mb-1">Nội dung *</label><textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} placeholder="Nội dung chi tiết..." className="input-field !rounded-xl min-h-[120px] resize-none" /></div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div><label className="text-xs font-semibold text-surface-600 block mb-1">Mức độ</label>
                                        <select value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))} className="input-field !rounded-xl !text-sm">
                                            <option value="LOW">Thông thường</option><option value="NORMAL">Quan trọng</option><option value="HIGH">Ưu tiên cao</option><option value="URGENT">Khẩn cấp</option>
                                        </select>
                                    </div>
                                    <div className="flex items-end pb-1"><label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={form.isPinned} onChange={e => setForm(f => ({ ...f, isPinned: e.target.checked }))} className="w-4 h-4 rounded accent-brand-500" /><span className="text-xs font-medium text-surface-600">Ghim lên đầu</span></label></div>
                                </div>
                                <button onClick={create} className="w-full btn-primary py-3 text-sm font-semibold">Đăng thông báo</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {toast && <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-surface-800 text-white text-xs px-4 py-2.5 rounded-full shadow-xl animate-slide-up">{toast}</div>}
        </div>
    );
}
