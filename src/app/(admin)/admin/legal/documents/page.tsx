'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface DocItem {
    id: string;
    title: string;
    docNumber: string | null;
    status: string;
    content: string | null;
    createdAt: string;
    updatedAt: string;
    template: { id: string; name: string; category: string } | null;
}

export default function AdminLegalDocumentsPage() {
    const authFetch = useAuthFetch();
    const [documents, setDocuments] = useState<DocItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ title: '', content: '' });
    const [submitting, setSubmitting] = useState(false);

    const loadDocs = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/legal/documents?limit=50${activeTab ? `&status=${activeTab}` : ''}`;
            const res = await authFetch(url);
            if (res.ok) {
                const data = await res.json();
                setDocuments(data.data?.items || []);
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [authFetch, activeTab]);

    useEffect(() => { loadDocs(); }, [activeTab]); // eslint-disable-line

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.title) return;
        setSubmitting(true);
        try {
            const res = await authFetch('/api/legal/documents', {
                method: 'POST',
                body: JSON.stringify({ title: form.title, content: form.content }),
            });
            if (res.ok) {
                setShowCreate(false);
                setForm({ title: '', content: '' });
                loadDocs();
            }
        } catch (err) { console.error(err); }
        finally { setSubmitting(false); }
    };

    const updateStatus = async (id: string, status: string) => {
        await authFetch(`/api/legal/documents/${id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status }),
        });
        loadDocs();
    };

    const statusConfig: Record<string, { label: string; color: string; next?: { status: string; label: string }[] }> = {
        DRAFT: { label: 'Nháp', color: 'bg-surface-100 text-surface-600', next: [{ status: 'IN_REVIEW', label: 'Gửi duyệt' }] },
        IN_REVIEW: { label: 'Đang duyệt', color: 'bg-amber-50 text-amber-600', next: [{ status: 'APPROVED', label: 'Duyệt' }, { status: 'REJECTED', label: 'Từ chối' }] },
        APPROVED: { label: 'Đã duyệt', color: 'bg-blue-50 text-blue-600', next: [{ status: 'ISSUED', label: 'Ban hành' }] },
        ISSUED: { label: 'Đã ban hành', color: 'bg-emerald-50 text-emerald-600' },
        REJECTED: { label: 'Từ chối', color: 'bg-red-50 text-red-600', next: [{ status: 'DRAFT', label: 'Về nháp' }] },
    };

    const tabs = [
        { key: '', label: 'Tất cả' },
        { key: 'DRAFT', label: 'Nháp' },
        { key: 'IN_REVIEW', label: 'Đang duyệt' },
        { key: 'APPROVED', label: 'Đã duyệt' },
        { key: 'ISSUED', label: 'Đã ban hành' },
    ];

    return (
        <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Văn bản pháp lý</h2>
                    <p className="text-sm text-surface-500 mt-1">Quản lý workflow duyệt & ban hành</p>
                </div>
                <button onClick={() => setShowCreate(!showCreate)} className="btn-primary text-sm">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    Tạo mới
                </button>
            </div>

            {showCreate && (
                <form onSubmit={handleCreate} className="glass-card p-5 mb-6 animate-slide-up space-y-4">
                    <h3 className="font-semibold text-lg text-surface-900">Tạo văn bản mới</h3>
                    <div>
                        <label className="block text-sm font-medium text-surface-700 mb-1">Tiêu đề *</label>
                        <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="input-field" required placeholder="VD: Quyết định bổ nhiệm..." />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-surface-700 mb-1">Nội dung</label>
                        <textarea value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} className="input-field" rows={6} placeholder="Soạn nội dung văn bản..." />
                    </div>
                    <div className="flex gap-2">
                        <button type="submit" disabled={submitting} className="btn-primary text-sm">{submitting ? 'Đang tạo...' : 'Tạo văn bản'}</button>
                        <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary text-sm">Hủy</button>
                    </div>
                </form>
            )}

            <div className="flex gap-1.5 overflow-x-auto pb-3 mb-4">
                {tabs.map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${activeTab === tab.key ? 'bg-brand-50 text-brand-600' : 'bg-white/50 text-surface-500'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map(i => <div key={i} className="glass-card p-4"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-4 w-1/3 mt-2" /></div>)}
                </div>
            ) : documents.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                        </svg>
                    </div>
                    <h3 className="font-semibold text-surface-700 mb-1">Chưa có văn bản</h3>
                    <p className="text-sm text-surface-500">Tạo văn bản đầu tiên</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {documents.map(doc => {
                        const cfg = statusConfig[doc.status];
                        return (
                            <div key={doc.id} className="glass-card p-4 touch-item">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-semibold text-surface-900 text-sm">{doc.title}</h4>
                                        <p className="text-xs text-surface-500 mt-1">
                                            {doc.template?.name && `${doc.template.name} • `}
                                            {new Date(doc.updatedAt).toLocaleDateString('vi-VN')}
                                        </p>
                                    </div>
                                    <span className={`text-[10px] font-medium px-2 py-1 rounded-lg flex-shrink-0 ${cfg?.color || ''}`}>
                                        {cfg?.label || doc.status}
                                    </span>
                                </div>
                                {cfg?.next && cfg.next.length > 0 && (
                                    <div className="mt-3 flex gap-2">
                                        {cfg.next.map(n => (
                                            <button
                                                key={n.status}
                                                onClick={() => updateStatus(doc.id, n.status)}
                                                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${n.status === 'REJECTED' ? 'bg-red-50 text-red-600' :
                                                        n.status === 'APPROVED' || n.status === 'ISSUED' ? 'bg-emerald-50 text-emerald-600' :
                                                            'bg-brand-50 text-brand-600'
                                                    }`}
                                            >
                                                {n.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
