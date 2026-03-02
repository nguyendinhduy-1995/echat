'use client';

import React, { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthFetch } from '@/contexts/AuthContext';

type SearchResult = {
    tasks: any[];
    support: any[];
    announcements: any[];
    messages: any[];
    total: number;
};

const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
    task: { label: 'Công việc', color: 'bg-blue-50 text-blue-600' },
    support: { label: 'Hỗ trợ', color: 'bg-amber-50 text-amber-600' },
    announcement: { label: 'Thông báo', color: 'bg-purple-50 text-purple-600' },
    message: { label: 'Tin nhắn', color: 'bg-emerald-50 text-emerald-600' },
};

export default function SearchPage() {
    const authFetch = useAuthFetch();
    const router = useRouter();
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);

    const search = useCallback(async (q?: string) => {
        const searchQ = (q || query).trim();
        if (searchQ.length < 2) return;
        setLoading(true);
        setSearched(true);
        try {
            const res = await authFetch(`/api/search?q=${encodeURIComponent(searchQ)}`);
            if (res.ok) { const d = await res.json(); setResults(d.data); }
        } catch { } finally { setLoading(false); }
    }, [authFetch, query]);

    const allItems = results ? [
        ...results.tasks.map(t => ({ ...t, _type: 'task', _link: '/tasks', _title: t.title, _sub: t.status })),
        ...results.support.map(s => ({ ...s, _type: 'support', _link: '/support', _title: s.title, _sub: s.status })),
        ...results.announcements.map(a => ({ ...a, _type: 'announcement', _link: '/announcements', _title: a.title, _sub: a.priority })),
        ...results.messages.map(m => ({ ...m, _type: 'message', _link: `/c/${m.conversation?.id}`, _title: m.content?.substring(0, 60), _sub: m.sender?.displayName })),
    ] : [];

    return (
        <div className="h-full flex flex-col">
            <div className="px-4 py-4 border-b border-surface-200/50">
                <h2 className="text-xl font-bold text-surface-900 mb-3">Tìm kiếm</h2>
                <div className="flex gap-2">
                    <input
                        autoFocus
                        type="text"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && search()}
                        placeholder="Tìm tin nhắn, công việc, thông báo..."
                        className="input-field flex-1 !rounded-2xl"
                    />
                    <button onClick={() => search()} disabled={query.trim().length < 2 || loading} className="btn-primary !rounded-2xl !px-5 disabled:opacity-40">
                        {loading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : 'Tìm'}
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
                {!searched ? (
                    <div className="flex flex-col items-center justify-center h-full text-center px-8">
                        <div className="w-20 h-20 rounded-3xl bg-brand-50 flex items-center justify-center mb-4">
                            <svg className="w-10 h-10 text-brand-400" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                            </svg>
                        </div>
                        <h3 className="text-base font-semibold text-surface-700 mb-1">Tìm kiếm toàn hệ thống</h3>
                        <p className="text-sm text-surface-500">Tìm nhanh tin nhắn, công việc, yêu cầu, thông báo</p>
                    </div>
                ) : loading ? (
                    <div className="space-y-3">
                        {[1, 2, 3, 4].map(i => (
                            <div key={i} className="glass-card p-4"><div className="skeleton h-5 w-2/3 mb-2" /><div className="skeleton h-3 w-1/3" /></div>
                        ))}
                    </div>
                ) : allItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-64 text-center">
                        <svg className="w-10 h-10 text-surface-300 mb-2" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg>
                        <p className="text-sm text-surface-500">Không tìm thấy kết quả cho &quot;{query}&quot;</p>
                    </div>
                ) : (
                    <div className="space-y-2">
                        <p className="text-xs text-surface-400 mb-3">{results?.total} kết quả</p>
                        {allItems.map((item, i) => {
                            const cfg = TYPE_CONFIG[item._type] || TYPE_CONFIG.task;
                            return (
                                <button key={`${item._type}-${item.id}-${i}`} onClick={() => router.push(item._link)} className="w-full glass-card p-3.5 text-left hover:shadow-lg transition-all animate-list-in flex items-center gap-3" style={{ animationDelay: `${i * 30}ms` }}>
                                    <div className="flex-1 min-w-0">
                                        <h4 className="text-sm font-semibold text-surface-800 truncate">{item._title}</h4>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${cfg.color}`}>{cfg.label}</span>
                                            {item._sub && <span className="text-[10px] text-surface-400">{item._sub}</span>}
                                        </div>
                                    </div>
                                    <svg className="w-4 h-4 text-surface-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
