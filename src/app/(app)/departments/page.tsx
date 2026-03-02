'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';

type Department = {
    id: string;
    name: string;
    memberCount: number;
    members: { id: string; displayName: string; email: string; role: string; avatarUrl: string | null }[];
};

const ROLE_LABELS: Record<string, string> = {
    ORG_ADMIN: 'Quản trị viên',
    MANAGER: 'Quản lý',
    LEGAL_HR: 'Pháp chế/HC',
    EMPLOYEE: 'Nhân viên',
};

const ROLE_COLORS: Record<string, string> = {
    ORG_ADMIN: 'bg-purple-100 text-purple-700',
    MANAGER: 'bg-blue-100 text-blue-700',
    LEGAL_HR: 'bg-amber-100 text-amber-700',
    EMPLOYEE: 'bg-surface-100 text-surface-600',
};

export default function DepartmentsPage() {
    const authFetch = useAuthFetch();
    const router = useRouter();
    const [departments, setDepartments] = useState<Department[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedDept, setSelectedDept] = useState<Department | null>(null);
    const [deptMembers, setDeptMembers] = useState<any[]>([]);
    const [loadingMembers, setLoadingMembers] = useState(false);

    const load = useCallback(async () => {
        const res = await authFetch('/api/departments');
        if (res.ok) {
            const d = await res.json();
            setDepartments(d.data || []);
        }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    const openDept = async (dept: Department) => {
        setSelectedDept(dept);
        setLoadingMembers(true);
        const res = await authFetch(`/api/departments/${dept.id}`);
        if (res.ok) {
            const d = await res.json();
            setDeptMembers(d.data?.members || []);
        }
        setLoadingMembers(false);
    };

    if (loading) return (
        <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center animate-pulse mx-auto mb-3 shadow-xl">
                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
                    </svg>
                </div>
                <p className="text-sm text-surface-500">Đang tải phòng ban...</p>
            </div>
        </div>
    );

    return (
        <div className="flex-1 overflow-y-auto scrollbar-thin">
            <div className="p-4 max-w-2xl mx-auto">
                {/* Header */}
                <div className="mb-4">
                    <h1 className="text-lg font-bold text-surface-900">Phòng ban</h1>
                    <p className="text-xs text-surface-500 mt-0.5">Xem nhân viên theo phòng ban</p>
                </div>

                {/* Department list */}
                <div className="space-y-3">
                    {departments.length === 0 ? (
                        <div className="glass-card p-8 text-center">
                            <p className="text-sm text-surface-500">Chưa có phòng ban nào</p>
                        </div>
                    ) : departments.map((dept, i) => (
                        <button
                            key={dept.id}
                            onClick={() => openDept(dept)}
                            className="w-full glass-card p-4 text-left hover:shadow-lg transition-all animate-list-in"
                            style={{ animationDelay: `${i * 40}ms` }}
                        >
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center text-white font-bold text-sm shadow-sm">
                                        {dept.name.charAt(0).toUpperCase()}
                                    </span>
                                    <div>
                                        <h3 className="text-sm font-bold text-surface-800">{dept.name}</h3>
                                        <span className="text-[10px] text-surface-400">{dept.memberCount} thành viên</span>
                                    </div>
                                </div>
                                <svg className="w-4 h-4 text-surface-300" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                                </svg>
                            </div>
                            {/* Member previews */}
                            <div className="flex -space-x-2">
                                {dept.members.slice(0, 5).map(m => (
                                    <div key={m.id} className="w-7 h-7 rounded-full bg-gradient-to-br from-brand-400 to-purple-500 flex items-center justify-center text-white text-[9px] font-bold border-2 border-white dark:border-slate-900" title={m.displayName}>
                                        {m.displayName?.charAt(0)?.toUpperCase() || '?'}
                                    </div>
                                ))}
                                {dept.memberCount > 5 && (
                                    <div className="w-7 h-7 rounded-full bg-surface-200 dark:bg-slate-700 flex items-center justify-center text-[9px] font-bold text-surface-500 border-2 border-white dark:border-slate-900">
                                        +{dept.memberCount - 5}
                                    </div>
                                )}
                            </div>
                        </button>
                    ))}
                </div>
            </div>

            {/* Department detail modal */}
            {selectedDept && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setSelectedDept(null)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        {/* Header */}
                        <div className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-5 pt-5 pb-3 border-b border-surface-100 dark:border-slate-800 z-10">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 flex items-center justify-center text-white font-bold shadow-sm">
                                        {selectedDept.name.charAt(0).toUpperCase()}
                                    </span>
                                    <div>
                                        <h2 className="text-base font-bold text-surface-900">{selectedDept.name}</h2>
                                        <span className="text-xs text-surface-500">{selectedDept.memberCount} thành viên</span>
                                    </div>
                                </div>
                                <button onClick={() => setSelectedDept(null)} className="btn-ghost p-1.5 text-surface-400">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
                                </button>
                            </div>
                        </div>

                        {/* Members */}
                        <div className="p-4">
                            {loadingMembers ? (
                                <div className="text-center py-8 text-sm text-surface-400">Đang tải...</div>
                            ) : (
                                <div className="space-y-2">
                                    {deptMembers.map((member, i) => (
                                        <div key={member.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-50/80 dark:bg-slate-800/50 hover:bg-surface-100 dark:hover:bg-slate-800 transition-all animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-purple-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                                                {member.displayName?.charAt(0)?.toUpperCase() || '?'}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <h4 className="text-sm font-semibold text-surface-800 truncate">{member.displayName}</h4>
                                                <p className="text-[10px] text-surface-400 truncate">{member.email}</p>
                                            </div>
                                            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${ROLE_COLORS[member.role] || 'bg-surface-100 text-surface-500'}`}>
                                                {ROLE_LABELS[member.role] || member.role}
                                            </span>
                                            <button onClick={() => router.push('/inbox')} className="btn-ghost p-1.5 text-surface-400 hover:text-brand-500" title="Nhắn tin">
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                                                </svg>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
