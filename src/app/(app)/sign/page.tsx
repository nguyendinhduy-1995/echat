'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface SignatureItem {
    id: string;
    status: string;
    order: number;
    signedAt: string | null;
    createdAt: string;
    document: {
        id: string;
        title: string;
        content: string;
        status: string;
        createdBy: { id: string; displayName: string };
    };
}

export default function SignPage() {
    const authFetch = useAuthFetch();
    const [signatures, setSignatures] = useState<SignatureItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'PENDING' | 'SIGNED' | 'REJECTED'>('PENDING');
    const [selectedSig, setSelectedSig] = useState<SignatureItem | null>(null);
    const [signing, setSigning] = useState(false);

    const loadSignatures = useCallback(async () => {
        setLoading(true);
        try {
            const res = await authFetch(`/api/signatures?status=${activeTab}&limit=50`);
            if (res.ok) {
                const data = await res.json();
                setSignatures(data.data?.items || []);
            }
        } catch (err) {
            console.error('Failed to load signatures:', err);
        } finally {
            setLoading(false);
        }
    }, [authFetch, activeTab]);

    useEffect(() => { loadSignatures(); }, [activeTab]); // eslint-disable-line

    const handleSign = async (id: string, action: 'sign' | 'reject') => {
        setSigning(true);
        try {
            const body: any = { action };
            if (action === 'sign') {
                // Simple signature placeholder — in production this would be a canvas drawing
                body.signatureDataUrl = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="50"><text y="35" font-size="20" fill="%23333">Đã ký điện tử</text></svg>`;
            }

            const res = await authFetch(`/api/signatures/${id}/sign`, {
                method: 'POST',
                body: JSON.stringify(body),
            });

            if (res.ok) {
                setSelectedSig(null);
                loadSignatures();
            }
        } catch (err) {
            console.error('Sign error:', err);
        } finally {
            setSigning(false);
        }
    };

    const tabs = [
        { key: 'PENDING' as const, label: 'Chờ ký', count: 0 },
        { key: 'SIGNED' as const, label: 'Đã ký', count: 0 },
        { key: 'REJECTED' as const, label: 'Từ chối', count: 0 },
    ];

    return (
        <div className="h-full flex flex-col">
            <div className="px-6 py-4 border-b border-surface-200/50">
                <h2 className="text-xl font-bold text-surface-900">Ký tên</h2>
                <p className="text-xs text-surface-500 mt-1">Văn bản cần ký</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 px-4 py-3 border-b border-surface-200/50">
                {tabs.map(tab => (
                    <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === tab.key ? 'bg-brand-50 text-brand-600' : 'text-surface-500 hover:bg-surface-100'
                            }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
                {loading ? (
                    <div className="space-y-3">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="glass-card p-4 space-y-2">
                                <div className="skeleton h-5 w-2/3" />
                                <div className="skeleton h-4 w-1/2" />
                            </div>
                        ))}
                    </div>
                ) : signatures.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center px-8">
                        <div className="w-20 h-20 rounded-3xl bg-emerald-50 flex items-center justify-center mb-4">
                            <svg className="w-10 h-10 text-emerald-400" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                            </svg>
                        </div>
                        <h3 className="text-base font-semibold text-surface-700 mb-1">
                            {activeTab === 'PENDING' ? 'Không có văn bản cần ký' : `Không có văn bản ${activeTab === 'SIGNED' ? 'đã ký' : 'bị từ chối'}`}
                        </h3>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {signatures.map(sig => (
                            <div key={sig.id} className="glass-card p-4 hover:shadow-lg transition-all">
                                <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                        <h4 className="font-semibold text-surface-900 text-sm">{sig.document.title}</h4>
                                        <p className="text-xs text-surface-500 mt-1">
                                            Từ: {sig.document.createdBy.displayName} • #{sig.order + 1}
                                        </p>
                                        {sig.signedAt && (
                                            <p className="text-xs text-surface-400 mt-1">
                                                {new Date(sig.signedAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                            </p>
                                        )}
                                    </div>
                                    <span className={`text-xs font-medium px-2 py-1 rounded-lg ${sig.status === 'PENDING' ? 'bg-amber-50 text-amber-600' :
                                            sig.status === 'SIGNED' ? 'bg-emerald-50 text-emerald-600' :
                                                'bg-red-50 text-red-600'
                                        }`}>
                                        {sig.status === 'PENDING' ? 'Chờ ký' : sig.status === 'SIGNED' ? 'Đã ký' : 'Từ chối'}
                                    </span>
                                </div>

                                {sig.status === 'PENDING' && (
                                    <div className="mt-3 flex gap-2">
                                        <button
                                            onClick={() => handleSign(sig.id, 'sign')}
                                            disabled={signing}
                                            className="btn-primary text-sm !py-2 flex-1"
                                        >
                                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125" />
                                            </svg>
                                            Ký
                                        </button>
                                        <button
                                            onClick={() => handleSign(sig.id, 'reject')}
                                            disabled={signing}
                                            className="btn-danger text-sm !py-2"
                                        >
                                            Từ chối
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
