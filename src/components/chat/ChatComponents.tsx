'use client';

import React from 'react';

// ============================================================
// MessageBubble — Reusable chat message component
// ============================================================

interface MessageBubbleProps {
    content: string;
    type: string;
    isMine: boolean;
    senderName?: string;
    createdAt: string;
    showAvatar: boolean;
    showName: boolean;
    isPinned?: boolean;
    isStarred?: boolean;
    editedAt?: string | null;
    reactions?: { emoji: string; count: number; myReaction: boolean }[];
    status?: string;
    onReact?: (emoji: string) => void;
    onPin?: () => void;
    onStar?: () => void;
    onEdit?: () => void;
    onDelete?: () => void;
    onReply?: () => void;
    onProfileClick?: () => void;
}

const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export function MessageBubble({
    content, type, isMine, senderName, createdAt, showAvatar, showName,
    isPinned, isStarred, editedAt, reactions, status,
    onReact, onPin, onStar, onEdit, onDelete, onReply, onProfileClick,
}: MessageBubbleProps) {
    const [showActions, setShowActions] = React.useState(false);
    const [showReactions, setShowReactions] = React.useState(false);

    const formatTime = (d: string) => new Date(d).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    const renderContent = () => {
        if (type === 'IMAGE') {
            return <img src={content} alt="" className="max-w-[260px] rounded-xl shadow-sm cursor-pointer hover:opacity-90 transition-opacity" />;
        }
        if (type === 'FILE') {
            try {
                const file = JSON.parse(content);
                return (
                    <a href={file.url} target="_blank" rel="noopener" className="flex items-center gap-2 px-3 py-2 bg-surface-100/50 rounded-lg hover:bg-surface-200/50 transition-colors">
                        <svg className="w-5 h-5 text-brand-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                        </svg>
                        <span className="text-xs font-medium text-surface-700 truncate">{file.name || 'File'}</span>
                    </a>
                );
            } catch { return <span className="text-sm">{content}</span>; }
        }
        if (type === 'VOICE') {
            return (
                <div className="flex items-center gap-2 min-w-[140px]">
                    <svg className="w-4 h-4 text-brand-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 15c1.66 0 2.99-1.34 2.99-3L15 5c0-1.66-1.34-3-3-3S9 3.34 9 5v7c0 1.66 1.34 3 3 3z" /><path d="M17 12c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V22h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" /></svg>
                    <div className="flex-1 h-1 rounded bg-surface-300"><div className="h-full rounded bg-brand-500 w-3/4" /></div>
                    <span className="text-[10px] text-surface-400">0:05</span>
                </div>
            );
        }
        return <span className="text-sm whitespace-pre-wrap break-words">{content}</span>;
    };

    return (
        <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} ${!showAvatar && !isMine ? 'pl-10' : ''} group`}>
            {/* Avatar */}
            {!isMine && showAvatar && (
                <button onClick={onProfileClick} className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-400 to-purple-500 flex items-center justify-center text-white text-xs font-bold mr-2 mt-auto flex-shrink-0 hover:scale-105 transition-transform">
                    {senderName?.charAt(0)?.toUpperCase() || '?'}
                </button>
            )}

            <div className={`max-w-[75%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}
                onMouseEnter={() => setShowActions(true)} onMouseLeave={() => { setShowActions(false); setShowReactions(false); }}>
                {/* Sender name */}
                {showName && !isMine && <span className="text-[10px] text-surface-400 mb-0.5 ml-1 font-medium">{senderName}</span>}

                {/* Bubble */}
                <div className={`relative px-3.5 py-2 rounded-2xl ${isMine
                        ? 'bg-gradient-to-br from-brand-500 to-brand-600 text-white rounded-br-md shadow-sm'
                        : 'bg-white dark:bg-slate-800 text-surface-800 dark:text-slate-200 rounded-bl-md shadow-sm border border-surface-100/50 dark:border-slate-700/50'
                    } ${isPinned ? 'ring-1 ring-amber-400/50' : ''}`}>
                    {renderContent()}
                    <div className={`flex items-center gap-1.5 mt-1 ${isMine ? 'justify-end' : ''}`}>
                        <span className={`text-[9px] ${isMine ? 'text-white/60' : 'text-surface-400'}`}>{formatTime(createdAt)}</span>
                        {editedAt && <span className={`text-[9px] ${isMine ? 'text-white/50' : 'text-surface-300'}`}>(sửa)</span>}
                        {isStarred && <span className="text-[9px]">★</span>}
                        {isMine && status && (
                            <span className="text-[9px] text-white/50">
                                {status === 'READ' ? '✓✓' : status === 'DELIVERED' ? '✓' : ''}
                            </span>
                        )}
                    </div>
                </div>

                {/* Reactions */}
                {reactions && reactions.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5 ml-1">
                        {reactions.map((r, i) => (
                            <button key={i} onClick={() => onReact?.(r.emoji)} className={`text-xs px-1.5 py-0.5 rounded-full border ${r.myReaction ? 'border-brand-300 bg-brand-50' : 'border-surface-200 bg-white'} hover:scale-110 transition-transform`}>
                                {r.emoji} {r.count > 1 && <span className="text-[9px] text-surface-400">{r.count}</span>}
                            </button>
                        ))}
                    </div>
                )}

                {/* Hover actions */}
                {showActions && (
                    <div className={`flex items-center gap-0.5 mt-0.5 ${isMine ? 'flex-row-reverse' : ''} animate-fade-in`}>
                        <button onClick={() => setShowReactions(!showReactions)} className="p-1 text-surface-400 hover:text-surface-600 hover:bg-surface-100 rounded transition-all" title="React">😊</button>
                        {onReply && <button onClick={onReply} className="p-1 text-surface-400 hover:text-surface-600 hover:bg-surface-100 rounded transition-all" title="Reply">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" /></svg>
                        </button>}
                        {onPin && <button onClick={onPin} className="p-1 text-surface-400 hover:text-surface-600 hover:bg-surface-100 rounded transition-all" title="Pin">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2z" /></svg>
                        </button>}
                        {isMine && onEdit && <button onClick={onEdit} className="p-1 text-surface-400 hover:text-surface-600 hover:bg-surface-100 rounded transition-all" title="Edit">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Z" /></svg>
                        </button>}
                        {isMine && onDelete && <button onClick={onDelete} className="p-1 text-surface-400 hover:text-red-500 hover:bg-surface-100 rounded transition-all" title="Delete">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79" /></svg>
                        </button>}
                    </div>
                )}

                {/* Quick reactions picker */}
                {showReactions && (
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-800 shadow-lg rounded-full px-2 py-1 border border-surface-100 dark:border-slate-700 animate-scale-in">
                        {QUICK_REACTIONS.map(emoji => (
                            <button key={emoji} onClick={() => { onReact?.(emoji); setShowReactions(false); }} className="text-base hover:scale-125 transition-transform p-0.5">{emoji}</button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// ============================================================
// ChatHeader — Reusable chat room header
// ============================================================

interface ChatHeaderProps {
    title: string;
    type: 'DM' | 'GROUP';
    memberCount?: number;
    showSearch: boolean;
    showInfo: boolean;
    onBack: () => void;
    onToggleSearch: () => void;
    onToggleInfo: () => void;
}

export function ChatHeader({ title, type, memberCount, showSearch, showInfo, onBack, onToggleSearch, onToggleInfo }: ChatHeaderProps) {
    return (
        <div className="px-4 py-3 border-b border-surface-200/50 flex items-center gap-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
            <button onClick={onBack} className="btn-ghost p-2 -ml-2 lg:hidden">
                <svg className="w-5 h-5 text-surface-600" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                </svg>
            </button>
            <div className={`avatar avatar-md text-sm flex-shrink-0 ${type === 'GROUP' ? 'bg-gradient-to-br from-emerald-400 to-teal-500' : ''}`}>
                {type === 'GROUP' ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z" />
                    </svg>
                ) : title?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0" onClick={onToggleInfo}>
                <h3 className="font-semibold text-surface-900 text-sm truncate cursor-pointer hover:text-brand-600 transition-colors">{title || 'Cuộc trò chuyện'}</h3>
                <p className="text-[11px] text-surface-500">
                    {type === 'GROUP' ? `${memberCount || 0} thành viên` : 'Đang hoạt động'}
                </p>
            </div>
            <div className="flex items-center gap-1">
                <button onClick={onToggleSearch} className={`btn-ghost p-2 ${showSearch ? 'text-brand-500' : 'text-surface-500'}`}>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
                    </svg>
                </button>
                <button onClick={onToggleInfo} className={`btn-ghost p-2 ${showInfo ? 'text-brand-500' : 'text-surface-500'}`}>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
                    </svg>
                </button>
            </div>
        </div>
    );
}

// ============================================================
// ChatInput — Reusable message input bar
// ============================================================

interface ChatInputProps {
    value: string;
    onChange: (value: string) => void;
    onSend: () => void;
    onKeyDown?: (e: React.KeyboardEvent) => void;
    onFileSelect?: (file: File) => void;
    onTyping?: () => void;
    placeholder?: string;
    disabled?: boolean;
    isRecording?: boolean;
    onToggleRecording?: () => void;
    replyTo?: { senderName: string; content: string } | null;
    onCancelReply?: () => void;
}

export function ChatInput({
    value, onChange, onSend, onKeyDown, onFileSelect, onTyping,
    placeholder = 'Nhập tin nhắn...', disabled,
    isRecording, onToggleRecording,
    replyTo, onCancelReply,
}: ChatInputProps) {
    const inputRef = React.useRef<HTMLInputElement>(null);
    const fileRef = React.useRef<HTMLInputElement>(null);

    return (
        <div className="border-t border-surface-200/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
            {/* Reply preview */}
            {replyTo && (
                <div className="px-4 pt-2 flex items-center gap-2 animate-slide-up">
                    <div className="flex-1 bg-brand-50 dark:bg-brand-900/20 rounded-lg px-3 py-1.5 border-l-2 border-brand-500">
                        <span className="text-[10px] font-bold text-brand-600 dark:text-brand-400">{replyTo.senderName}</span>
                        <p className="text-xs text-surface-600 dark:text-slate-400 line-clamp-1">{replyTo.content}</p>
                    </div>
                    <button onClick={onCancelReply} className="btn-ghost p-1 text-surface-400">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg>
                    </button>
                </div>
            )}

            <div className="px-3 py-2 flex items-end gap-2">
                {/* File button */}
                <button onClick={() => fileRef.current?.click()} className="btn-ghost p-2 text-surface-400 hover:text-brand-500 flex-shrink-0">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="m18.375 12.739-7.693 7.693a4.5 4.5 0 0 1-6.364-6.364l10.94-10.94A3 3 0 1 1 19.5 7.372L8.552 18.32m.009-.01-.01.01m5.699-9.941-7.81 7.81a1.5 1.5 0 0 0 2.112 2.13" />
                    </svg>
                </button>
                <input ref={fileRef} type="file" className="hidden" onChange={e => { if (e.target.files?.[0] && onFileSelect) onFileSelect(e.target.files[0]); }} />

                {/* Input */}
                <input
                    ref={inputRef}
                    value={value}
                    onChange={e => { onChange(e.target.value); onTyping?.(); }}
                    onKeyDown={onKeyDown}
                    placeholder={placeholder}
                    className="flex-1 input-field !py-2.5 !rounded-2xl text-sm !border-0 !bg-surface-100/80 dark:!bg-slate-800/80"
                    disabled={disabled}
                />

                {/* Voice / Send button */}
                {value.trim() ? (
                    <button onClick={onSend} className="btn-primary !p-2.5 !rounded-full flex-shrink-0 shadow-lg shadow-brand-500/20" disabled={disabled}>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                        </svg>
                    </button>
                ) : onToggleRecording ? (
                    <button onClick={onToggleRecording} className={`p-2.5 rounded-full flex-shrink-0 transition-all ${isRecording ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-500/30' : 'btn-ghost text-surface-400'}`}>
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
                        </svg>
                    </button>
                ) : null}
            </div>
        </div>
    );
}
