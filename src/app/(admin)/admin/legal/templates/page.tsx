'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch } from '@/contexts/AuthContext';

interface TemplateItem {
    id: string;
    name: string;
    description: string | null;
    category: string;
    isActive: boolean;
    createdAt: string;
}

export default function AdminLegalTemplatesPage() {
    const authFetch = useAuthFetch();
    const [templates, setTemplates] = useState<TemplateItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({ name: '', description: '', category: 'thong_bao', promptTemplate: '' });
    const [submitting, setSubmitting] = useState(false);

    const loadTemplates = useCallback(async () => {
        setLoading(true);
        try {
            const res = await authFetch('/api/legal/templates?limit=50');
            if (res.ok) {
                const data = await res.json();
                setTemplates(data.data?.items || []);
            }
        } catch (err) { console.error(err); }
        finally { setLoading(false); }
    }, [authFetch]);

    useEffect(() => { loadTemplates(); }, []); // eslint-disable-line

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name || !form.promptTemplate) return;
        setSubmitting(true);
        try {
            const res = await authFetch('/api/legal/templates', {
                method: 'POST',
                body: JSON.stringify({
                    name: form.name,
                    description: form.description || null,
                    category: form.category,
                    formSchema: {},
                    promptTemplate: form.promptTemplate,
                }),
            });
            if (res.ok) {
                setShowCreate(false);
                setForm({ name: '', description: '', category: 'thong_bao', promptTemplate: '' });
                loadTemplates();
            }
        } catch (err) { console.error(err); }
        finally { setSubmitting(false); }
    };

    const categoryLabels: Record<string, string> = {
        quyet_dinh: 'Quyết định',
        thong_bao: 'Thông báo',
        noi_quy: 'Nội quy',
        hop_dong: 'Hợp đồng',
        bien_ban: 'Biên bản',
        general: 'Khác',
    };

    return (
        <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Mẫu văn bản</h2>
                    <p className="text-sm text-surface-500 mt-1">{templates.length} mẫu</p>
                </div>
                <button onClick={() => setShowCreate(!showCreate)} className="btn-primary text-sm">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                    </svg>
                    Thêm mẫu
                </button>
            </div>

            {showCreate && (
                <form onSubmit={handleCreate} className="glass-card p-5 mb-6 animate-slide-up space-y-4">
                    <h3 className="font-semibold text-lg text-surface-900">Tạo mẫu văn bản mới</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Tên mẫu *</label>
                            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className="input-field" required placeholder="VD: Quyết định bổ nhiệm" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Loại văn bản</label>
                            <select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className="input-field">
                                {Object.entries(categoryLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-surface-700 mb-1">Mô tả</label>
                        <input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} className="input-field" placeholder="Mô tả ngắn về mẫu" />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-surface-700 mb-1">Nội dung mẫu (prompt) *</label>
                        <textarea value={form.promptTemplate} onChange={e => setForm({ ...form, promptTemplate: e.target.value })} className="input-field" rows={5} required placeholder="Soạn nội dung mẫu với placeholder {{ten_nhan_vien}}, {{ngay_hieu_luc}}..." />
                    </div>
                    <div className="flex gap-2">
                        <button type="submit" disabled={submitting} className="btn-primary text-sm">{submitting ? 'Đang tạo...' : 'Tạo mẫu'}</button>
                        <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary text-sm">Hủy</button>
                    </div>
                </form>
            )}

            {loading ? (
                <div className="space-y-3">
                    {[1, 2, 3].map(i => <div key={i} className="glass-card p-4"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-4 w-1/3 mt-2" /></div>)}
                </div>
            ) : templates.length === 0 ? (
                <div className="glass-card p-12 text-center">
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-amber-400" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 7.5V6.108c0-1.135.845-2.098 1.976-2.192.373-.03.748-.057 1.123-.08M15.75 18H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08M15.75 18.75v-1.875a3.375 3.375 0 0 0-3.375-3.375h-1.5a1.125 1.125 0 0 1-1.125-1.125v-1.5A3.375 3.375 0 0 0 6.375 7.5H5.25m11.9-3.664A2.251 2.251 0 0 0 15 2.25h-1.5a2.251 2.251 0 0 0-2.15 1.586m5.8 0c.065.21.1.433.1.664v.75h-6V4.5c0-.231.035-.454.1-.664M6.75 7.5H4.875c-.621 0-1.125.504-1.125 1.125v12c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V16.5a9 9 0 0 0-9-9Z" />
                        </svg>
                    </div>
                    <h3 className="font-semibold text-surface-700 mb-1">Chưa có mẫu văn bản</h3>
                    <p className="text-sm text-surface-500">Bấm "Thêm mẫu" để tạo mẫu đầu tiên</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {templates.map(t => (
                        <div key={t.id} className="glass-card p-4 touch-item">
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                    <h4 className="font-semibold text-surface-900 text-sm">{t.name}</h4>
                                    {t.description && <p className="text-xs text-surface-500 mt-1 line-clamp-2">{t.description}</p>}
                                    <div className="flex items-center gap-2 mt-2">
                                        <span className="badge-warning text-[10px]">{categoryLabels[t.category] || t.category}</span>
                                        <span className="text-[10px] text-surface-400">{new Date(t.createdAt).toLocaleDateString('vi-VN')}</span>
                                    </div>
                                </div>
                                <span className={`text-[10px] px-2 py-0.5 rounded-full ${t.isActive ? 'bg-emerald-50 text-emerald-600' : 'bg-surface-100 text-surface-500'}`}>
                                    {t.isActive ? 'Hoạt động' : 'Tắt'}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
