'use client';

import React, { useState, useEffect } from 'react';
import { useAuth, useAuthFetch } from '@/contexts/AuthContext';

export default function SettingsPage() {
    const { user, logout } = useAuth();
    const authFetch = useAuthFetch();
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [showAbout, setShowAbout] = useState(false);
    const [notifEnabled, setNotifEnabled] = useState(true);
    const [notifSound, setNotifSound] = useState(true);
    const [darkMode, setDarkMode] = useState(false);
    const [editingProfile, setEditingProfile] = useState(false);
    const [profileForm, setProfileForm] = useState({ displayName: '', phone: '' });
    const [profileSaving, setProfileSaving] = useState(false);
    const [pwForm, setPwForm] = useState({ oldPassword: '', newPassword: '', confirm: '' });
    const [pwError, setPwError] = useState('');
    const [pwSuccess, setPwSuccess] = useState(false);
    const [pwSubmitting, setPwSubmitting] = useState(false);

    // Load preferences from localStorage
    useEffect(() => {
        const savedDark = localStorage.getItem('echat-dark-mode');
        const savedSound = localStorage.getItem('echat-notif-sound');
        const savedNotif = localStorage.getItem('echat-notif-enabled');
        if (savedDark !== null) {
            const isDark = savedDark === 'true';
            setDarkMode(isDark);
            document.documentElement.classList.toggle('dark', isDark);
        } else if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
            setDarkMode(true);
            document.documentElement.classList.add('dark');
        }
        if (savedSound !== null) setNotifSound(savedSound === 'true');
        if (savedNotif !== null) setNotifEnabled(savedNotif === 'true');
    }, []);

    const toggleDarkMode = () => {
        const next = !darkMode;
        setDarkMode(next);
        localStorage.setItem('echat-dark-mode', String(next));
        document.documentElement.classList.toggle('dark', next);
    };

    const toggleNotifSound = () => {
        const next = !notifSound;
        setNotifSound(next);
        localStorage.setItem('echat-notif-sound', String(next));
    };

    const toggleNotif = () => {
        const next = !notifEnabled;
        setNotifEnabled(next);
        localStorage.setItem('echat-notif-enabled', String(next));
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setPwError('');
        setPwSuccess(false);

        if (pwForm.newPassword.length < 8) {
            setPwError('Mật khẩu mới phải có ít nhất 8 ký tự');
            return;
        }
        if (pwForm.newPassword !== pwForm.confirm) {
            setPwError('Mật khẩu xác nhận không khớp');
            return;
        }

        setPwSubmitting(true);
        try {
            const res = await authFetch('/api/auth/change-password', {
                method: 'POST',
                body: JSON.stringify({
                    oldPassword: pwForm.oldPassword,
                    newPassword: pwForm.newPassword,
                }),
            });

            if (res.ok) {
                setPwSuccess(true);
                setPwForm({ oldPassword: '', newPassword: '', confirm: '' });
                setTimeout(() => { setShowChangePassword(false); setPwSuccess(false); }, 2000);
            } else {
                const data = await res.json();
                setPwError(data.error || 'Không thể đổi mật khẩu');
            }
        } catch (err: any) {
            setPwError('Lỗi kết nối');
        } finally {
            setPwSubmitting(false);
        }
    };

    const roleLabels: Record<string, string> = {
        ORG_ADMIN: 'Quản trị viên',
        MANAGER: 'Quản lý',
        LEGAL_HR: 'Pháp chế/HC',
        EMPLOYEE: 'Nhân viên',
    };

    return (
        <div className="h-full overflow-y-auto scrollbar-thin">
            <div className="px-6 py-5 border-b border-surface-200/50">
                <h2 className="text-xl font-bold text-surface-900">Cài đặt</h2>
            </div>

            <div className="p-4 space-y-4 max-w-lg mx-auto page-enter">
                {/* Profile card */}
                <div className="glass-card p-6 glass-shine">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="avatar avatar-xl text-xl online-pulse">
                            {user?.displayName?.charAt(0)?.toUpperCase() || 'U'}
                        </div>
                        <div className="flex-1">
                            {editingProfile ? (
                                <div className="space-y-2 animate-fade-in">
                                    <input value={profileForm.displayName} onChange={e => setProfileForm({ ...profileForm, displayName: e.target.value })} className="input-field !py-1.5 text-sm font-bold" placeholder="Tên hiển thị" />
                                    <input value={profileForm.phone} onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })} className="input-field !py-1.5 text-sm" placeholder="Số điện thoại" />
                                    <div className="flex gap-2">
                                        <button onClick={async () => {
                                            setProfileSaving(true);
                                            const res = await authFetch('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(profileForm) });
                                            setProfileSaving(false);
                                            if (res.ok) { setEditingProfile(false); window.location.reload(); }
                                        }} disabled={profileSaving} className="btn-primary !py-1.5 !px-3 text-xs">{profileSaving ? 'Đang lưu...' : 'Lưu'}</button>
                                        <button onClick={() => setEditingProfile(false)} className="btn-ghost text-xs">Hủy</button>
                                    </div>
                                </div>
                            ) : (
                                <div onClick={() => { setEditingProfile(true); setProfileForm({ displayName: user?.displayName || '', phone: user?.phone || '' }); }} className="cursor-pointer group">
                                    <h3 className="text-lg font-bold text-surface-900 group-hover:text-brand-600 transition-colors">
                                        {user?.displayName}
                                        <svg className="w-3.5 h-3.5 inline ml-1.5 text-surface-400 group-hover:text-brand-500 transition-colors" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                                        </svg>
                                    </h3>
                                    <p className="text-sm text-surface-500">{user?.email}</p>
                                    <div className="mt-1">
                                        <span className="badge-primary badge-shine">{roleLabels[user?.role || ''] || user?.role?.replace('_', ' ')}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between py-2 border-b border-surface-100">
                            <span className="text-sm text-surface-600">Công ty</span>
                            <span className="text-sm font-medium text-surface-900">{user?.workspace?.name}</span>
                        </div>
                        {user?.departmentName && (
                            <div className="flex items-center justify-between py-2 border-b border-surface-100">
                                <span className="text-sm text-surface-600">Phòng ban</span>
                                <span className="text-sm font-medium text-surface-900">{user.departmentName}</span>
                            </div>
                        )}
                        {user?.phone && (
                            <div className="flex items-center justify-between py-2 border-b border-surface-100">
                                <span className="text-sm text-surface-600">Điện thoại</span>
                                <span className="text-sm font-medium text-surface-900">{user.phone}</span>
                            </div>
                        )}
                    </div>
                </div>

                {/* Options */}
                <div className="glass-card overflow-hidden">
                    <button
                        onClick={() => setShowChangePassword(!showChangePassword)}
                        className="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-surface-50 transition-colors border-b border-surface-100"
                    >
                        <svg className="w-5 h-5 text-surface-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                        </svg>
                        <span className="text-sm font-medium text-surface-700">Đổi mật khẩu</span>
                        <svg className={`w-4 h-4 ml-auto text-surface-400 transition-transform ${showChangePassword ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                        </svg>
                    </button>

                    {/* Change password form */}
                    {showChangePassword && (
                        <form onSubmit={handleChangePassword} className="p-5 border-b border-surface-100 bg-surface-50/30 animate-slide-up space-y-3">
                            {pwError && (
                                <div className="p-2.5 rounded-lg bg-red-50 text-red-600 text-xs">{pwError}</div>
                            )}
                            {pwSuccess && (
                                <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600 text-xs">Đổi mật khẩu thành công!</div>
                            )}
                            <div>
                                <label className="block text-xs font-medium text-surface-600 mb-1">Mật khẩu cũ</label>
                                <input type="password" value={pwForm.oldPassword} onChange={e => setPwForm({ ...pwForm, oldPassword: e.target.value })} className="input-field !py-2 text-sm" required />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-surface-600 mb-1">Mật khẩu mới</label>
                                <input type="password" value={pwForm.newPassword} onChange={e => setPwForm({ ...pwForm, newPassword: e.target.value })} className="input-field !py-2 text-sm" minLength={8} required />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-surface-600 mb-1">Xác nhận mật khẩu mới</label>
                                <input type="password" value={pwForm.confirm} onChange={e => setPwForm({ ...pwForm, confirm: e.target.value })} className="input-field !py-2 text-sm" required />
                            </div>
                            <button type="submit" disabled={pwSubmitting} className="btn-primary text-sm w-full !py-2.5">
                                {pwSubmitting ? 'Đang đổi...' : 'Đổi mật khẩu'}
                            </button>
                        </form>
                    )}

                    <button
                        onClick={toggleNotif}
                        className="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-surface-50 transition-colors border-b border-surface-100"
                    >
                        <svg className="w-5 h-5 text-surface-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0" />
                        </svg>
                        <span className="text-sm font-medium text-surface-700">Thông báo</span>
                        <div className={`ml-auto w-12 h-7 ${notifEnabled ? 'bg-brand-500' : 'bg-surface-300'} rounded-full relative cursor-pointer transition-colors`}>
                            <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all ${notifEnabled ? 'right-0.5' : 'left-0.5'}`} />
                        </div>
                    </button>

                    <button
                        onClick={toggleNotifSound}
                        className="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-surface-50 transition-colors border-b border-surface-100"
                    >
                        <svg className="w-5 h-5 text-surface-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
                        </svg>
                        <span className="text-sm font-medium text-surface-700">Âm thanh thông báo</span>
                        <div className={`ml-auto w-12 h-7 ${notifSound ? 'bg-brand-500' : 'bg-surface-300'} rounded-full relative cursor-pointer transition-colors`}>
                            <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all ${notifSound ? 'right-0.5' : 'left-0.5'}`} />
                        </div>
                    </button>

                    <button
                        onClick={toggleDarkMode}
                        className="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-surface-50 transition-colors border-b border-surface-100"
                    >
                        <svg className="w-5 h-5 text-surface-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
                        </svg>
                        <span className="text-sm font-medium text-surface-700">Chế độ tối</span>
                        <div className={`ml-auto w-12 h-7 ${darkMode ? 'bg-brand-500' : 'bg-surface-300'} rounded-full relative cursor-pointer transition-colors`}>
                            <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all ${darkMode ? 'right-0.5' : 'left-0.5'}`} />
                        </div>
                    </button>

                    <button
                        onClick={() => setShowAbout(!showAbout)}
                        className="w-full flex items-center gap-3 px-6 py-4 text-left hover:bg-surface-50 transition-colors"
                    >
                        <svg className="w-5 h-5 text-surface-500" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                        </svg>
                        <span className="text-sm font-medium text-surface-700">Về eChat</span>
                        <svg className={`w-4 h-4 ml-auto text-surface-400 transition-transform ${showAbout ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                        </svg>
                    </button>

                    {showAbout && (
                        <div className="p-5 bg-surface-50/30 animate-slide-up space-y-3">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-lg shadow-brand-500/20">
                                    <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                                    </svg>
                                </div>
                                <div>
                                    <h4 className="font-bold text-surface-900">eChat</h4>
                                    <p className="text-xs text-surface-500">Phiên bản 0.1.0</p>
                                </div>
                            </div>
                            <p className="text-xs text-surface-600 leading-relaxed">
                                Nền tảng nhắn tin nội bộ doanh nghiệp với các tính năng:
                            </p>
                            <ul className="text-xs text-surface-500 space-y-1">
                                <li>Chat 1-1 & nhóm với auto-polling</li>
                                <li>Emoji reactions & 130+ emoji picker</li>
                                <li>Sửa & chuyển tiếp tin nhắn</li>
                                <li>Mention thành viên</li>
                                <li>Dịch tin nhắn AI</li>
                                <li>Profile Card popup</li>
                                <li>Swipe actions trên inbox</li>
                                <li>Ghim & lưu trữ cuộc trò chuyện</li>
                                <li>Xuất lịch sử chat</li>
                                <li>Xem trước ảnh trong chat</li>
                                <li>Dark mode hoàn chỉnh</li>
                                <li>Trợ lý AI với Knowledge Base</li>
                                <li>Quản lý văn bản pháp lý</li>
                                <li>Ký số điện tử</li>
                                <li>PWA — cài đặt như app</li>
                            </ul>
                            <p className="text-[10px] text-surface-400">eChat v2.0.0 • Next.js 15 • Prisma • PostgreSQL</p>
                        </div>
                    )}
                </div>

                {/* Logout */}
                <button
                    onClick={logout}
                    className="w-full btn-danger !rounded-xl"
                >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 9V5.25A2.25 2.25 0 0 1 10.5 3h6a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-6a2.25 2.25 0 0 1-2.25-2.25V15m-3 0-3-3m0 0 3-3m-3 3H15" />
                    </svg>
                    Đăng xuất
                </button>

                <p className="text-center text-xs text-surface-400 py-4">
                    eChat v0.1.0 • © {new Date().getFullYear()}
                </p>
            </div>
        </div>
    );
}
