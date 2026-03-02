'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';
import { useToast } from '@/components/Toast';

interface UserItem {
    id: string;
    email: string;
    displayName: string;
    phone: string | null;
    status: string;
    role: string;
    departmentName: string | null;
    createdAt: string;
}

export default function AdminUsersPage() {
    const authFetch = useAuthFetch();
    const [users, setUsers] = useState<UserItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [actionMenu, setActionMenu] = useState<string | null>(null);
    const { toast } = useToast();

    const loadUsers = useCallback(async () => {
        setLoading(true);
        try {
            const res = await authFetch(`/api/admin/users?search=${encodeURIComponent(search)}&limit=50`);
            if (res.ok) {
                const data = await res.json();
                setUsers(data.data?.items || []);
            }
        } catch (err) {
            console.error('Failed to load users:', err);
        } finally {
            setLoading(false);
        }
    }, [authFetch, search]);

    useEffect(() => {
        loadUsers();
    }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

    const roleColors: Record<string, string> = {
        ORG_ADMIN: 'badge-danger',
        MANAGER: 'badge-warning',
        LEGAL_HR: 'badge-primary',
        EMPLOYEE: 'badge-success',
    };

    const statusLabels: Record<string, string> = {
        ACTIVE: 'Hoạt động',
        LOCKED: 'Đã khóa',
        DELETED: 'Đã xóa',
    };

    const lockUser = async (userId: string, currentStatus: string) => {
        const newStatus = currentStatus === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
        const res = await authFetch(`/api/admin/users/${userId}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: newStatus }),
        });
        if (res.ok) { loadUsers(); setActionMenu(null); }
    };

    const resetPassword = async (userId: string) => {
        const res = await authFetch(`/api/admin/users/${userId}/reset-password`, { method: 'POST' });
        if (res.ok) {
            const data = await res.json();
            alert(`Đã đặt lại mật khẩu!\nMật khẩu mới: ${data.data?.tempPassword || '(xem email)'}`);
            setActionMenu(null);
        } else {
            toast('Không thể đặt lại mật khẩu', 'error');
        }
    };

    const deleteUser = async (userId: string) => {
        if (!confirm('Bạn chắc chắn muốn xóa nhân viên này?')) return;
        const res = await authFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
        if (res.ok) { loadUsers(); setActionMenu(null); }
    };

    const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        try {
            const res = await authFetch('/api/admin/users/import', {
                method: 'POST',
                body: JSON.stringify({ csvData: text }),
            });
            if (res.ok) {
                const data = await res.json();
                toast(`Đã nhập ${data.data?.imported || 0} nhân viên`);
                loadUsers();
            } else {
                const data = await res.json();
                toast(`Lỗi: ${data.error || 'Không thể nhập CSV'}`, 'error');
            }
        } catch (err) { toast('Lỗi kết nối', 'error'); }
        e.target.value = '';
    };

    return (
        <div className="p-4 sm:p-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Quản lý nhân viên</h2>
                    <p className="text-sm text-surface-500 mt-1">{users.length} thành viên</p>
                </div>
                <div className="flex gap-2">
                    <label className="btn-secondary text-sm cursor-pointer">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                        </svg>
                        Nhập CSV
                        <input type="file" accept=".csv" onChange={handleCSVImport} className="hidden" />
                    </label>
                    <button onClick={() => setShowCreate(!showCreate)} className="btn-primary">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                        </svg>
                        Thêm
                    </button>
                </div>
            </div>

            {/* Search */}
            <div className="mb-6">
                <div className="relative max-w-md">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                    </svg>
                    <input
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Tìm theo tên hoặc email..."
                        className="input-field pl-10"
                    />
                </div>
            </div>

            {/* Create user form */}
            {showCreate && <CreateUserForm onCreated={() => { setShowCreate(false); loadUsers(); }} authFetch={authFetch} />}

            {/* Table */}
            <div className="glass-card overflow-hidden">
                {loading ? (
                    <div className="p-8 space-y-4">
                        {[...Array(5)].map((_, i) => (
                            <div key={i} className="flex items-center gap-4">
                                <div className="skeleton w-10 h-10 rounded-full" />
                                <div className="flex-1 space-y-2">
                                    <div className="skeleton h-4 w-1/3" />
                                    <div className="skeleton h-3 w-1/4" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : users.length === 0 ? (
                    <div className="p-8 text-center text-surface-500">
                        Chưa có nhân viên nào
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-surface-200/50">
                                    <th className="text-left px-6 py-4 font-semibold text-surface-600">Nhân viên</th>
                                    <th className="text-left px-6 py-4 font-semibold text-surface-600 hidden md:table-cell">Phòng ban</th>
                                    <th className="text-left px-6 py-4 font-semibold text-surface-600">Vai trò</th>
                                    <th className="text-left px-6 py-4 font-semibold text-surface-600 hidden sm:table-cell">Trạng thái</th>
                                    <th className="text-right px-6 py-4 font-semibold text-surface-600">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map(user => (
                                    <tr key={user.id} className="border-b border-surface-100 last:border-0 hover:bg-surface-50/50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="avatar avatar-sm text-xs">
                                                    {user.displayName.charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="font-medium text-surface-900">{user.displayName}</p>
                                                    <p className="text-xs text-surface-500">{user.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 hidden md:table-cell text-surface-600">
                                            {user.departmentName || '—'}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={roleColors[user.role] || 'badge-primary'}>
                                                {{ ORG_ADMIN: 'Quản trị viên', MANAGER: 'Quản lý', LEGAL_HR: 'Pháp chế/HC', EMPLOYEE: 'Nhân viên' }[user.role] || user.role}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 hidden sm:table-cell">
                                            <span className={user.status === 'ACTIVE' ? 'text-emerald-600' : 'text-red-500'}>
                                                {statusLabels[user.status] || user.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="relative inline-block">
                                                <button onClick={() => setActionMenu(actionMenu === user.id ? null : user.id)} className="btn-ghost text-xs p-1.5">
                                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM12.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0ZM18.75 12a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z" />
                                                    </svg>
                                                </button>
                                                {actionMenu === user.id && (
                                                    <div className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl shadow-xl border border-surface-200/50 z-20 animate-scale-in overflow-hidden">
                                                        <button onClick={() => lockUser(user.id, user.status)} className="w-full text-left px-4 py-2.5 text-xs hover:bg-surface-50 flex items-center gap-2 transition-colors">
                                                            {user.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa'}
                                                        </button>
                                                        <button onClick={() => resetPassword(user.id)} className="w-full text-left px-4 py-2.5 text-xs hover:bg-surface-50 flex items-center gap-2 transition-colors">
                                                            Đặt lại mật khẩu
                                                        </button>
                                                        <button onClick={() => deleteUser(user.id)} className="w-full text-left px-4 py-2.5 text-xs hover:bg-red-50 text-red-600 flex items-center gap-2 transition-colors border-t border-surface-100">
                                                            Xóa nhân viên
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

// Create User Form component
function CreateUserForm({ onCreated, authFetch }: { onCreated: () => void; authFetch: any }) {
    const [form, setForm] = useState({
        email: '',
        password: '',
        displayName: '',
        phone: '',
        role: 'EMPLOYEE',
    });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            const res = await authFetch('/api/admin/users', {
                method: 'POST',
                body: JSON.stringify(form),
            });

            if (!res.ok) {
                const data = await res.json();
                setError(data.error || 'Không thể tạo tài khoản');
                return;
            }

            onCreated();
        } catch (err: any) {
            setError(err.message || 'Failed to create user');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="glass-card p-6 mb-6 animate-slide-up">
            <h3 className="text-lg font-semibold text-surface-900 mb-4">Thêm nhân viên mới</h3>
            {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm">
                    {error}
                </div>
            )}
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">Họ tên *</label>
                    <input
                        type="text"
                        value={form.displayName}
                        onChange={e => setForm({ ...form, displayName: e.target.value })}
                        className="input-field"
                        required
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">Email *</label>
                    <input
                        type="email"
                        value={form.email}
                        onChange={e => setForm({ ...form, email: e.target.value })}
                        className="input-field"
                        required
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">Mật khẩu *</label>
                    <input
                        type="password"
                        value={form.password}
                        onChange={e => setForm({ ...form, password: e.target.value })}
                        className="input-field"
                        required
                        minLength={8}
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">Điện thoại</label>
                    <input
                        type="tel"
                        value={form.phone}
                        onChange={e => setForm({ ...form, phone: e.target.value })}
                        className="input-field"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-surface-700 mb-1">Vai trò</label>
                    <select
                        value={form.role}
                        onChange={e => setForm({ ...form, role: e.target.value })}
                        className="input-field"
                    >
                        <option value="EMPLOYEE">Nhân viên</option>
                        <option value="LEGAL_HR">Pháp chế/HC</option>
                        <option value="MANAGER">Quản lý</option>
                        <option value="ORG_ADMIN">Quản trị viên</option>
                    </select>
                </div>
                <div className="flex items-end gap-2">
                    <button type="submit" disabled={submitting} className="btn-primary">
                        {submitting ? 'Đang tạo...' : 'Tạo tài khoản'}
                    </button>
                    <button type="button" onClick={onCreated} className="btn-secondary">
                        Hủy
                    </button>
                </div>
            </form>
        </div>
    );
}
