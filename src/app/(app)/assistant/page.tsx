'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    sources?: { id: string; title: string; url: string | null }[];
}

export default function AssistantPage() {
    const authFetch = useAuthFetch();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [historyLoaded, setHistoryLoaded] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Load persisted chat history
    const loadHistory = useCallback(async () => {
        try {
            const res = await authFetch('/api/ai/chat');
            if (res.ok) {
                const data = await res.json();
                const hist = (data.data?.messages || []).map((m: any) => ({
                    role: m.role as 'user' | 'assistant',
                    content: m.content,
                    sources: m.sources || undefined,
                }));
                if (hist.length > 0) {
                    setMessages(hist);
                } else {
                    setMessages([{
                        role: 'assistant',
                        content: `Xin chào! Tôi là **Trợ lý AI** của công ty. Tôi có thể giúp bạn:\n\n• Trả lời câu hỏi theo tài liệu nội bộ\n• Tóm tắt nội dung, soạn thông báo\n• Tạo checklist, biên bản cuộc họp\n\nMọi câu trả lời đều có trích dẫn nguồn từ tài liệu nội bộ`,
                    }]);
                }
            }
        } catch { } finally { setHistoryLoaded(true); }
    }, [authFetch]);

    useEffect(() => { loadHistory(); }, [loadHistory]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const sendMessage = async () => {
        const text = input.trim();
        if (!text || loading) return;

        const userMsg: ChatMessage = { role: 'user', content: text };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setLoading(true);

        try {
            const res = await authFetch('/api/ai/chat', {
                method: 'POST',
                body: JSON.stringify({ message: text }),
            });

            if (res.ok) {
                const data = await res.json();
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    content: data.data.response,
                    sources: data.data.sources,
                }]);
            } else {
                setMessages(prev => [...prev, {
                    role: 'assistant',
                    content: 'Xin lỗi, có lỗi xảy ra. Vui lòng thử lại.',
                }]);
            }
        } catch (err) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                content: 'Không thể kết nối đến AI. Vui lòng kiểm tra kết nối.',
            }]);
        } finally {
            setLoading(false);
        }
    };

    const renderMarkdown = (text: string) => {
        // Simple markdown rendering
        return text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/_(.*?)_/g, '<em>$1</em>')
            .replace(/\n/g, '<br/>');
    };

    return (
        <div className="h-full flex flex-col">
            {/* Header */}
            <div className="px-6 py-4 border-b border-surface-200/50">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-brand-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
                            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-surface-900">Trợ lý Công Ty</h2>
                            <p className="text-xs text-surface-500">AI • Lịch sử được lưu tự động</p>
                        </div>
                    </div>
                    {messages.length > 1 && (
                        <button onClick={async () => { await authFetch('/api/ai/chat', { method: 'DELETE' }); setMessages([{ role: 'assistant', content: 'Lịch sử đã được xóa. Hãy bắt đầu cuộc trò chuyện mới!' }]); }} className="text-[11px] text-red-500 bg-red-50 px-3 py-1.5 rounded-xl hover:bg-red-100 transition-all font-medium">
                            Xóa lịch sử
                        </button>
                    )}
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-4">
                {messages.map((msg, i) => (
                    <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}>
                        {msg.role === 'assistant' && (
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-brand-600 flex items-center justify-center flex-shrink-0 mt-1">
                                <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
                                </svg>
                            </div>
                        )}
                        <div className={`max-w-[80%] ${msg.role === 'user'
                            ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white rounded-2xl rounded-br-md px-4 py-2.5'
                            : 'glass-card p-4'
                            }`}>
                            <div
                                className={`text-sm leading-relaxed ${msg.role === 'user' ? '' : 'text-surface-700'}`}
                                dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }}
                            />
                            {msg.sources && msg.sources.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-surface-200/50">
                                    <p className="text-[10px] font-semibold text-surface-400 uppercase mb-1">Nguồn tham khảo</p>
                                    <div className="flex flex-wrap gap-1">
                                        {msg.sources.map((s, j) => (
                                            <span key={j} className="badge-primary text-[10px]">{s.title}</span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                {loading && (
                    <div className="flex gap-3 animate-fade-in">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-brand-600 flex items-center justify-center flex-shrink-0">
                            <svg className="w-4 h-4 text-white animate-spin" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" />
                            </svg>
                        </div>
                        <div className="glass-card px-4 py-3">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 rounded-full bg-surface-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                                <div className="w-2 h-2 rounded-full bg-surface-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                                <div className="w-2 h-2 rounded-full bg-surface-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 border-t border-surface-200/50">
                <div className="flex items-end gap-3">
                    <div className="flex-1 relative">
                        <textarea
                            value={input}
                            onChange={e => setInput(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                            placeholder="Hỏi trợ lý AI..."
                            rows={1}
                            className="input-field !rounded-2xl resize-none text-sm"
                            style={{ minHeight: '44px', maxHeight: '120px' }}
                            onInput={(e) => {
                                const t = e.target as HTMLTextAreaElement;
                                t.style.height = 'auto';
                                t.style.height = Math.min(t.scrollHeight, 120) + 'px';
                            }}
                        />
                    </div>
                    <button
                        onClick={sendMessage}
                        disabled={!input.trim() || loading}
                        className="btn-primary !rounded-full !p-3 flex-shrink-0 disabled:opacity-40"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
}
