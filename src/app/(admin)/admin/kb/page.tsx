'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface KBDoc {
    id: string;
    title: string;
    status: string;
    tags: string[];
    sourceUrl: string | null;
    createdAt: string;
    uploadedBy: { id: string; displayName: string };
}

export default function AdminKBPage() {
    const authFetch = useAuthFetch();
    const [docs, setDocs] = useState<KBDoc[]>([]);
    const [loading, setLoading] = useState(true);
    const [showUpload, setShowUpload] = useState(false);
    const [form, setForm] = useState({ title: '', content: '', tags: '' });
    const [submitting, setSubmitting] = useState(false);

    const loadDocs = useCallback(async () => {
        setLoading(true);
        try {
            const res = await authFetch('/api/knowledge?limit=50');
            if (res.ok) {
                const data = await res.json();
                setDocs(data.data?.items || []);
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [authFetch]);

    useEffect(() => { loadDocs(); }, []); // eslint-disable-line

    const handleUpload = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.title || !form.content) return;
        setSubmitting(true);
        try {
            const res = await authFetch('/api/knowledge', {
                method: 'POST',
                body: JSON.stringify({
                    title: form.title,
                    content: form.content,
                    tags: form.tags.split(',').map(t => t.trim()).filter(Boolean),
                }),
            });
            if (res.ok) {
                setShowUpload(false);
                setForm({ title: '', content: '', tags: '' });
                loadDocs();
            }
        } catch (err) { console.error(err); }
        finally { setSubmitting(false); }
    };

    const handleDelete = async (id: string) => {
        const res = await authFetch(`/api/knowledge/${id}`, { method: 'DELETE' });
        if (res.ok) loadDocs();
    };

    return (
        <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Kho tài liệu</h2>
                    <p className="text-sm text-surface-500 mt-1">{docs.length} tài liệu</p>
                </div>
                <button onClick={() => setShowUpload(!showUpload)} className="btn-primary">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                    </svg>
                    Tải lên
                </button>
            </div>

            {showUpload && (
                <form onSubmit={handleUpload} className="glass-card p-6 mb-6 animate-slide-up space-y-4">
                    <h3 className="font-semibold text-lg">Thêm tài liệu mới</h3>
                    <div>
                        <label className="block text-sm font-medium text-surface-700 mb-1">Tiêu đề *</label>
                        <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="input-field" required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-surface-700 mb-1">Nội dung *</label>
                        <textarea value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} className="input-field" rows={6} required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-surface-700 mb-1">Thẻ (phân cách bằng dấu phẩy)</label>
                        <input value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} className="input-field" placeholder="nhân sự, chính sách, hướng dẫn" />
                    </div>
                    <div className="flex gap-2">
                        <button type="submit" disabled={submitting} className="btn-primary">{submitting ? 'Đang tải...' : 'Tải lên'}</button>
                        <button type="button" onClick={() => setShowUpload(false)} className="btn-secondary">Hủy</button>
                    </div>
                </form>
            )}

            {loading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map(i => <div key={i} className="glass-card p-4"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-4 w-1/3 mt-2" /></div>)}
                </div>
            ) : docs.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <p className="text-surface-500">Chưa có tài liệu. Tải lên tài liệu đầu tiên!</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {docs.map(doc => (
                        <div key={doc.id} className="glass-card p-4 hover:shadow-lg transition-all">
                            <div className="flex items-start justify-between">
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-semibold text-surface-900 text-sm">{doc.title}</h4>
                                    <p className="text-xs text-surface-500 mt-1">
                                        {doc.uploadedBy.displayName} • {new Date(doc.createdAt).toLocaleDateString('vi-VN')}
                                    </p>
                                    {doc.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                            {doc.tags.map((tag, i) => <span key={i} className="badge-primary text-[10px]">{tag}</span>)}
                                        </div>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`text-xs px-2 py-1 rounded ${doc.status === 'READY' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                                        {doc.status === 'READY' ? 'Sẵn sàng' : 'Đang xử lý'}
                                    </span>
                                    <button onClick={() => handleDelete(doc.id)} className="btn-ghost p-1 text-surface-400 hover:text-red-500">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
