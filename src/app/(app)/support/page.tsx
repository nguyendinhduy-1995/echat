'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth, useAuthFetch } from '@/contexts/AuthContext';

type SupportRequest = {
    id: string; title: string; description: string; category: string; urgency: string;
    status: string; requesterId: string; handlerId: string | null; resolution: string | null;
    resolvedAt: string | null; createdAt: string;
    requester?: { id: string; displayName: string; email: string };
    handler?: { id: string; displayName: string; email: string } | null;
};

const CATEGORY_LABELS: Record<string, string> = { IT: 'CNTT', HR: 'Nhân sự', RESOURCE: 'Tài nguyên', PROCESS: 'Quy trình', OTHER: 'Khác' };
const URGENCY_LABELS: Record<string, string> = { LOW: 'Thấp', NORMAL: 'Bình thường', HIGH: 'Cao', CRITICAL: 'Khẩn cấp' };
const URGENCY_COLORS: Record<string, string> = { LOW: 'bg-surface-100 text-surface-600', NORMAL: 'bg-blue-100 text-blue-700', HIGH: 'bg-orange-100 text-orange-700', CRITICAL: 'bg-red-100 text-red-700' };
const STATUS_LABELS: Record<string, string> = { OPEN: 'Mới gửi', IN_PROGRESS: 'Đang xử lý', RESOLVED: 'Đã giải quyết', CLOSED: 'Đã đóng' };
const STATUS_COLORS: Record<string, string> = { OPEN: 'bg-amber-100 text-amber-700', IN_PROGRESS: 'bg-blue-100 text-blue-700', RESOLVED: 'bg-emerald-100 text-emerald-700', CLOSED: 'bg-surface-100 text-surface-600' };

