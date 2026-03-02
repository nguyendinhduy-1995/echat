'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch, useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/Toast';

type ApprovalItem = {
    id: string;
    title: string;
    docNumber: string | null;
    status: string;
    templateName: string | null;
    createdBy?: string;
    lastAction: {
        action: string;
        actorName: string;
        comment: string | null;
        createdAt: string;
    } | null;
    updatedAt: string;
};

const STATUS_MAP: Record<string, { label: string; color: string }> = {
    DRAFT: { label: 'Nháp', color: 'bg-surface-200 text-surface-600' },
    PENDING_REVIEW: { label: 'Chờ duyệt', color: 'bg-amber-100 text-amber-700' },
    APPROVED: { label: 'Đã duyệt', color: 'bg-emerald-100 text-emerald-700' },
    REJECTED: { label: 'Từ chối', color: 'bg-red-100 text-red-700' },
    ISSUED: { label: 'Ban hành', color: 'bg-blue-100 text-blue-700' },
};

const ACTION_MAP: Record<string, string> = {
    SUBMIT_REVIEW: 'Gửi duyệt',
    APPROVE: 'Duyệt',
    REJECT: 'Từ chối',
    ISSUE: 'Ban hành',
};

export default function ApprovalsPage() {
    const authFetch = useAuthFetch();
    const { user } = useAuth();
    const { toast } = useToast();
    const [tab, setTab] = useState<'pending' | 'mine'>('pending');
    const [pending, setPending] = useState<ApprovalItem[]>([]);
    const [mySubmissions, setMySubmissions] = useState<ApprovalItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionModal, setActionModal] = useState<{ item: ApprovalItem; action: string } | null>(null);
    const [comment, setComment] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const load = useCallback(async () => {
        const res = await authFetch('/api/approvals');
        if (res.ok) {
            const d = await res.json();
            setPending(d.data?.pending || []);
            setMySubmissions(d.data?.mySubmissions || []);
        }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    const handleAction = async () => {
        if (!actionModal) return;
        setSubmitting(true);
        const res = await authFetch('/api/approvals', {
            method: 'POST',
            body: JSON.stringify({
                documentId: actionModal.item.id,
                action: actionModal.action,
                comment: comment.trim() || undefined,
            }),
        });
        if (res.ok) {
            toast(`${ACTION_MAP[actionModal.action]} thành công`, 'success');
            setActionModal(null);
            setComment('');
            load();
        } else {
            const err = await res.json();
            toast(err.error || 'Có lỗi xảy ra', 'error');
        }
        setSubmitting(false);
    };

    const timeAgo = (d: string) => {
        const diff = Date.now() - new Date(d).getTime();
        if (diff < 60000) return 'vừa xong';
        if (diff < 3600000) return `${Math.floor(diff / 60000)} phút`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} giờ`;
        return `${Math.floor(diff / 86400000)} ngày`;
    };

    const isAdmin = user?.role === 'ORG_ADMIN' || user?.role === 'MANAGER';

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center animate-pulse mx-auto mb-3 shadow-xl">
                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                </div>
                <p className="text-sm text-surface-500">Đang tải phê duyệt...</p>
            </div>
        </div>
    );

    const items = tab === 'pending' ? pending : mySubmissions;

    return (
        <div className="flex-1 overflow-y-auto scrollbar-thin">
            <div className="p-4 max-w-2xl mx-auto">
                {/* Header */}
                <div className="mb-4">
                    <h1 className="text-lg font-bold text-surface-900">Phê duyệt văn bản</h1>
                    <p className="text-xs text-surface-500 mt-0.5">Quản lý luồng phê duyệt</p>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 bg-surface-100 dark:bg-slate-800 rounded-2xl p-1 mb-4">
                    <button onClick={() => setTab('pending')} className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium transition-all ${tab === 'pending' ? 'bg-white dark:bg-slate-700 shadow-sm text-surface-900' : 'text-surface-500'}`}>
                        Chờ duyệt {pending.length > 0 && <span className="ml-1 bg-amber-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{pending.length}</span>}
                    </button>
                    <button onClick={() => setTab('mine')} className={`flex-1 py-2 px-3 rounded-xl text-xs font-medium transition-all ${tab === 'mine' ? 'bg-white dark:bg-slate-700 shadow-sm text-surface-900' : 'text-surface-500'}`}>
                        Của tôi {mySubmissions.length > 0 && <span className="ml-1 bg-brand-500 text-white text-[9px] px-1.5 py-0.5 rounded-full">{mySubmissions.length}</span>}
                    </button>
                </div>

                {/* List */}
                <div className="space-y-2">
                    {items.length === 0 ? (
                        <div className="glass-card p-8 text-center">
                            <svg className="w-10 h-10 text-surface-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                            </svg>
                            <p className="text-sm text-surface-500">{tab === 'pending' ? 'Không có văn bản chờ duyệt' : 'Bạn chưa gửi văn bản nào'}</p>
                        </div>
                    ) : items.map((item, i) => (
                        <div key={item.id} className="glass-card p-4 animate-list-in" style={{ animationDelay: `${i * 40}ms` }}>
                            <div className="flex items-start justify-between mb-2">
                                <div className="flex-1 min-w-0">
                                    <h3 className="text-sm font-bold text-surface-800 truncate">{item.title}</h3>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        {item.docNumber && <span className="text-[10px] text-surface-400">#{item.docNumber}</span>}
                                        {item.templateName && <span className="text-[10px] text-surface-400">{item.templateName}</span>}
                                        {item.createdBy && <span className="text-[10px] text-surface-400">bởi {item.createdBy}</span>}
                                    </div>
                                </div>
                                <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${STATUS_MAP[item.status]?.color || 'bg-surface-100 text-surface-500'}`}>
                                    {STATUS_MAP[item.status]?.label || item.status}
                                </span>
                            </div>

                            {/* Last action */}
                            {item.lastAction && (
                                <div className="bg-surface-50 dark:bg-slate-800/50 rounded-lg p-2 mb-3 text-[10px]">
                                    <span className="font-semibold text-surface-600">{item.lastAction.actorName}</span>
                                    <span className="text-surface-400"> {ACTION_MAP[item.lastAction.action]?.toLowerCase()}</span>
                                    <span className="text-surface-400"> · {timeAgo(item.lastAction.createdAt)}</span>
                                    {item.lastAction.comment && <p className="text-surface-500 mt-0.5">{item.lastAction.comment}</p>}
                                </div>
                            )}

                            {/* Actions */}
                            {tab === 'pending' && isAdmin && item.status === 'PENDING_REVIEW' && (
                                <div className="flex gap-2">
                                    <button onClick={() => setActionModal({ item, action: 'APPROVE' })} className="btn-primary !py-1.5 !px-3 text-[11px] flex-1">
                                        Duyệt
                                    </button>
                                    <button onClick={() => setActionModal({ item, action: 'REJECT' })} className="bg-red-500 hover:bg-red-600 text-white rounded-xl !py-1.5 !px-3 text-[11px] font-medium transition-colors flex-1">
                                        Từ chối
                                    </button>
                                    <button onClick={() => setActionModal({ item, action: 'ISSUE' })} className="bg-blue-500 hover:bg-blue-600 text-white rounded-xl !py-1.5 !px-3 text-[11px] font-medium transition-colors">
                                        Ban hành
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            {/* Action Modal */}
            {actionModal && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setActionModal(null)}>
                    <div className="glass-card w-full max-w-md sm:mx-4 rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up p-5" onClick={e => e.stopPropagation()}>
                        <h3 className="text-base font-bold text-surface-900 mb-1">
                            {ACTION_MAP[actionModal.action]} văn bản
                        </h3>
                        <p className="text-xs text-surface-500 mb-4 truncate">{actionModal.item.title}</p>

                        <textarea
                            value={comment}
                            onChange={e => setComment(e.target.value)}
                            placeholder="Ghi chú (tùy chọn)..."
                            className="input-field w-full min-h-[80px] text-sm mb-4 resize-none"
                        />

                        <div className="flex gap-2">
                            <button onClick={() => setActionModal(null)} className="btn-ghost flex-1 text-sm">Hủy</button>
                            <button onClick={handleAction} disabled={submitting} className={`flex-1 text-white rounded-xl py-2.5 text-sm font-medium transition-colors ${actionModal.action === 'REJECT' ? 'bg-red-500 hover:bg-red-600' :
                                actionModal.action === 'ISSUE' ? 'bg-blue-500 hover:bg-blue-600' :
                                    'bg-emerald-500 hover:bg-emerald-600'
                                } ${submitting ? 'opacity-50' : ''}`}>
                                {submitting ? 'Đang xử lý...' : ACTION_MAP[actionModal.action]}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
