'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth, useAuthFetch } from '@/contexts/AuthContext';

type Announcement = {
    id: string; title: string; content: string; priority: string; isPinned: boolean;
    authorId: string; publishedAt: string; createdAt: string;
    author?: { id: string; displayName: string };
};

const PRIORITY_COLORS: Record<string, string> = { LOW: 'border-surface-200', NORMAL: 'border-blue-200', HIGH: 'border-orange-300', URGENT: 'border-red-400' };
const PRIORITY_ICONS: Record<string, string> = { LOW: '', NORMAL: '', HIGH: '', URGENT: '' };
const PRIORITY_LABELS: Record<string, string> = { LOW: 'Thông thường', NORMAL: 'Quan trọng', HIGH: 'Ưu tiên cao', URGENT: 'Khẩn cấp' };

export default function AnnouncementsPage() {
    const { user } = useAuth();
    const authFetch = useAuthFetch();
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState<Announcement | null>(null);

    const load = useCallback(async () => {
        const res = await authFetch('/api/announcements');
        if (res.ok) {
            const data = await res.json();
            setAnnouncements(data.data || []);
        }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    const formatDate = (d: string) => new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const formatFull = (d: string) => new Date(d).toLocaleString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

    const pinned = announcements.filter(a => a.isPinned);
    const regular = announcements.filter(a => !a.isPinned);

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center"><div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center animate-pulse mx-auto mb-3"><svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 1 1 0-9h.75" /></svg></div><p className="text-sm text-surface-500">Đang tải thông báo...</p></div>
        </div>
    );

    return (
        <div className="flex-1 flex flex-col overflow-hidden">
            <div className="px-4 pt-4 pb-3 border-b border-surface-200/50">
                <h1 className="text-lg font-bold text-surface-900">Thông báo nội bộ</h1>
                <p className="text-xs text-surface-500 mt-0.5">Cập nhật tin tức và thông báo từ công ty</p>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3">
                {/* Pinned */}
                {pinned.length > 0 && (
                    <div className="mb-2">
                        <h3 className="text-xs font-bold text-surface-500 uppercase tracking-wider mb-2">Ghim</h3>
                        {pinned.map((ann, i) => (
                            <button key={ann.id} onClick={() => setSelected(ann)} className={`w-full text-left glass-card p-4 border-l-4 ${PRIORITY_COLORS[ann.priority]} mb-2 hover:shadow-md transition-all animate-list-in`} style={{ animationDelay: `${i * 40}ms` }}>
                                <div className="flex items-start gap-3">
                                    <span className="text-xl">{PRIORITY_ICONS[ann.priority]}</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold">Ghim</span>
                                            <span className="text-[9px] text-surface-400">{PRIORITY_LABELS[ann.priority]}</span>
                                        </div>
                                        <h4 className="text-sm font-bold text-surface-900">{ann.title}</h4>
                                        <p className="text-xs text-surface-500 line-clamp-2 mt-1">{ann.content}</p>
                                        <div className="flex items-center gap-2 mt-2">
                                            <span className="text-[10px] text-surface-400">{ann.author?.displayName}</span>
                                            <span className="text-[10px] text-surface-400">{formatDate(ann.publishedAt)}</span>
                                        </div>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                {/* Regular */}
                {regular.length > 0 && (
                    <div>
                        {pinned.length > 0 && <h3 className="text-xs font-bold text-surface-500 uppercase tracking-wider mb-2">Gần đây</h3>}
                        {regular.map((ann, i) => (
                            <button key={ann.id} onClick={() => setSelected(ann)} className={`w-full text-left glass-card p-4 border-l-4 ${PRIORITY_COLORS[ann.priority]} mb-2 hover:shadow-md transition-all animate-list-in`} style={{ animationDelay: `${(pinned.length + i) * 40}ms` }}>
                                <div className="flex items-start gap-3">
                                    <span className="text-xl">{PRIORITY_ICONS[ann.priority]}</span>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm font-bold text-surface-900">{ann.title}</h4>
                                        <p className="text-xs text-surface-500 line-clamp-2 mt-1">{ann.content}</p>
                                        <div className="flex items-center gap-2 mt-2">
                                            <span className="text-[10px] text-surface-400">{ann.author?.displayName}</span>
                                            <span className="text-[10px] text-surface-400">{formatDate(ann.publishedAt)}</span>
                                        </div>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                {announcements.length === 0 && (
                    <div className="text-center py-12">
                        <div className="text-4xl mb-3 text-surface-300"><svg className="w-12 h-12 mx-auto" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 1 1 0-9h.75" /></svg></div>
                        <h3 className="text-base font-semibold text-surface-700">Chưa có thông báo</h3>
                        <p className="text-sm text-surface-500 mt-1">Không có thông báo nào hiện tại</p>
                    </div>
                )}
            </div>

            {/* Detail modal */}
            {selected && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setSelected(null)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="p-5">
                            <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-2">
                                    <span className="text-2xl">{PRIORITY_ICONS[selected.priority]}</span>
                                    {selected.isPinned && <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold">Ghim</span>}
                                </div>
                                <button onClick={() => setSelected(null)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>
                            <h2 className="text-lg font-bold text-surface-900 mb-3">{selected.title}</h2>
                            <div className="flex items-center gap-3 mb-4 text-xs text-surface-500">
                                <span>{selected.author?.displayName}</span>
                                <span>{formatFull(selected.publishedAt)}</span>
                            </div>
                            <div className="prose prose-sm max-w-none text-surface-700 whitespace-pre-wrap leading-relaxed">
                                {selected.content}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