export default function SupportPage() {
    const { user } = useAuth();
    const authFetch = useAuthFetch();
    const [requests, setRequests] = useState<SupportRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [selected, setSelected] = useState<SupportRequest | null>(null);
    const [replies, setReplies] = useState<any[]>([]);
    const [replyText, setReplyText] = useState('');
    const [toast, setToast] = useState('');

    const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

    const [form, setForm] = useState({ title: '', description: '', category: 'OTHER', urgency: 'NORMAL' });

    const loadRequests = useCallback(async () => {
        const res = await authFetch('/api/support?role=requester');
        if (res.ok) {
            const data = await res.json();
            setRequests(data.data?.requests || []);
        }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { loadRequests(); }, [loadRequests]);

    const openDetail = async (req: SupportRequest) => {
        setSelected(req);
        const res = await authFetch(`/api/support/${req.id}`);
        if (res.ok) {
            const data = await res.json();
            setReplies(data.data?.replies || []);
        }
    };

    const createRequest = async () => {
        if (!form.title.trim() || !form.description.trim()) { showToast('Vui lòng điền đầy đủ thông tin'); return; }
        const res = await authFetch('/api/support', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        if (res.ok) {
            showToast('Đã gửi yêu cầu hỗ trợ!');
            setShowCreate(false);
            setForm({ title: '', description: '', category: 'OTHER', urgency: 'NORMAL' });
            loadRequests();
        }
    };

    const addReply = async () => {
        if (!selected || !replyText.trim()) return;
        const res = await authFetch(`/api/support/${selected.id}/reply`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: replyText.trim() }),
        });
        if (res.ok) {
            const data = await res.json();
            setReplies(prev => [...prev, { ...data.data, user: { displayName: user?.displayName } }]);
            setReplyText('');
        }
    };

    const formatTime = (d: string) => new Date(d).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

    const stats = {
        open: requests.filter(r => r.status === 'OPEN').length,
        inProgress: requests.filter(r => r.status === 'IN_PROGRESS').length,
        resolved: requests.filter(r => r.status === 'RESOLVED').length,
    };

    return (
        <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-4 pt-4 pb-3 border-b border-surface-200/50">
                <div className="flex items-center justify-between mb-3">
                    <div>
                        <h1 className="text-lg font-bold text-surface-900">🆘 Yêu cầu hỗ trợ</h1>
                        <p className="text-xs text-surface-500 mt-0.5">Gửi yêu cầu hỗ trợ cho cấp trên</p>
                    </div>
                    <button onClick={() => setShowCreate(true)} className="btn-primary text-sm py-2 px-4 flex items-center gap-1.5">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
                        Yêu cầu mới
                    </button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2">
                    <div className="bg-amber-50 rounded-xl p-2.5 text-center">
                        <div className="text-lg font-bold text-amber-700">{stats.open}</div>
                        <div className="text-[10px] text-amber-600">Mới gửi</div>
                    </div>
                    <div className="bg-blue-50 rounded-xl p-2.5 text-center">
                        <div className="text-lg font-bold text-blue-700">{stats.inProgress}</div>
                        <div className="text-[10px] text-blue-600">Đang xử lý</div>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-2.5 text-center">
                        <div className="text-lg font-bold text-emerald-700">{stats.resolved}</div>
                        <div className="text-[10px] text-emerald-600">Đã giải quyết</div>
                    </div>
                </div>
            </div>

            {/* Request list */}
            <div className="flex-1 overflow-y-auto scrollbar-thin">
                {loading ? (
                    <div className="p-8 text-center text-surface-400 text-sm">Đang tải...</div>
                ) : requests.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="text-center py-4"><p className="text-sm text-surface-500">Không có yêu cầu</p></div>
                        <h3 className="text-base font-semibold text-surface-700">Chưa có yêu cầu</h3>
                        <p className="text-sm text-surface-500 mt-1">Bấm "Yêu cầu mới" để gửi yêu cầu hỗ trợ</p>
                    </div>
                ) : (
                    <div className="divide-y divide-surface-100/50">
                        {requests.map((req, i) => (
                            <button key={req.id} onClick={() => openDetail(req)} className="w-full text-left flex items-center gap-3 px-4 py-3.5 hover:bg-surface-50/80 transition-all animate-list-in" style={{ animationDelay: `${i * 30}ms` }}>
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm flex-shrink-0 ${req.urgency === 'CRITICAL' ? 'bg-red-100' : req.urgency === 'HIGH' ? 'bg-orange-100' : 'bg-surface-100'}`}>
                                    {CATEGORY_LABELS[req.category]?.charAt(0) || 'K'}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-0.5">
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${STATUS_COLORS[req.status]}`}>{STATUS_LABELS[req.status]}</span>
                                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${URGENCY_COLORS[req.urgency]}`}>{URGENCY_LABELS[req.urgency]}</span>
                                    </div>
                                    <h4 className="text-sm font-semibold text-surface-800 truncate">{req.title}</h4>
                                    <p className="text-[11px] text-surface-500 truncate mt-0.5">{req.description}</p>
                                    <div className="flex items-center gap-3 mt-1">
                                        <span className="text-[10px] text-surface-400">{formatTime(req.createdAt)}</span>
                                        {req.handler && <span className="text-[10px] text-brand-500">{req.handler.displayName}</span>}
                                    </div>
                                </div>
                                <svg className="w-4 h-4 text-surface-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" /></svg>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Create Modal */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setShowCreate(false)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="p-5">
                            <div className="flex items-center justify-between mb-5">
                                <h2 className="text-base font-bold text-surface-900">🆘 Yêu cầu hỗ trợ mới</h2>
                                <button onClick={() => setShowCreate(false)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>
                            <div className="space-y-4">
                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Tiêu đề *</label>
                                    <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Tóm tắt yêu cầu hỗ trợ" className="input-field !rounded-xl" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-surface-600 block mb-1">Mô tả chi tiết *</label>
                                    <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Mô tả chi tiết vấn đề cần hỗ trợ, kèm hình ảnh/link nếu cần..." className="input-field !rounded-xl min-h-[100px] resize-none" />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Danh mục</label>
                                        <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="input-field !rounded-xl !text-sm">
                                            <option value="IT">CNTT</option>
                                            <option value="HR">Nhân sự</option>
                                            <option value="RESOURCE">Tài nguyên</option>
                                            <option value="PROCESS">Quy trình</option>
                                            <option value="OTHER">Khác</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-surface-600 block mb-1">Mức độ</label>
                                        <select value={form.urgency} onChange={e => setForm(f => ({ ...f, urgency: e.target.value }))} className="input-field !rounded-xl !text-sm">
                                            <option value="LOW">Thấp</option>
                                            <option value="NORMAL">Bình thường</option>
                                            <option value="HIGH">Cao</option>
                                            <option value="CRITICAL">Khẩn cấp</option>
                                        </select>
                                    </div>
                                </div>
                                <button onClick={createRequest} className="w-full btn-primary py-3 text-sm font-semibold">Gửi yêu cầu</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Detail Modal */}
            {selected && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in" onClick={() => setSelected(null)}>
                    <div className="glass-card w-full max-w-lg sm:mx-4 max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl shadow-2xl animate-slide-up" onClick={e => e.stopPropagation()}>
                        <div className="sticky top-0 bg-white/95 backdrop-blur-md px-5 pt-5 pb-3 border-b border-surface-100 z-10">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_COLORS[selected.status]}`}>{STATUS_LABELS[selected.status]}</span>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${URGENCY_COLORS[selected.urgency]}`}>{URGENCY_LABELS[selected.urgency]}</span>
                                    <span className="text-[10px] text-surface-400">{CATEGORY_LABELS[selected.category]}</span>
                                </div>
                                <button onClick={() => setSelected(null)} className="btn-ghost p-1.5 text-surface-400"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" /></svg></button>
                            </div>
                            <h2 className="text-base font-bold text-surface-900">{selected.title}</h2>
                        </div>
                        <div className="p-5 space-y-5">
                            <div className="bg-surface-50 rounded-xl p-4">
                                <p className="text-sm text-surface-700 whitespace-pre-wrap">{selected.description}</p>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-surface-50 rounded-xl p-3">
                                    <div className="text-[10px] text-surface-400 mb-1">Ngày gửi</div>
                                    <div className="text-sm font-semibold text-surface-800">{formatTime(selected.createdAt)}</div>
                                </div>
                                <div className="bg-surface-50 rounded-xl p-3">
                                    <div className="text-[10px] text-surface-400 mb-1">Người xử lý</div>
                                    <div className="text-sm font-semibold text-surface-800">{selected.handler?.displayName || 'Chưa phân công'}</div>
                                </div>
                            </div>

                            {selected.resolution && (
                                <div className="bg-emerald-50 rounded-xl p-4">
                                    <h4 className="text-xs font-semibold text-emerald-700 uppercase tracking-wider mb-1">Kết quả xử lý</h4>
                                    <p className="text-sm text-emerald-800 whitespace-pre-wrap">{selected.resolution}</p>
                                </div>
                            )}

                            {/* Replies */}
                            <div>
                                <h4 className="text-xs font-semibold text-surface-500 uppercase tracking-wider mb-2">Trao đổi ({replies.length})</h4>
                                <div className="space-y-2 max-h-48 overflow-y-auto mb-3">
                                    {replies.map((r: any) => (
                                        <div key={r.id} className="flex items-start gap-2">
                                            <div className="avatar avatar-xs text-[8px] mt-0.5">{r.user?.displayName?.charAt(0) || '?'}</div>
                                            <div className={`rounded-xl px-3 py-2 flex-1 ${r.userId === user?.id ? 'bg-brand-50 rounded-tr-md' : 'bg-surface-50 rounded-tl-md'}`}>
                                                <span className="text-[10px] font-semibold text-surface-700">{r.user?.displayName}</span>
                                                <p className="text-xs text-surface-600">{r.content}</p>
                                                <span className="text-[9px] text-surface-400">{formatTime(r.createdAt)}</span>
                                            </div>
                                        </div>
                                    ))}
                                    {replies.length === 0 && <p className="text-xs text-surface-400 text-center py-2">Chưa có trao đổi</p>}
                                </div>
                                {selected.status !== 'CLOSED' && (
                                    <div className="flex gap-2">
                                        <input value={replyText} onChange={e => setReplyText(e.target.value)} onKeyDown={e => e.key === 'Enter' && addReply()} placeholder="Nhập tin nhắn..." className="input-field !rounded-full text-xs flex-1" />
                                        <button onClick={addReply} disabled={!replyText.trim()} className="btn-primary !rounded-full !px-3 text-xs disabled:opacity-40">Gửi</button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {toast && <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-surface-800 text-white text-xs px-4 py-2.5 rounded-full shadow-xl animate-slide-up">{toast}</div>}
        </div>
    );
}
