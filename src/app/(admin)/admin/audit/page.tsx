'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface AuditEntry {
    id: string;
    action: string;
    entityType: string;
    entityId: string | null;
    meta: any;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: string;
    actor: { id: string; displayName: string } | null;
}

export default function AdminAuditPage() {
    const authFetch = useAuthFetch();
    const [logs, setLogs] = useState<AuditEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');

    const loadLogs = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/admin/audit?limit=50${filter ? `&entityType=${filter}` : ''}`;
            const res = await authFetch(url);
            if (res.ok) {
                const data = await res.json();
                setLogs(data.data?.items || []);
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [authFetch, filter]);

    useEffect(() => { loadLogs(); }, [filter]); // eslint-disable-line

    const actionLabels: Record<string, string> = {
        'user.create': 'Tạo nhân viên',
        'user.update': 'Cập nhật nhân viên',
        'user.delete': 'Xóa nhân viên',
        'user.lock': 'Khóa tài khoản',
        'user.reset_password': 'Đặt lại mật khẩu',
        'user.import': 'Nhập CSV',
        'department.create': 'Tạo phòng ban',
        'department.update': 'Cập nhật phòng ban',
        'department.delete': 'Xóa phòng ban',
        'knowledge.upload': 'Tải tài liệu',
        'knowledge.delete': 'Xóa tài liệu',
        'legal_template.create': 'Tạo mẫu văn bản',
        'legal_document.create': 'Tạo văn bản',
        'legal_document.draft': 'Chuyển về nháp',
        'legal_document.in_review': 'Gửi duyệt',
        'legal_document.approved': 'Duyệt văn bản',
        'legal_document.rejected': 'Từ chối văn bản',
        'legal_document.issued': 'Ban hành văn bản',
        'signature.sign': 'Ký tên',
        'signature.decline': 'Từ chối ký',
        'conversation.create': 'Tạo cuộc trò chuyện',
    };

    const filters = [
        { key: '', label: 'Tất cả' },
        { key: 'User', label: 'Nhân viên' },
        { key: 'Department', label: 'Phòng ban' },
        { key: 'KnowledgeDoc', label: 'Tài liệu' },
        { key: 'LegalDocument', label: 'Văn bản' },
        { key: 'Signature', label: 'Ký tên' },
    ];

    return (
        <div className="p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Nhật ký hệ thống</h2>
                    <p className="text-sm text-surface-500 mt-1">Theo dõi mọi thao tác trong hệ thống</p>
                </div>
                <button onClick={loadLogs} className="btn-secondary text-sm !py-2 self-start">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182" />
                    </svg>
                    Làm mới
                </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-3 mb-4">
                {filters.map(f => (
                    <button
                        key={f.key}
                        onClick={() => setFilter(f.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${filter === f.key ? 'bg-brand-50 text-brand-600' : 'bg-white/50 text-surface-500'
                            }`}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            {loading ? (
                <div className="space-y-2">
                    {[1, 2, 3, 4, 5].map(i => <div key={i} className="glass-card p-4"><div className="skeleton h-5 w-3/4" /><div className="skeleton h-4 w-1/2 mt-2" /></div>)}
                </div>
            ) : logs.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <p className="text-surface-500">Chưa có nhật ký nào</p>
                </div>
            ) : (
                <div className="space-y-2">
                    {logs.map(log => (
                        <div key={log.id} className="glass-card p-4 touch-item">
                            <div className="flex items-start gap-3">
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-surface-800">
                                        {actionLabels[log.action] || log.action}
                                    </p>
                                    <p className="text-xs text-surface-500 mt-1">
                                        {log.actor?.displayName || 'Hệ thống'} • {log.entityType}
                                        {log.entityId && ` #${log.entityId.substring(0, 8)}`}
                                    </p>
                                    {log.ipAddress && (
                                        <p className="text-[10px] text-surface-400 mt-0.5">IP: {log.ipAddress}</p>
                                    )}
                                </div>
                                <span className="text-[11px] text-surface-400 whitespace-nowrap flex-shrink-0">
                                    {new Date(log.createdAt).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
