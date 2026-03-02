'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface Department {
    id: string;
    name: string;
    description: string | null;
    memberCount: number;
    createdAt: string;
}

export default function AdminDepartmentsPage() {
    const authFetch = useAuthFetch();
    const [departments, setDepartments] = useState<Department[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [newName, setNewName] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const deleteDepartment = async (id: string) => {
        if (!confirm('Bạn chắc chắn muốn xóa phòng ban này?')) return;
        const res = await authFetch(`/api/admin/departments/${id}`, { method: 'DELETE' });
        if (res.ok) loadDepartments();
    };

    const loadDepartments = useCallback(async () => {
        setLoading(true);
        try {
            const res = await authFetch('/api/admin/departments');
            if (res.ok) {
                const data = await res.json();
                setDepartments(data.data || []);
            }
        } catch (err) {
            console.error('Failed to load departments:', err);
        } finally {
            setLoading(false);
        }
    }, [authFetch]);

    useEffect(() => {
        loadDepartments();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) return;
        setSubmitting(true);

        try {
            const res = await authFetch('/api/admin/departments', {
                method: 'POST',
                body: JSON.stringify({ name: newName.trim(), description: newDesc.trim() || null }),
            });

            if (res.ok) {
                setNewName('');
                setNewDesc('');
                setShowCreate(false);
                loadDepartments();
            }
        } catch (err) {
            console.error('Failed to create department:', err);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Phòng ban</h2>
                    <p className="text-sm text-surface-500 mt-1">{departments.length} phòng ban</p>
                </div>
                <button onClick={() => setShowCreate(!showCreate)} className="btn-primary">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    Thêm phòng ban
                </button>
            </div>

            {showCreate && (
                <form onSubmit={handleCreate} className="glass-card p-6 mb-6 animate-slide-up">
                    <h3 className="text-lg font-semibold mb-4">Tạo phòng ban mới</h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Tên phòng ban *</label>
                            <input
                                value={newName}
                                onChange={e => setNewName(e.target.value)}
                                className="input-field"
                                placeholder="VD: Phòng Kỹ thuật"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Mô tả</label>
                            <input
                                value={newDesc}
                                onChange={e => setNewDesc(e.target.value)}
                                className="input-field"
                                placeholder="Mô tả phòng ban (tuỳ chọn)"
                            />
                        </div>
                        <div className="flex gap-2">
                            <button type="submit" disabled={submitting} className="btn-primary">
                                {submitting ? 'Đang tạo...' : 'Tạo'}
                            </button>
                            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">
                                Hủy
                            </button>
                        </div>
                    </div>
                </form>
            )}

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(6)].map((_, i) => (
                        <div key={i} className="glass-card p-6 space-y-3">
                            <div className="skeleton h-5 w-2/3" />
                            <div className="skeleton h-4 w-1/2" />
                            <div className="skeleton h-3 w-1/3" />
                        </div>
                    ))}
                </div>
            ) : departments.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <p className="text-surface-500">Chưa có phòng ban nào</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {departments.map(dept => (
                        <div key={dept.id} className="glass-card p-6 hover:shadow-xl transition-all">
                            <div className="flex items-start justify-between mb-3">
                                <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center">
                                    <svg className="w-5 h-5 text-brand-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                                    </svg>
                                </div>
                                <button onClick={() => deleteDepartment(dept.id)} className="btn-ghost p-1 text-surface-400 hover:text-red-500 transition-colors" title="Xóa">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                                    </svg>
                                </button>
                            </div>
                            <h3 className="font-semibold text-surface-900 mb-1">{dept.name}</h3>
                            {dept.description && (
                                <p className="text-sm text-surface-500 mb-3">{dept.description}</p>
                            )}
                            <div className="flex items-center gap-2 text-xs text-surface-500">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 0 0 2.625.372 9.337 9.337 0 0 0 4.121-.952 4.125 4.125 0 0 0-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 0 1 8.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0 1 11.964-3.07M12 6.375a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0Zm8.25 2.25a2.625 2.625 0 1 1-5.25 0 2.625 2.625 0 0 1 5.25 0Z" />
                                </svg>
                                {dept.memberCount} thành viên
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
