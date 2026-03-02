'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface DocumentItem {
    id: string;
    title: string;
    status: string;
    version: number;
    createdAt: string;
    updatedAt: string;
    template: { id: string; name: string; category: string } | null;
    createdBy: { id: string; displayName: string };
}

export default function DocsPage() {
    const authFetch = useAuthFetch();
    const [documents, setDocuments] = useState<DocumentItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('');

    const loadDocuments = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/legal/documents?limit=50${activeTab ? `&status=${activeTab}` : ''}`;
            const res = await authFetch(url);
            if (res.ok) {
                const data = await res.json();
                setDocuments(data.data?.items || []);
            }
        } catch (err) {
            console.error('Failed to load documents:', err);
        } finally {
            setLoading(false);
        }
    }, [authFetch, activeTab]);

    useEffect(() => { loadDocuments(); }, [activeTab]); // eslint-disable-line

    const statusConfig: Record<string, { label: string; color: string }> = {
        DRAFT: { label: 'Nháp', color: 'bg-surface-100 text-surface-600' },
        REVIEW: { label: 'Đang duyệt', color: 'bg-amber-50 text-amber-600' },
        APPROVED: { label: 'Đã duyệt', color: 'bg-blue-50 text-blue-600' },
        ISSUED: { label: 'Đã ban hành', color: 'bg-emerald-50 text-emerald-600' },
        REJECTED: { label: 'Từ chối', color: 'bg-red-50 text-red-600' },
    };

    const tabs = [
        { key: '', label: 'Tất cả' },
        { key: 'ISSUED', label: 'Đã ban hành' },
        { key: 'REVIEW', label: 'Đang duyệt' },
        { key: 'DRAFT', label: 'Nháp' },
    ];

    return (
        <div className="h-full flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-surface-200/50">
                <h2 className="text-lg sm:text-xl font-bold text-surface-900">Văn bản</h2>
                <p className="text-xs text-surface-500 mt-0.5">Văn bản pháp lý & lịch sử</p>
            </div>

            <div className="flex gap-1 px-4 py-3 border-b border-surface-200/50 overflow-x-auto">
                {tabs.map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${activeTab === tab.key ? 'bg-brand-50 text-brand-600' : 'text-surface-500 hover:bg-surface-100'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
                {loading ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="glass-card p-4 space-y-2">
                                <div className="skeleton h-5 w-2/3" />
                                <div className="skeleton h-4 w-1/3" />
                            </div>
                        ))}
                    </div>
                ) : documents.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center px-8">
                        <div className="w-20 h-20 rounded-3xl bg-brand-50 flex items-center justify-center mb-4">
                            <svg className="w-10 h-10 text-brand-400" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                            </svg>
                        </div>
                        <h3 className="text-base font-semibold text-surface-700 mb-1">Chưa có văn bản</h3>
                        <p className="text-sm text-surface-500">Văn bản ban hành sẽ xuất hiện tại đây</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {documents.map(doc => (
                            <div key={doc.id} className="glass-card p-4 hover:shadow-lg transition-all">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-semibold text-surface-900 text-sm">{doc.title}</h4>
                                        <p className="text-xs text-surface-500 mt-1">
                                            {doc.createdBy.displayName} • v{doc.version}
                                            {doc.template && ` • ${doc.template.name}`}
                                        </p>
                                        <p className="text-[11px] text-surface-400 mt-0.5">
                                            {new Date(doc.updatedAt).toLocaleDateString('vi-VN')}
                                        </p>
                                    </div>
                                    <span className={`text-xs font-medium px-2 py-1 rounded-lg ${statusConfig[doc.status]?.color || ''}`}>
                                        {statusConfig[doc.status]?.label || doc.status}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
