'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthFetch, useAuth } from '@/contexts/AuthContext';

interface ConversationItem {
    id: string;
    type: 'DM' | 'GROUP';
    title: string | null;
    avatarUrl: string | null;
    memberCount: number;
    isMuted: boolean;
    isPinned?: boolean;
    unreadCount?: number;
    lastMessage: {
        content: string;
        senderName: string;
        senderId: string | null;
        type: string;
        createdAt: string;
    } | null;
    updatedAt: string;
}

interface ContactItem {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    email: string;
    role: string;
    departmentName: string | null;
}

export default function InboxPage() {
    const router = useRouter();
    const authFetch = useAuthFetch();
    const { user } = useAuth();
    const [conversations, setConversations] = useState<ConversationItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [showNewChat, setShowNewChat] = useState(false);
    const [contacts, setContacts] = useState<ContactItem[]>([]);
    const [contactSearch, setContactSearch] = useState('');
    const [loadingContacts, setLoadingContacts] = useState(false);
    const [creatingGroup, setCreatingGroup] = useState(false);
    const [groupTitle, setGroupTitle] = useState('');
    const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
    const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
    const searchInputRef = React.useRef<HTMLInputElement>(null);

    // Ctrl+K to focus search
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
            if (e.key === 'Escape') {
                setShowNewChat(false);
                searchInputRef.current?.blur();
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, []);

    const loadConversations = useCallback(async () => {
        try {
            const res = await authFetch('/api/conversations?limit=50');
            if (res.ok) {
                const data = await res.json();
                setConversations(data.data?.items || []);
            }
        } catch (err) {
            console.error('Failed to load conversations:', err);
        } finally {
            setLoading(false);
        }
    }, [authFetch]);

    // Auto-refresh conversations + online status
    useEffect(() => {
        const fetchOnline = async () => {
            try {
                const res = await authFetch('/api/users/online');
                if (res.ok) {
                    const data = await res.json();
                    const ids = new Set<string>((data.data || []).filter((u: any) => u.isOnline).map((u: any) => u.id));
                    setOnlineUsers(ids);
                }
            } catch { }
        };
        fetchOnline();
        const interval = setInterval(() => { loadConversations(); fetchOnline(); }, 15000);
        return () => clearInterval(interval);
    }, [authFetch, loadConversations]);

    const loadContacts = useCallback(async () => {
        setLoadingContacts(true);
        try {
            const res = await authFetch(`/api/contacts?search=${encodeURIComponent(contactSearch)}`);
            if (res.ok) {
                const data = await res.json();
                setContacts(data.data || []);
            }
        } catch (err) {
            console.error('Failed to load contacts:', err);
        } finally {
            setLoadingContacts(false);
        }
    }, [authFetch, contactSearch]);

    useEffect(() => { loadConversations(); }, []); // eslint-disable-line
    useEffect(() => { if (showNewChat) loadContacts(); }, [showNewChat, contactSearch]); // eslint-disable-line

    // Poll for new conversations
    useEffect(() => {
        const interval = setInterval(loadConversations, 5000);
        return () => clearInterval(interval);
    }, []); // eslint-disable-line

    const startDM = async (contactId: string) => {
        const res = await authFetch('/api/conversations', {
            method: 'POST',
            body: JSON.stringify({ type: 'DM', memberIds: [contactId] }),
        });
        if (res.ok) {
            const data = await res.json();
            setShowNewChat(false);
            router.push(`/c/${data.data.id}`);
        }
    };

    const createGroup = async () => {
        if (!groupTitle.trim() || selectedMembers.length === 0) return;
        const res = await authFetch('/api/conversations', {
            method: 'POST',
            body: JSON.stringify({ type: 'GROUP', title: groupTitle, memberIds: selectedMembers }),
        });
        if (res.ok) {
            const data = await res.json();
            setShowNewChat(false);
            setCreatingGroup(false);
            setGroupTitle('');
            setSelectedMembers([]);
            router.push(`/c/${data.data.id}`);
        }
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return 'vừa xong';
        if (mins < 60) return `${mins} phút`;
        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours} giờ`;
        const days = Math.floor(hours / 24);
        if (days < 7) return `${days} ngày`;
        return date.toLocaleDateString('vi-VN');
    };

    const filteredConversations = conversations.filter(c => {
        if (!search) return true;
        const s = search.toLowerCase();
        return (c.title?.toLowerCase().includes(s)) ||
            (c.lastMessage?.content?.toLowerCase().includes(s));
    });

    return (
        <div className="h-full flex flex-col">
            {/* Header */}
            <div className="px-4 py-3 border-b border-surface-200/50 flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-bold text-surface-900">Tin nhắn</h2>
                    <p className="text-xs text-surface-500">{conversations.length} cuộc trò chuyện</p>
                </div>
                <button onClick={() => setShowNewChat(!showNewChat)} className="btn-primary !px-4 !py-2 text-sm">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    Mới
                </button>
            </div>

            {/* Search — Prominent */}
            <div className="px-4 py-3 sticky top-0 z-10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-lg">
                <div className="relative group overflow-hidden rounded-2xl">
                    <svg width={18} height={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400 group-focus-within:text-brand-500 transition-colors pointer-events-none" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                    </svg>
                    <input
                        ref={searchInputRef}
                        type="text"
                        value={search}
                        onChange={e => setSearch(e.target.value)}
                        placeholder="Tìm cuộc trò chuyện..."
                        className="input-field pl-10 !py-2.5 text-sm !rounded-2xl !bg-surface-100/80 dark:!bg-slate-800/80 focus:!bg-white dark:focus:!bg-slate-800 !border-transparent focus:!border-brand-300 shadow-sm focus:shadow-md transition-all"
                    />
                    {!search && (
                        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-surface-200/60 text-surface-400 text-[10px] font-medium rounded-md">
                            Ctrl+K
                        </kbd>
                    )}
                    {search && (
                        <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600 transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
                        </button>
                    )}
                </div>
            </div>

            {/* New chat panel */}
            {showNewChat && (
                <div className="border-b border-surface-200/50 bg-brand-50/30 animate-slide-up">
                    <div className="px-4 py-3 flex items-center justify-between">
                        <h3 className="font-semibold text-sm text-surface-700">
                            {creatingGroup ? 'Tạo nhóm chat' : 'Tin nhắn mới'}
                        </h3>
                        <div className="flex gap-2">
                            {!creatingGroup && (
                                <button onClick={() => setCreatingGroup(true)} className="text-xs text-brand-600 hover:text-brand-700 font-medium">
                                    Tạo nhóm
                                </button>
                            )}
                            <button onClick={() => { setShowNewChat(false); setCreatingGroup(false); }} className="text-xs text-surface-400 hover:text-surface-600">
                                ✕
                            </button>
                        </div>
                    </div>

                    {creatingGroup && (
                        <div className="px-4 pb-2 space-y-2">
                            <input
                                value={groupTitle}
                                onChange={e => setGroupTitle(e.target.value)}
                                placeholder="Tên nhóm..."
                                className="input-field !py-2 text-sm"
                            />
                            {selectedMembers.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                    {selectedMembers.map(id => {
                                        const c = contacts.find(co => co.id === id);
                                        return (
                                            <span key={id} className="badge-primary flex items-center gap-1 !px-2 !py-1">
                                                {c?.displayName || id}
                                                <button onClick={() => setSelectedMembers(selectedMembers.filter(m => m !== id))} className="hover:text-red-500">×</button>
                                            </span>
                                        );
                                    })}
                                </div>
                            )}
                            <button onClick={createGroup} disabled={!groupTitle.trim() || selectedMembers.length === 0} className="btn-primary w-full !py-2 text-sm">
                                Tạo nhóm ({selectedMembers.length} thành viên)
                            </button>
                        </div>
                    )}

                    <div className="px-4 pb-2">
                        <input
                            value={contactSearch}
                            onChange={e => setContactSearch(e.target.value)}
                            placeholder="Tìm đồng nghiệp..."
                            className="input-field !py-2 text-sm"
                        />
                    </div>
                    <div className="max-h-48 overflow-y-auto scrollbar-thin">
                        {loadingContacts ? (
                            <div className="px-4 py-3 space-y-2">
                                {[1, 2, 3].map(i => <div key={i} className="skeleton h-10 rounded-lg" />)}
                            </div>
                        ) : contacts.length === 0 ? (
                            <div className="px-4 py-3 text-sm text-surface-500 text-center">Không tìm thấy</div>
                        ) : (
                            contacts.map(contact => (
                                <button
                                    key={contact.id}
                                    onClick={() => {
                                        if (creatingGroup) {
                                            if (selectedMembers.includes(contact.id)) {
                                                setSelectedMembers(selectedMembers.filter(m => m !== contact.id));
                                            } else {
                                                setSelectedMembers([...selectedMembers, contact.id]);
                                            }
                                        } else {
                                            startDM(contact.id);
                                        }
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-brand-50/50 transition-colors"
                                >
                                    <div className="avatar avatar-sm text-xs">
                                        {contact.displayName.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="flex-1 text-left min-w-0">
                                        <p className="text-sm font-medium text-surface-800 truncate">{contact.displayName}</p>
                                        <p className="text-xs text-surface-500 truncate">{contact.departmentName || contact.email}</p>
                                    </div>
                                    {creatingGroup && selectedMembers.includes(contact.id) && (
                                        <svg className="w-5 h-5 text-brand-500" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                                        </svg>
                                    )}
                                </button>
                            ))
                        )}
                    </div>
                </div>
            )}

            {/* Conversation list */}
            <div className="flex-1 overflow-y-auto scrollbar-thin">
                {loading ? (
                    <div className="p-4 space-y-3">
                        {[1, 2, 3, 4, 5].map(i => (
                            <div key={i} className="flex items-center gap-3 p-3">
                                <div className="skeleton w-12 h-12 rounded-full" />
                                <div className="flex-1 space-y-2">
                                    <div className="skeleton h-4 w-1/3" />
                                    <div className="skeleton h-3 w-2/3" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : filteredConversations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center px-8 py-12">
                        <div className="w-20 h-20 rounded-3xl bg-brand-50 flex items-center justify-center mb-4">
                            <svg className="w-10 h-10 text-brand-400" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                            </svg>
                        </div>
                        <h3 className="text-base font-semibold text-surface-700 mb-1">
                            {search ? 'Không tìm thấy' : 'Chưa có cuộc trò chuyện'}
                        </h3>
                        <p className="text-sm text-surface-500 mb-4">
                            {search ? 'Thử tìm kiếm khác' : 'Nhấn "Mới" để bắt đầu trò chuyện'}
                        </p>
                    </div>
                ) : (
                    filteredConversations.map(conv => (
                        <div key={conv.id} className="relative overflow-hidden border-b border-surface-100/50">
                            {/* Swipe action backgrounds */}
                            <div className="absolute inset-y-0 left-0 w-20 bg-brand-500 flex items-center justify-center text-white text-xs font-bold">
                                Ghim
                            </div>
                            <div className="absolute inset-y-0 right-0 w-20 bg-red-500 flex items-center justify-center text-white text-xs font-bold">
                                Ẩn
                            </div>
                            <div
                                className="relative bg-white dark:bg-slate-900"
                                style={{ transition: 'transform 0.2s ease-out' }}
                                onTouchStart={(e) => {
                                    const el = e.currentTarget;
                                    const startX = e.touches[0].clientX;
                                    const onMove = (ev: TouchEvent) => {
                                        const dx = ev.touches[0].clientX - startX;
                                        const clamp = Math.max(-80, Math.min(80, dx));
                                        el.style.transform = `translateX(${clamp}px)`;
                                        el.style.transition = 'none';
                                    };
                                    const onEnd = async (ev: TouchEvent) => {
                                        const dx = ev.changedTouches[0].clientX - startX;
                                        el.style.transition = 'transform 0.2s ease-out';
                                        el.style.transform = 'translateX(0)';
                                        if (dx > 80) {
                                            // Swipe right → Pin
                                            await authFetch(`/api/conversations/${conv.id}/pin`, { method: 'POST' });
                                            loadConversations();
                                        } else if (dx < -80) {
                                            // Swipe left → Archive
                                            await authFetch(`/api/conversations/${conv.id}/archive`, { method: 'POST' });
                                            loadConversations();
                                        }
                                        document.removeEventListener('touchmove', onMove);
                                        document.removeEventListener('touchend', onEnd);
                                    };
                                    document.addEventListener('touchmove', onMove);
                                    document.addEventListener('touchend', onEnd);
                                }}
                            >
                                <button
                                    onClick={() => router.push(`/c/${conv.id}`)}
                                    className="animate-list-in w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-50/80 transition-all duration-150 active:bg-surface-100"
                                >
                                    {/* Avatar */}
                                    <div className="relative flex-shrink-0">
                                        <div className={`avatar avatar-lg text-sm ${conv.type === 'GROUP' ? 'bg-gradient-to-br from-emerald-400 to-teal-500' : ''
                                            }`}>
                                            {conv.type === 'GROUP' ? (
                                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
                                                </svg>
                                            ) : (
                                                conv.title?.charAt(0)?.toUpperCase() || '?'
                                            )}
                                        </div>
                                        {/* Online indicator for DM */}
                                        {conv.type === 'DM' && conv.lastMessage?.senderId && onlineUsers.has(conv.lastMessage.senderId !== user?.id ? conv.lastMessage.senderId : '') && (
                                            <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-400 border-2 border-white rounded-full animate-pulse" />
                                        )}
                                    </div>

                                    {/* Content */}
                                    <div className="flex-1 min-w-0 text-left">
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-semibold text-sm text-surface-900 truncate">
                                                {conv.title || 'Cuộc trò chuyện'}
                                            </h4>
                                            {conv.lastMessage && (
                                                <span className="text-[10px] text-surface-400 flex-shrink-0">
                                                    {formatTime(conv.lastMessage.createdAt)}
                                                </span>
                                            )}
                                        </div>
                                        {conv.lastMessage ? (
                                            <p className="text-xs text-surface-500 truncate mt-0.5">
                                                {conv.lastMessage.senderId === user?.id ? 'Bạn: ' : `${conv.lastMessage.senderName}: `}
                                                {conv.lastMessage.content}
                                            </p>
                                        ) : (
                                            <p className="text-xs text-surface-400 italic mt-0.5">Chưa có tin nhắn</p>
                                        )}
                                    </div>

                                    {/* Badges */}
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                        {conv.isPinned && (
                                            <svg className="w-3.5 h-3.5 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
                                                <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                                            </svg>
                                        )}
                                        {conv.isMuted && (
                                            <svg className="w-3.5 h-3.5 text-surface-300" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75 19.5 12m0 0 2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6 4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
                                            </svg>
                                        )}
                                        {(conv.unreadCount || 0) > 0 && (
                                            <span className="min-w-[18px] h-[18px] rounded-full bg-brand-500 text-white text-[10px] font-bold flex items-center justify-center px-1 shadow-sm shadow-brand-500/30 badge-shine">
                                                {conv.unreadCount! > 99 ? '99+' : conv.unreadCount}
                                            </span>
                                        )}
                                    </div>
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
