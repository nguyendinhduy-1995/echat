'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuthFetch, useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/Toast';

interface MessageItem {
    id: string;
    clientMsgId?: string;
    type: string;
    content: string;
    metadata: any;
    isPinned: boolean;
    isStarred: boolean;
    editedAt: string | null;
    createdAt: string;
    sender: { id: string; displayName: string; avatarUrl: string | null } | null;
    replyTo: { id: string; content: string; type: string; senderName: string } | null;
    isMine: boolean;
    receipts?: { status: string }[];
    reactions?: { emoji: string; count: number; myReaction: boolean }[];
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

interface ConversationDetail {
    id: string;
    type: 'DM' | 'GROUP';
    title: string | null;
    avatarUrl: string | null;
    isAnnouncement: boolean;
    isMuted: boolean;
    myRole: string;
    members: {
        userId: string;
        displayName: string;
        avatarUrl: string | null;
        email: string;
        role: string;
    }[];
}

export default function ChatRoomPage() {
    const router = useRouter();
    const params = useParams();
    const conversationId = params.id as string;
    const authFetch = useAuthFetch();
    const { user } = useAuth();
    const { toast } = useToast();

    const [conversation, setConversation] = useState<ConversationDetail | null>(null);
    const [messages, setMessages] = useState<MessageItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(true);
    const [input, setInput] = useState('');
    const [sending, setSending] = useState(false);
    const [replyTo, setReplyTo] = useState<MessageItem | null>(null);
    const [showInfo, setShowInfo] = useState(false);
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<MessageItem[]>([]);
    const [showEmoji, setShowEmoji] = useState(false);
    const [showScrollBtn, setShowScrollBtn] = useState(false);
    const [editingMsg, setEditingMsg] = useState<{ id: string; content: string } | null>(null);
    const [showMention, setShowMention] = useState(false);
    const [mentionFilter, setMentionFilter] = useState('');
    const [forwardMsg, setForwardMsg] = useState<MessageItem | null>(null);
    const [forwardTargets, setForwardTargets] = useState<{ id: string; title: string; type: string }[]>([]);
    const [profileCard, setProfileCard] = useState<{ id: string; displayName: string; email: string; role: string; department: string | null; phone: string | null; avatarUrl: string | null } | null>(null);
    const [translations, setTranslations] = useState<Record<string, string>>({});
    const [typingUsers, setTypingUsers] = useState<string[]>([]);
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);
    const [showGlobalSearch, setShowGlobalSearch] = useState(false);
    const [globalSearchQ, setGlobalSearchQ] = useState('');
    const [globalSearchResults, setGlobalSearchResults] = useState<any[]>([]);
    const [showShortcuts, setShowShortcuts] = useState(false);
    const [isDragOver, setIsDragOver] = useState(false);
    const [bookmarked, setBookmarked] = useState<Set<string>>(new Set());

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const messagesContainerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const firstLoadRef = useRef(true);
    const lastMsgCountRef = useRef(0);
    const loadMoreSentinelRef = useRef<HTMLDivElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);

    // Auto-poll for new messages (lightweight realtime)
    useEffect(() => {
        if (!conversationId || loading) return;
        const interval = setInterval(async () => {
            try {
                const res = await authFetch(`/api/conversations/${conversationId}/messages?limit=1`);
                if (res.ok) {
                    const data = await res.json();
                    const latest = data.data?.[0];
                    if (latest && messages.length > 0 && latest.id !== messages[messages.length - 1]?.id && !latest.isMine) {
                        // New message from others — reload
                        const fullRes = await authFetch(`/api/conversations/${conversationId}/messages?limit=50`);
                        if (fullRes.ok) {
                            const fullData = await fullRes.json();
                            setMessages(fullData.data || []);
                            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
                        }
                    }
                }
            } catch { }
        }, 5000);
        return () => clearInterval(interval);
    }, [conversationId, loading, messages.length]);

    // Translate message
    const translateMsg = async (msgId: string, text: string) => {
        if (translations[msgId]) {
            setTranslations(prev => { const n = { ...prev }; delete n[msgId]; return n; });
            return;
        }
        const res = await authFetch('/api/ai/translate', {
            method: 'POST',
            body: JSON.stringify({ text, targetLang: 'en' }),
        });
        if (res.ok) {
            const data = await res.json();
            setTranslations(prev => ({ ...prev, [msgId]: data.data?.translated || text }));
        }
    };

    // Show profile card
    const showProfile = async (userId: string) => {
        const res = await authFetch(`/api/users/${userId}`);
        if (res.ok) {
            const data = await res.json();
            setProfileCard(data.data);
        }
    };

    // Export chat
    const exportChat = async () => {
        const res = await authFetch(`/api/conversations/${conversationId}/export`);
        if (res.ok) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = `chat-export.txt`; a.click();
            URL.revokeObjectURL(url);
            toast('Đã xuất lịch sử chat!');
        }
    };

    // Typing indicator
    useEffect(() => {
        if (!conversationId || loading) return;
        const interval = setInterval(async () => {
            try {
                const res = await authFetch(`/api/conversations/${conversationId}/typing`);
                if (res.ok) {
                    const data = await res.json();
                    setTypingUsers((data.data || []).map((t: any) => t.displayName));
                }
            } catch { }
        }, 2000);
        return () => clearInterval(interval);
    }, [conversationId, loading]);

    const signalTyping = async () => {
        try {
            await authFetch(`/api/conversations/${conversationId}/typing`, { method: 'POST' });
        } catch { }
    };

    // Voice recording
    const toggleRecording = async () => {
        if (isRecording) {
            mediaRecorderRef.current?.stop();
            setIsRecording(false);
            setRecordingTime(0);
            if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const recorder = new MediaRecorder(stream);
            const chunks: Blob[] = [];
            recorder.ondataavailable = e => chunks.push(e.data);
            recorder.onstop = () => {
                stream.getTracks().forEach(t => t.stop());
                const blob = new Blob(chunks, { type: 'audio/webm' });
                const audioUrl = URL.createObjectURL(blob);
                setInput(prev => prev + ` [Tin nhắn thoại - ${recordingTime}s]`);
                toast('Đã ghi âm xong!');
            };
            recorder.start();
            mediaRecorderRef.current = recorder;
            setIsRecording(true);
            setRecordingTime(0);
            recordingTimerRef.current = setInterval(() => setRecordingTime(t => t + 1), 1000);
        } catch {
            toast('Không thể truy cập microphone', 'error');
        }
    };

    // Infinite scroll
    useEffect(() => {
        if (!loadMoreSentinelRef.current || !hasMore) return;
        const observer = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore && !loadingMore && messages.length > 0) {
                loadMessages(messages[0].id);
            }
        }, { threshold: 0.1 });
        observer.observe(loadMoreSentinelRef.current);
        return () => observer.disconnect();
    }, [hasMore, loadingMore, messages.length]);

    // Global search
    const globalSearch = async (q: string) => {
        setGlobalSearchQ(q);
        if (q.length < 2) { setGlobalSearchResults([]); return; }
        try {
            const res = await authFetch(`/api/messages/search?q=${encodeURIComponent(q)}`);
            if (res.ok) {
                const data = await res.json();
                setGlobalSearchResults(data.data || []);
            }
        } catch { }
    };

    // Keyboard shortcuts
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); setShowGlobalSearch(s => !s); }
            if ((e.metaKey || e.ctrlKey) && e.key === '/') { e.preventDefault(); setShowShortcuts(s => !s); }
            if ((e.metaKey || e.ctrlKey) && e.key === 'e') { e.preventDefault(); setShowEmoji(s => !s); }
            if (e.key === 'Escape') { setShowGlobalSearch(false); setShowShortcuts(false); setShowEmoji(false); setProfileCard(null); setForwardMsg(null); }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, []);

    // Toggle bookmark
    const toggleBookmark = async (msgId: string) => {
        const res = await authFetch(`/api/messages/${msgId}/bookmark`, { method: 'POST' });
        if (res.ok) {
            const data = await res.json();
            setBookmarked(prev => {
                const next = new Set(prev);
                data.data.bookmarked ? next.add(msgId) : next.delete(msgId);
                return next;
            });
            toast(data.data.bookmarked ? 'Đã lưu tin nhắn!' : 'Đã bỏ lưu');
        }
    };

    // Drag-and-drop
    const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragOver(true); };
    const handleDragLeave = () => setIsDragOver(false);
    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragOver(false);
        const files = e.dataTransfer.files;
        if (files.length > 0 && fileInputRef.current) {
            const dt = new DataTransfer();
            for (let i = 0; i < files.length; i++) dt.items.add(files[i]);
            fileInputRef.current.files = dt.files;
            fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }));
        }
    };

    // Load conversation details
    useEffect(() => {
        const load = async () => {
            const res = await authFetch(`/api/conversations/${conversationId}`);
            if (res.ok) {
                const data = await res.json();
                setConversation(data.data);
            } else {
                router.replace('/inbox');
            }
        };
        load();
    }, [conversationId]); // eslint-disable-line

    // Load messages
    const loadMessages = useCallback(async (before?: string) => {
        const isLoadMore = !!before;
        if (isLoadMore) setLoadingMore(true);

        try {
            const url = `/api/conversations/${conversationId}/messages?limit=30${before ? `&before=${before}` : ''}`;
            const res = await authFetch(url);
            if (res.ok) {
                const data = await res.json();
                const newMessages = data.data?.messages || [];
                setHasMore(data.data?.hasMore ?? false);

                if (isLoadMore) {
                    setMessages(prev => [...newMessages, ...prev]);
                } else {
                    setMessages(newMessages);
                }
            }
        } catch (err) {
            console.error('Failed to load messages:', err);
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    }, [conversationId, authFetch]);

    useEffect(() => { loadMessages(); }, [conversationId]); // eslint-disable-line

    // Scroll to bottom on first load and new messages
    useEffect(() => {
        if (firstLoadRef.current && messages.length > 0) {
            messagesEndRef.current?.scrollIntoView();
            firstLoadRef.current = false;
        }
    }, [messages]);

    // Poll for new messages
    useEffect(() => {
        const interval = setInterval(async () => {
            if (messages.length === 0) return;
            const res = await authFetch(`/api/conversations/${conversationId}/messages?limit=10`);
            if (res.ok) {
                const data = await res.json();
                const latestMessages: MessageItem[] = data.data?.messages || [];
                if (latestMessages.length > 0) {
                    const lastKnownId = messages[messages.length - 1]?.id;
                    const newOnes = latestMessages.filter(m => {
                        const lastKnown = messages.find(km => km.id === m.id);
                        return !lastKnown;
                    });
                    if (newOnes.length > 0) {
                        setMessages(prev => [...prev, ...newOnes]);
                        // Auto-scroll if near bottom
                        const container = messagesContainerRef.current;
                        if (container) {
                            const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
                            if (isNearBottom) {
                                setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
                            }
                        }
                    }
                }
            }
        }, 3000);
        return () => clearInterval(interval);
    }, [conversationId, messages]); // eslint-disable-line

    // Send message
    const sendMessage = async () => {
        const text = input.trim();
        if (!text || sending) return;

        const optimisticId = `opt-${Date.now()}`;
        const optimisticMsg: MessageItem = {
            id: optimisticId,
            type: 'TEXT',
            content: text,
            metadata: null,
            isPinned: false,
            isStarred: false,
            editedAt: null,
            createdAt: new Date().toISOString(),
            sender: { id: user?.id || '', displayName: user?.displayName || '', avatarUrl: null },
            replyTo: replyTo ? { id: replyTo.id, content: replyTo.content, type: replyTo.type, senderName: replyTo.sender?.displayName || '' } : null,
            isMine: true,
        };

        setMessages(prev => [...prev, optimisticMsg]);
        setInput('');
        setReplyTo(null);
        setSending(true);

        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

        try {
            const res = await authFetch(`/api/conversations/${conversationId}/messages`, {
                method: 'POST',
                body: JSON.stringify({
                    type: 'TEXT',
                    content: text,
                    replyToId: replyTo?.id,
                    clientMsgId: optimisticId,
                }),
            });

            if (res.ok) {
                const data = await res.json();
                setMessages(prev => prev.map(m => m.id === optimisticId ? { ...data.data, isMine: true } : m));
            }
        } catch (err) {
            console.error('Failed to send:', err);
        } finally {
            setSending(false);
            inputRef.current?.focus();
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    // Date separator helper
    const getDateLabel = (dateStr: string) => {
        const date = new Date(dateStr);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        if (date.toDateString() === today.toDateString()) return 'Hôm nay';
        if (date.toDateString() === yesterday.toDateString()) return 'Hôm qua';
        return date.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' });
    };

    const formatTime = (dateStr: string) => {
        return new Date(dateStr).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    };

    // Group consecutive messages by same sender
    const shouldShowAvatar = (idx: number) => {
        if (idx === messages.length - 1) return true;
        const cur = messages[idx];
        const next = messages[idx + 1];
        return cur.sender?.id !== next.sender?.id || cur.type === 'SYSTEM';
    };

    const shouldShowName = (idx: number) => {
        if (messages[idx].isMine || messages[idx].type === 'SYSTEM') return false;
        if (idx === 0) return true;
        const cur = messages[idx];
        const prev = messages[idx - 1];
        return cur.sender?.id !== prev.sender?.id;
    };

    const shouldShowDateSeparator = (idx: number) => {
        if (idx === 0) return true;
        const cur = new Date(messages[idx].createdAt).toDateString();
        const prev = new Date(messages[idx - 1].createdAt).toDateString();
        return cur !== prev;
    };

    // Message actions
    const togglePin = async (msgId: string, isPinned: boolean) => {
        const res = await authFetch(`/api/messages/${msgId}`, {
            method: 'PATCH',
            body: JSON.stringify({ isPinned: !isPinned }),
        });
        if (res.ok) {
            setMessages(prev => prev.map(m => m.id === msgId ? { ...m, isPinned: !isPinned } : m));
        }
    };

    const toggleStar = async (msgId: string, isStarred: boolean) => {
        const res = await authFetch(`/api/messages/${msgId}`, {
            method: 'PATCH',
            body: JSON.stringify({ isStarred: !isStarred }),
        });
        if (res.ok) {
            setMessages(prev => prev.map(m => m.id === msgId ? { ...m, isStarred: !isStarred } : m));
        }
    };

    const deleteMessage = async (msgId: string) => {
        await authFetch(`/api/messages/${msgId}`, { method: 'DELETE' });
        setMessages(prev => prev.filter(m => m.id !== msgId));
    };

    // Emoji Reaction
    const toggleReaction = async (msgId: string, emoji: string) => {
        const res = await authFetch(`/api/messages/${msgId}/react`, {
            method: 'POST',
            body: JSON.stringify({ emoji }),
        });
        if (res.ok) {
            setMessages(prev => prev.map(m => {
                if (m.id !== msgId) return m;
                const reactions = [...(m.reactions || [])];
                const idx = reactions.findIndex(r => r.emoji === emoji);
                if (idx >= 0) {
                    if (reactions[idx].myReaction) {
                        reactions[idx] = { ...reactions[idx], count: reactions[idx].count - 1, myReaction: false };
                        if (reactions[idx].count <= 0) reactions.splice(idx, 1);
                    } else {
                        reactions[idx] = { ...reactions[idx], count: reactions[idx].count + 1, myReaction: true };
                    }
                } else {
                    reactions.push({ emoji, count: 1, myReaction: true });
                }
                return { ...m, reactions };
            }));
        }
    };

    // Edit Message
    const submitEdit = async () => {
        if (!editingMsg || !editingMsg.content.trim()) return;
        const res = await authFetch(`/api/messages/${editingMsg.id}/edit`, {
            method: 'PATCH',
            body: JSON.stringify({ content: editingMsg.content }),
        });
        if (res.ok) {
            setMessages(prev => prev.map(m =>
                m.id === editingMsg.id ? { ...m, content: editingMsg.content, editedAt: new Date().toISOString() } : m
            ));
            setEditingMsg(null);
            toast('Đã sửa tin nhắn');
        } else {
            const data = await res.json();
            toast(data.error || 'Không thể sửa', 'error');
        }
    };
    const searchMessages = async () => {
        if (!searchQuery.trim()) return;
        try {
            const res = await authFetch(`/api/search/messages?q=${encodeURIComponent(searchQuery)}&conversationId=${conversationId}`);
            if (res.ok) {
                const data = await res.json();
                setSearchResults(data.data?.items || []);
            }
        } catch (err) { console.error(err); }
    };

    if (loading || !conversation) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center animate-pulse-soft shadow-lg shadow-brand-500/20">
                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                    </svg>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col" onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>
            {/* Header */}
            <div className="px-4 py-3 border-b border-surface-200/50 flex items-center gap-3 bg-white/80 backdrop-blur-md">
                <button onClick={() => router.push('/inbox')} className="btn-ghost p-2 -ml-2 lg:hidden">
                    <svg className="w-5 h-5 text-surface-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                    </svg>
                </button>
                <div className={`avatar avatar-md text-sm flex-shrink-0 ${conversation.type === 'GROUP' ? 'bg-gradient-to-br from-emerald-400 to-teal-500' : ''
                    }`}>
                    {conversation.type === 'GROUP' ? (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
                        </svg>
                    ) : (
                        conversation.title?.charAt(0)?.toUpperCase() || '?'
                    )}
                </div>
                <div className="flex-1 min-w-0" onClick={() => setShowInfo(!showInfo)}>
                    <h3 className="font-semibold text-surface-900 text-sm truncate cursor-pointer hover:text-brand-600 transition-colors">
                        {conversation.title || 'Cuộc trò chuyện'}
                    </h3>
                    <p className="text-[11px] text-surface-500">
                        {conversation.type === 'GROUP' ? `${conversation.members.length} thành viên` : 'Đang hoạt động'}
                    </p>
                </div>
                <div className="flex items-center gap-1">
                    <button onClick={() => { setShowSearch(!showSearch); setShowInfo(false); }} className={`btn-ghost p-2 ${showSearch ? 'text-brand-500' : 'text-surface-500'}`}>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                        </svg>
                    </button>
                    <button onClick={() => { setShowInfo(!showInfo); setShowSearch(false); }} className={`btn-ghost p-2 ${showInfo ? 'text-brand-500' : 'text-surface-500'}`}>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Search panel */}
            {showSearch && (
                <div className="border-b border-surface-200/50 bg-surface-50/50 animate-slide-up p-3">
                    <div className="flex gap-2">
                        <input
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && searchMessages()}
                            placeholder="Tìm tin nhắn..."
                            className="input-field !py-2 text-sm flex-1"
                            autoFocus
                        />
                        <button onClick={searchMessages} className="btn-primary !py-2 !px-3 text-sm">Tìm</button>
                    </div>
                    {searchResults.length > 0 && (
                        <div className="mt-2 max-h-48 overflow-y-auto scrollbar-thin space-y-1">
                            {searchResults.map(r => (
                                <div key={r.id} className="p-2 rounded-lg bg-white text-xs hover:bg-brand-50 cursor-pointer transition-colors">
                                    <span className="font-medium text-surface-700">{r.sender?.displayName}</span>
                                    <span className="text-surface-400 ml-1">{formatTime(r.createdAt)}</span>
                                    <p className="text-surface-600 truncate mt-0.5">{r.content}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Members panel */}
            {showInfo && (
                <div className="border-b border-surface-200/50 bg-surface-50/50 animate-slide-up max-h-80 overflow-y-auto scrollbar-thin">
                    <div className="p-4">
                        {/* Mute toggle */}
                        <button
                            onClick={async () => {
                                await authFetch(`/api/conversations/${conversationId}/mute`, { method: 'POST' });
                                setConversation(prev => prev ? { ...prev, isMuted: !prev.isMuted } : prev);
                            }}
                            className="w-full flex items-center gap-3 py-2.5 mb-3 text-sm text-surface-600 hover:text-surface-800 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                {conversation.isMuted ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.25 9.75 19.5 12m0 0 2.25 2.25M19.5 12l2.25-2.25M19.5 12l-2.25 2.25m-10.5-6 4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 0 1 0 12.728M16.463 8.288a5.25 5.25 0 0 1 0 7.424M6.75 8.25l4.72-4.72a.75.75 0 0 1 1.28.53v15.88a.75.75 0 0 1-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.009 9.009 0 0 1 2.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75Z" />
                                )}
                            </svg>
                            {conversation.isMuted ? 'Bật thông báo' : 'Tắt thông báo'}
                        </button>

                        {/* Quick actions */}
                        <div className="grid grid-cols-3 gap-2 mb-4">
                            <button onClick={exportChat} className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-brand-50 hover:bg-brand-100 transition-colors">
                                <svg className="w-4 h-4 text-brand-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                                </svg>
                                <span className="text-[10px] font-medium text-brand-700">Xuất chat</span>
                            </button>
                            <button
                                onClick={async () => {
                                    await authFetch(`/api/conversations/${conversationId}/pin`, { method: 'POST' });
                                    toast('Đã cập nhật ghim!');
                                }}
                                className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 transition-colors"
                            >
                                <svg className="w-4 h-4 text-amber-600" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                                </svg>
                                <span className="text-[10px] font-medium text-amber-700">Ghim</span>
                            </button>
                            <button
                                onClick={async () => {
                                    await authFetch(`/api/conversations/${conversationId}/archive`, { method: 'POST' });
                                    toast('Đã lưu trữ!');
                                    router.push('/inbox');
                                }}
                                className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-surface-100 hover:bg-surface-200 transition-colors"
                            >
                                <svg className="w-4 h-4 text-surface-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="m20.25 7.5-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z" />
                                </svg>
                                <span className="text-[10px] font-medium text-surface-600">Lưu trữ</span>
                            </button>
                        </div>

                        <h4 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-3">
                            Thành viên ({conversation.members.length})
                        </h4>
                        <div className="space-y-2">
                            {conversation.members.map((m, i) => (
                                <div key={m.userId} className="flex items-center gap-3 animate-list-in" style={{ animationDelay: `${i * 40}ms` }}>
                                    <div className="avatar avatar-sm text-xs online-pulse">{m.displayName.charAt(0).toUpperCase()}</div>
                                    <div className="flex-1 min-w-0">
                                        <span className="text-sm font-medium text-surface-800 truncate block">
                                            {m.displayName} {m.userId === user?.id && '(Bạn)'}
                                        </span>
                                        <span className="text-xs text-surface-500">{m.email}</span>
                                    </div>
                                    {m.role !== 'MEMBER' && (
                                        <span className="badge-primary badge-shine text-[10px]">{{ ADMIN: 'Quản trị', OWNER: 'Chủ nhóm' }[m.role] || m.role}</span>
                                    )}
                                    {conversation.type === 'GROUP' && (conversation.myRole === 'OWNER' || conversation.myRole === 'ADMIN') && m.userId !== user?.id && (
                                        <button
                                            onClick={async () => {
                                                if (!confirm(`Xóa ${m.displayName} khỏi nhóm?`)) return;
                                                await authFetch(`/api/conversations/${conversationId}/members/${m.userId}`, { method: 'DELETE' });
                                                setConversation(prev => prev ? { ...prev, members: prev.members.filter(x => x.userId !== m.userId) } : prev);
                                            }}
                                            className="p-1 rounded text-surface-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                                            title="Xóa khỏi nhóm"
                                        >
                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Leave group */}
                        {conversation.type === 'GROUP' && (
                            <button
                                onClick={async () => {
                                    if (!confirm('Bạn muốn rời nhóm này?')) return;
                                    await authFetch(`/api/conversations/${conversationId}/leave`, { method: 'POST' });
                                    router.push('/inbox');
                                }}
                                className="w-full mt-4 py-2.5 text-xs text-red-500 hover:bg-red-50 rounded-xl transition-colors font-medium"
                            >
                                Rời nhóm
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Messages */}
            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto scrollbar-thin px-4 py-2 relative"
                onScroll={(e) => {
                    const el = e.currentTarget;
                    setShowScrollBtn(el.scrollHeight - el.scrollTop - el.clientHeight > 200);
                }}
            >
                {/* Scroll to bottom FAB */}
                {showScrollBtn && (
                    <button
                        onClick={() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })}
                        className="sticky top-2 left-1/2 -translate-x-1/2 z-10 w-8 h-8 rounded-full bg-white/90 shadow-lg border border-surface-200/50 flex items-center justify-center text-surface-500 hover:text-brand-500 transition-colors animate-scale-in"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5 12 21m0 0-7.5-7.5M12 21V3" />
                        </svg>
                    </button>
                )}
                {/* Infinite scroll sentinel */}
                {hasMore && (
                    <div ref={loadMoreSentinelRef} className="text-center py-2">
                        {loadingMore && <span className="text-xs text-surface-400">Đang tải...</span>}
                    </div>
                )}

                {messages.map((msg, idx) => (
                    <React.Fragment key={msg.id}>
                        {/* Date separator */}
                        {shouldShowDateSeparator(idx) && (
                            <div className="flex items-center gap-3 py-3">
                                <div className="flex-1 h-px bg-surface-200/50" />
                                <span className="text-[10px] text-surface-400 font-medium">{getDateLabel(msg.createdAt)}</span>
                                <div className="flex-1 h-px bg-surface-200/50" />
                            </div>
                        )}

                        {/* System message */}
                        {msg.type === 'SYSTEM' ? (
                            <div className="text-center py-1.5">
                                <span className="text-[11px] text-surface-400 bg-surface-100/60 px-3 py-1 rounded-full">
                                    {msg.content}
                                </span>
                            </div>
                        ) : (
                            /* Chat bubble */
                            <div className={`flex gap-2 mb-1 ${msg.isMine ? 'justify-end animate-msg-right' : 'justify-start animate-msg-left'} ${shouldShowAvatar(idx) ? 'mb-3' : ''}`}>
                                {/* Avatar (other) */}
                                {!msg.isMine && (
                                    <div className="w-8 flex-shrink-0">
                                        {shouldShowAvatar(idx) ? (
                                            <button onClick={() => msg.sender?.id && showProfile(msg.sender.id)} className="avatar avatar-sm text-[10px] cursor-pointer hover:ring-2 hover:ring-brand-300 transition-all">
                                                {msg.sender?.displayName?.charAt(0)?.toUpperCase() || '?'}
                                            </button>
                                        ) : null}
                                    </div>
                                )}

                                <div className={`max-w-[75%] ${msg.isMine ? 'items-end' : 'items-start'} flex flex-col`}>
                                    {/* Sender name (group) */}
                                    {shouldShowName(idx) && conversation.type === 'GROUP' && (
                                        <span className="text-[10px] text-surface-500 font-medium mb-0.5 ml-1">
                                            {msg.sender?.displayName}
                                        </span>
                                    )}

                                    {/* Reply preview */}
                                    {msg.replyTo && (
                                        <div className={`text-[10px] px-2.5 py-1 mb-0.5 rounded-t-xl border-l-2 ${msg.isMine ? 'bg-brand-400/20 border-brand-400 text-brand-100' : 'bg-surface-100 border-surface-300 text-surface-500'
                                            }`}>
                                            <span className="font-semibold">{msg.replyTo.senderName}</span>: {msg.replyTo.content?.substring(0, 60)}
                                        </div>
                                    )}

                                    {/* Forwarded indicator */}
                                    {msg.metadata?.forwarded && (
                                        <div className={`text-[10px] px-2.5 py-1 mb-0.5 flex items-center gap-1 ${msg.isMine ? 'text-white/50' : 'text-surface-400'}`}>
                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8.689c0-.864.933-1.406 1.683-.977l7.108 4.061a1.125 1.125 0 0 1 0 1.954l-7.108 4.061A1.125 1.125 0 0 1 3 16.811V8.69ZM12.75 8.689c0-.864.933-1.406 1.683-.977l7.108 4.061a1.125 1.125 0 0 1 0 1.954l-7.108 4.061a1.125 1.125 0 0 1-1.683-.977V8.69Z" />
                                            </svg>
                                            Chuyển tiếp từ {msg.metadata.originalSender}
                                        </div>
                                    )}

                                    {/* Bubble */}
                                    <div
                                        className={`group relative px-3.5 py-2 text-sm leading-relaxed ${msg.isMine
                                            ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-2xl rounded-br-md shadow-sm shadow-brand-500/20'
                                            : 'bg-white border border-surface-200/60 text-surface-800 rounded-2xl rounded-bl-md shadow-sm'
                                            }`}
                                    >
                                        {/* Image preview */}
                                        {(msg.metadata?.fileUrl && /\.(jpg|jpeg|png|gif|webp)$/i.test(msg.metadata.fileUrl)) && (
                                            <div className="mb-2 -mx-1 -mt-0.5">
                                                <img
                                                    src={msg.metadata.fileUrl}
                                                    alt={msg.metadata.fileName || 'Image'}
                                                    className="rounded-xl max-w-full max-h-64 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                                                    onClick={() => window.open(msg.metadata.fileUrl, '_blank')}
                                                />
                                            </div>
                                        )}
                                        {/* Inline image detection from URLs in content */}
                                        {/https?:\/\/\S+\.(jpg|jpeg|png|gif|webp)/i.test(msg.content) && (
                                            <div className="mb-2 -mx-1 -mt-0.5">
                                                <img
                                                    src={msg.content.match(/https?:\/\/\S+\.(jpg|jpeg|png|gif|webp)/i)?.[0] || ''}
                                                    alt="Image"
                                                    className="rounded-xl max-w-full max-h-64 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                                                    onClick={() => window.open(msg.content.match(/https?:\/\/\S+\.(jpg|jpeg|png|gif|webp)/i)?.[0], '_blank')}
                                                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                                />
                                            </div>
                                        )}
                                        {editingMsg?.id === msg.id ? (
                                            <div className="flex gap-1">
                                                <input
                                                    className="flex-1 text-sm px-2 py-1 rounded bg-white/90 text-surface-800 border border-surface-300 outline-none"
                                                    value={editingMsg.content}
                                                    onChange={e => setEditingMsg({ ...editingMsg, content: e.target.value })}
                                                    onKeyDown={e => { if (e.key === 'Enter') submitEdit(); if (e.key === 'Escape') setEditingMsg(null); }}
                                                    autoFocus
                                                />
                                                <button onClick={submitEdit} className="text-xs text-brand-500 font-semibold">Lưu</button>
                                                <button onClick={() => setEditingMsg(null)} className="text-xs text-surface-400">Hủy</button>
                                            </div>
                                        ) : (
                                            <p className="whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{
                                                __html: msg.content
                                                    // Highlight @mentions
                                                    .replace(/@(\S+)/g, '<span class="text-brand-300 font-semibold cursor-pointer">@$1</span>')
                                                    // Linkify URLs
                                                    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" class="underline hover:opacity-80">$1</a>')
                                            }} />
                                        )}

                                        <div className={`flex items-center gap-1.5 mt-1 ${msg.isMine ? 'justify-end' : 'justify-start'}`}>
                                            <span className={`text-[10px] ${msg.isMine ? 'text-white/60' : 'text-surface-400'}`}>
                                                {formatTime(msg.createdAt)}
                                            </span>
                                            {msg.editedAt && (
                                                <span className={`text-[10px] ${msg.isMine ? 'text-white/40' : 'text-surface-300'}`}>
                                                    (đã sửa)
                                                </span>
                                            )}
                                            {msg.isPinned && (
                                                <svg className={`w-3 h-3 ${msg.isMine ? 'text-white/60' : 'text-amber-400'}`} fill="currentColor" viewBox="0 0 24 24">
                                                    <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                                                </svg>
                                            )}
                                            {msg.isMine && !msg.id.startsWith('opt-') && (
                                                <span className={`text-[10px] ${msg.isMine ? 'text-white/50' : 'text-surface-300'}`} title="Đã gửi">✓✓</span>
                                            )}
                                            {msg.isMine && msg.id.startsWith('opt-') && (
                                                <svg className="w-3 h-3 text-white/40 animate-spin" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                                                </svg>
                                            )}
                                        </div>

                                        {/* Action buttons (hover) */}
                                        <div className={`absolute top-0 ${msg.isMine ? 'left-0 -translate-x-full' : 'right-0 translate-x-full'} 
                      opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 px-1`}>
                                            <button
                                                onClick={() => { setReplyTo(msg); inputRef.current?.focus(); }}
                                                className="p-1 rounded text-surface-400 hover:text-brand-500 hover:bg-surface-100 transition-colors"
                                                title="Trả lời"
                                            >
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={async () => {
                                                    setForwardMsg(msg);
                                                    const res = await authFetch('/api/conversations');
                                                    if (res.ok) {
                                                        const data = await res.json();
                                                        setForwardTargets((data.data || []).filter((c: any) => c.id !== conversationId));
                                                    }
                                                }}
                                                className="p-1 rounded text-surface-400 hover:text-green-500 hover:bg-surface-100 transition-colors"
                                                title="Chuyển tiếp"
                                            >
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186 9.566-5.314m-9.566 7.5 9.566 5.314m0 0a2.25 2.25 0 1 0 3.935 2.186 2.25 2.25 0 0 0-3.935-2.186Zm0-12.814a2.25 2.25 0 1 0 3.933-2.185 2.25 2.25 0 0 0-3.933 2.185Z" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => togglePin(msg.id, msg.isPinned)}
                                                className={`p-1 rounded hover:bg-surface-100 transition-colors ${msg.isPinned ? 'text-amber-500' : 'text-surface-400 hover:text-amber-500'}`}
                                                title={msg.isPinned ? 'Bỏ ghim' : 'Ghim'}
                                            >
                                                <svg className="w-3.5 h-3.5" fill={msg.isPinned ? 'currentColor' : 'none'} viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                    <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.2v6h1.6v-6H18v-2l-2-2z" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => toggleStar(msg.id, msg.isStarred)}
                                                className={`p-1 rounded hover:bg-surface-100 transition-colors ${msg.isStarred ? 'text-yellow-500' : 'text-surface-400 hover:text-yellow-500'}`}
                                                title={msg.isStarred ? 'Bỏ đánh dấu' : 'Đánh dấu'}
                                            >
                                                <svg className="w-3.5 h-3.5" fill={msg.isStarred ? 'currentColor' : 'none'} viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
                                                </svg>
                                            </button>
                                            <button
                                                onClick={() => translateMsg(msg.id, msg.content)}
                                                className={`p-1 rounded hover:bg-surface-100 transition-colors ${translations[msg.id] ? 'text-emerald-500' : 'text-surface-400 hover:text-emerald-500'}`}
                                                title={translations[msg.id] ? 'Ẩn dịch' : 'Dịch'}
                                            >
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="m10.5 21 5.25-11.25L21 21m-9-3h7.5M3 5.621a48.474 48.474 0 0 1 6-.371m0 0c1.12 0 2.233.038 3.334.114M9 5.25V3m3.334 2.364C11.176 10.658 7.69 15.08 3 17.502m9.334-12.138c.896.061 1.785.147 2.666.257m-4.589 8.495a18.023 18.023 0 0 1-3.827-5.802" />
                                                </svg>
                                            </button>
                                            {msg.isMine && (
                                                <button
                                                    onClick={() => setEditingMsg({ id: msg.id, content: msg.content })}
                                                    className="p-1 rounded text-surface-400 hover:text-blue-500 hover:bg-surface-100 transition-colors"
                                                    title="Sửa"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
                                                    </svg>
                                                </button>
                                            )}
                                            {msg.isMine && (
                                                <button
                                                    onClick={() => deleteMessage(msg.id)}
                                                    className="p-1 rounded text-surface-400 hover:text-red-500 hover:bg-surface-100 transition-colors"
                                                    title="Xóa"
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                                                    </svg>
                                                </button>
                                            )}
                                            {/* Quick reactions */}
                                            <div className="flex items-center gap-0.5 ml-0.5 border-l border-surface-200 pl-1">
                                                {QUICK_REACTIONS.map(emoji => (
                                                    <button
                                                        key={emoji}
                                                        onClick={() => toggleReaction(msg.id, emoji)}
                                                        className="w-5 h-5 text-xs hover:scale-125 transition-transform"
                                                        title={emoji}
                                                    >
                                                        {emoji}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Reaction badges */}
                                    {msg.reactions && msg.reactions.length > 0 && (
                                        <div className={`flex flex-wrap gap-1 mt-1 ${msg.isMine ? 'justify-end' : 'justify-start'}`}>
                                            {msg.reactions.map(r => (
                                                <button
                                                    key={r.emoji}
                                                    onClick={() => toggleReaction(msg.id, r.emoji)}
                                                    className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs border transition-colors ${r.myReaction ? 'bg-brand-50 border-brand-200 text-brand-600' : 'bg-surface-50 border-surface-200 text-surface-600 hover:bg-surface-100'
                                                        }`}
                                                >
                                                    <span>{r.emoji}</span>
                                                    <span className="font-medium">{r.count}</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                    {/* Translation display */}
                                    {translations[msg.id] && (
                                        <div className={`mt-1 text-xs px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 ${msg.isMine ? 'ml-auto' : 'mr-auto'} max-w-[85%]`}>
                                            <span className="font-medium">Dịch: </span>{translations[msg.id]}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </React.Fragment>
                ))}

                {/* Typing indicator */}
                {typingUsers.length > 0 && (
                    <div className="flex items-center gap-2 px-2 py-1 animate-fade-in">
                        <div className="w-8 flex-shrink-0" />
                        <div className="bg-surface-100 rounded-2xl rounded-bl-md px-3.5 py-2.5 flex items-center gap-1">
                            <span className="w-2 h-2 bg-surface-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-2 h-2 bg-surface-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-2 h-2 bg-surface-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                        </div>
                        <span className="text-[10px] text-surface-400">{typingUsers.join(', ')} đang nhập...</span>
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Reply preview */}
            {replyTo && (
                <div className="px-4 py-2 bg-surface-50/80 border-t border-surface-200/50 flex items-center gap-3 animate-slide-up">
                    <div className="w-1 h-8 bg-brand-500 rounded-full" />
                    <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold text-brand-600">{replyTo.sender?.displayName}</p>
                        <p className="text-xs text-surface-500 truncate">{replyTo.content}</p>
                    </div>
                    <button onClick={() => setReplyTo(null)} className="text-surface-400 hover:text-surface-600 p-1">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
            )}

            {/* Input area */}
            <div className="px-4 py-3 border-t border-surface-200/50 bg-white/80 backdrop-blur-md safe-bottom relative">
                {/* Emoji picker */}
                {showEmoji && (
                    <div className="absolute bottom-full left-4 right-4 mb-2 bg-white rounded-2xl shadow-xl border border-surface-200/50 p-3 animate-scale-in z-20">
                        <div className="grid grid-cols-8 gap-1 max-h-48 overflow-y-auto">
                            {/* Faces */}
                            {['😀', '😃', '😄', '😁', '😂', '🤣', '😅', '😊', '😇', '🥰', '😍', '🤩', '😘', '😚', '😋', '😜', '🤪', '😎', '🤓', '🧐', '😏', '😒', '🙄', '😬', '😴', '🤤', '😷', '🤒', '🤕', '🤢', '🤮', '😧', '😨', '😰', '😱', '😳', '🤯', '😖', '😞', '😢',
                                /* Hands */
                                '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👋', '🤚', '👌', '✌️', '🤞', '🤟', '🤘', '👈', '👉', '👆', '👇', '☝️', '🙏', '🤝', '💅', '🦵',
                                /* Hearts & Symbols */
                                '❤️', '🧡', '💛', '💚', '💙', '💜', '🤎', '🖤', '💔', '❣️', '💯', '🔥', '✨', '🌟', '⭐', '🌈', '🎉', '🎊',
                                /* Objects */
                                '🚀', '💪', '🌞', '🌧️', '☀️', '🌍', '🍂', '🌻', '🌺', '☕', '🍕', '🍔', '🍻', '🍰', '🎂', '📷', '💻', '📱', '⏰', '📧', '📌', '📝', '📚', '✅', '❌', '❗', '❓', '🔔', '💡', '🔒'].map(e => (
                                    <button key={e} onClick={() => { setInput(prev => prev + e); setShowEmoji(false); inputRef.current?.focus(); }} className="text-xl p-1.5 hover:bg-surface-100 rounded-lg transition-colors active:scale-90">{e}</button>
                                ))}
                        </div>
                    </div>
                )}
                <div className="flex items-end gap-2">
                    <button onClick={() => fileInputRef.current?.click()} className="btn-ghost p-2.5 text-surface-400 hover:text-brand-500 flex-shrink-0 mb-0.5">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m18.375 12.739-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13" />
                        </svg>
                    </button>
                    <input ref={fileInputRef} type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                            setInput(prev => prev + (prev ? '\n' : '') + `[${file.name}]`);
                            inputRef.current?.focus();
                        }
                        e.target.value = '';
                    }} />
                    <div className="flex-1 relative">
                        {/* @Mention dropdown */}
                        {showMention && conversation && (
                            <div className="absolute bottom-full left-0 right-0 mb-1 bg-white rounded-xl shadow-xl border border-surface-200/50 max-h-40 overflow-y-auto z-30 animate-scale-in">
                                {conversation.members
                                    .filter(m => m.displayName.toLowerCase().includes(mentionFilter.toLowerCase()))
                                    .slice(0, 6)
                                    .map(m => (
                                        <button
                                            key={m.userId}
                                            onClick={() => {
                                                const before = input.substring(0, input.lastIndexOf('@'));
                                                setInput(before + `@${m.displayName} `);
                                                setShowMention(false);
                                                inputRef.current?.focus();
                                            }}
                                            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-surface-50 text-left text-sm transition-colors"
                                        >
                                            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-[10px] font-bold">
                                                {m.displayName.charAt(0)}
                                            </div>
                                            <span className="font-medium text-surface-800">{m.displayName}</span>
                                            <span className="text-[11px] text-surface-400 ml-auto">{m.role}</span>
                                        </button>
                                    ))}
                                {conversation.members.filter(m => m.displayName.toLowerCase().includes(mentionFilter.toLowerCase())).length === 0 && (
                                    <div className="px-3 py-2 text-sm text-surface-400">Không tìm thấy</div>
                                )}
                            </div>
                        )}
                        <textarea
                            ref={inputRef}
                            value={input}
                            onChange={e => {
                                const val = e.target.value;
                                setInput(val);
                                signalTyping();
                                // @Mention detection
                                const lastAt = val.lastIndexOf('@');
                                if (lastAt >= 0 && !val.substring(lastAt).includes(' ')) {
                                    setShowMention(true);
                                    setMentionFilter(val.substring(lastAt + 1));
                                } else {
                                    setShowMention(false);
                                }
                            }}
                            onKeyDown={handleKeyDown}
                            placeholder="Nhập tin nhắn... (gõ @ để mention)"
                            rows={1}
                            className="input-field !rounded-2xl !pr-3 resize-none text-sm"
                            style={{ minHeight: '42px', maxHeight: '120px' }}
                            onInput={(e) => {
                                const t = e.target as HTMLTextAreaElement;
                                t.style.height = 'auto';
                                t.style.height = Math.min(t.scrollHeight, 120) + 'px';
                            }}
                        />
                    </div>
                    <button onClick={() => setShowEmoji(!showEmoji)} className={`btn-ghost p-2 flex-shrink-0 mb-0.5 ${showEmoji ? 'text-brand-500' : 'text-surface-400 hover:text-brand-500'}`}>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.182 15.182a4.5 4.5 0 0 1-6.364 0M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9.75 9.75c0 .414-.168.75-.375.75S9 10.164 9 9.75 9.168 9 9.375 9s.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Zm5.625 0c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75Zm-.375 0h.008v.015h-.008V9.75Z" />
                        </svg>
                    </button>
                    <button
                        onClick={toggleRecording}
                        className={`btn-ghost p-2 flex-shrink-0 mb-0.5 transition-all ${isRecording ? 'text-red-500 animate-pulse' : 'text-surface-400 hover:text-red-500'}`}
                        title={isRecording ? `Đang ghi... ${recordingTime}s` : 'Ghi âm'}
                    >
                        {isRecording ? (
                            <div className="flex items-center gap-1">
                                <span className="w-2 h-2 bg-red-500 rounded-full" />
                                <span className="text-xs font-bold">{recordingTime}s</span>
                            </div>
                        ) : (
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                            </svg>
                        )}
                    </button>
                    <button
                        onClick={sendMessage}
                        disabled={!input.trim() || sending}
                        className="btn-primary !rounded-full !p-2.5 flex-shrink-0 mb-0.5 disabled:opacity-40"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Forward Modal */}
            {forwardMsg && (
                <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={() => setForwardMsg(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm max-h-[60vh] flex flex-col animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="px-4 py-3 border-b border-surface-100 flex items-center justify-between">
                            <h3 className="font-semibold text-surface-900">Chuyển tiếp tin nhắn</h3>
                            <button onClick={() => setForwardMsg(null)} className="text-surface-400 hover:text-surface-600">✕</button>
                        </div>
                        <div className="px-4 py-2 bg-surface-50 text-xs text-surface-500 border-b border-surface-100">
                            <p className="truncate">"{forwardMsg.content.substring(0, 80)}{forwardMsg.content.length > 80 ? '...' : ''}"</p>
                        </div>
                        <div className="flex-1 overflow-y-auto">
                            {forwardTargets.length === 0 && (
                                <div className="p-4 text-center text-surface-400 text-sm">Không có cuộc trò chuyện nào</div>
                            )}
                            {forwardTargets.map(c => (
                                <button
                                    key={c.id}
                                    onClick={async () => {
                                        const res = await authFetch(`/api/messages/${forwardMsg.id}/forward`, {
                                            method: 'POST',
                                            body: JSON.stringify({ targetConversationId: c.id }),
                                        });
                                        if (res.ok) {
                                            toast('Đã chuyển tiếp!');
                                            setForwardMsg(null);
                                        } else {
                                            toast('Không thể chuyển tiếp', 'error');
                                        }
                                    }}
                                    className="w-full px-4 py-3 flex items-center gap-3 hover:bg-surface-50 border-b border-surface-100/50 transition-colors text-left"
                                >
                                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-brand-400 to-brand-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                                        {c.type === 'GROUP' ? 'G' : (c.title?.charAt(0) || '?')}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-surface-800 truncate">{c.title || 'Cuộc trò chuyện'}</p>
                                        <p className="text-[11px] text-surface-400">{c.type === 'GROUP' ? 'Nhóm' : 'Tin nhắn'}</p>
                                    </div>
                                    <svg className="w-4 h-4 text-surface-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
                                    </svg>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Profile Card Modal */}
            {profileCard && (
                <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 animate-fade-in" onClick={() => setProfileCard(null)}>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xs overflow-hidden animate-scale-in" onClick={e => e.stopPropagation()}>
                        <div className="bg-gradient-to-r from-brand-500 to-brand-700 px-6 py-8 text-center">
                            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-2xl text-white font-bold mx-auto mb-3 ring-2 ring-white/30">
                                {profileCard.avatarUrl ? (
                                    <img src={profileCard.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                                ) : profileCard.displayName.charAt(0)}
                            </div>
                            <h3 className="text-white font-bold text-lg">{profileCard.displayName}</h3>
                            <p className="text-white/70 text-sm">{profileCard.email}</p>
                        </div>
                        <div className="p-4 space-y-3">
                            <div className="flex items-center gap-3 text-sm">
                                <span className="text-surface-400 w-20">Vai trò</span>
                                <span className="font-medium text-surface-700">{profileCard.role === 'ADMIN' ? 'Quản trị viên' : profileCard.role === 'MANAGER' ? 'Quản lý' : 'Nhân viên'}</span>
                            </div>
                            {profileCard.department && (
                                <div className="flex items-center gap-3 text-sm">
                                    <span className="text-surface-400 w-20">Phòng ban</span>
                                    <span className="font-medium text-surface-700">{profileCard.department}</span>
                                </div>
                            )}
                            {profileCard.phone && (
                                <div className="flex items-center gap-3 text-sm">
                                    <span className="text-surface-400 w-20">Điện thoại</span>
                                    <span className="font-medium text-surface-700">{profileCard.phone}</span>
                                </div>
                            )}
                            <div className="pt-3 border-t border-surface-100 flex gap-2">
                                <button
                                    onClick={() => { setProfileCard(null); }}
                                    className="flex-1 btn-primary text-xs py-2"
                                >
                                    Nhắn tin
                                </button>
                                <button
                                    onClick={() => setProfileCard(null)}
                                    className="flex-1 btn-ghost text-xs py-2 text-surface-500"
                                >
                                    Đóng
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Global Search Modal (Ctrl+K) */}
            {showGlobalSearch && (
                <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/40 animate-fade-in" onClick={() => setShowGlobalSearch(false)}>
                    <div className="glass-card w-full max-w-lg mx-4 shadow-2xl animate-slide-up overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-3 px-4 py-3 border-b border-surface-200/50">
                            <svg className="w-5 h-5 text-surface-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                            </svg>
                            <input
                                autoFocus
                                value={globalSearchQ}
                                onChange={e => globalSearch(e.target.value)}
                                placeholder="Tìm tin nhắn trong tất cả cuộc trò chuyện..."
                                className="flex-1 bg-transparent outline-none text-sm text-surface-800 placeholder-surface-400"
                            />
                            <kbd className="text-[10px] bg-surface-100 px-1.5 py-0.5 rounded text-surface-500">Esc</kbd>
                        </div>
                        <div className="max-h-80 overflow-y-auto">
                            {globalSearchResults.length === 0 && globalSearchQ.length >= 2 && (
                                <div className="p-6 text-center text-sm text-surface-400">Không tìm thấy kết quả</div>
                            )}
                            {globalSearchResults.map(r => (
                                <button
                                    key={r.id}
                                    onClick={() => { setShowGlobalSearch(false); router.push(`/c/${r.conversation.id}`); }}
                                    className="w-full flex items-start gap-3 px-4 py-3 hover:bg-surface-50 transition-colors text-left border-b border-surface-100/50"
                                >
                                    <div className="avatar avatar-sm text-[10px] flex-shrink-0 mt-0.5">{r.sender?.displayName?.charAt(0) || '?'}</div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-semibold text-surface-800">{r.sender?.displayName}</span>
                                            <span className="text-[10px] text-surface-400">trong {r.conversation.title || 'Chat'}</span>
                                        </div>
                                        <p className="text-xs text-surface-600 truncate mt-0.5">{r.content}</p>
                                    </div>
                                    <span className="text-[9px] text-surface-400 flex-shrink-0">{new Date(r.createdAt).toLocaleDateString('vi-VN')}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Keyboard Shortcuts Modal (Ctrl+/) */}
            {showShortcuts && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in" onClick={() => setShowShortcuts(false)}>
                    <div className="glass-card w-full max-w-sm mx-4 p-6 shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <h3 className="text-base font-bold text-surface-900 mb-4">Phím tắt</h3>
                        <div className="space-y-3">
                            {[
                                ['Ctrl + K', 'Tìm kiếm toàn cục'],
                                ['Ctrl + /', 'Phím tắt'],
                                ['Ctrl + E', 'Emoji picker'],
                                ['Esc', 'Đóng popup'],
                                ['Enter', 'Gửi tin nhắn'],
                                ['Shift + Enter', 'Xuống dòng'],
                            ].map(([key, desc]) => (
                                <div key={key} className="flex items-center justify-between">
                                    <span className="text-sm text-surface-600">{desc}</span>
                                    <kbd className="text-xs bg-surface-100 px-2 py-1 rounded-md font-mono text-surface-700 border border-surface-200">{key}</kbd>
                                </div>
                            ))}
                        </div>
                        <button onClick={() => setShowShortcuts(false)} className="w-full mt-5 btn-ghost text-xs text-surface-500 py-2">Đóng</button>
                    </div>
                </div>
            )}

            {/* Drag-drop overlay */}
            {isDragOver && (
                <div className="fixed inset-0 z-40 bg-brand-500/10 backdrop-blur-sm flex items-center justify-center pointer-events-none animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl p-10 flex flex-col items-center gap-3 border-2 border-dashed border-brand-400">
                        <svg className="w-12 h-12 text-brand-500 animate-bounce" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                        </svg>
                        <span className="text-sm font-semibold text-brand-700">Thả file để gửi</span>
                    </div>
                </div>
            )}
        </div>
    );
}
