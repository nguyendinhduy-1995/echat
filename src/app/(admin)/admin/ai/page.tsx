'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuthFetch, useAuth } from '@/contexts/AuthContext';

type Settings = {
    aiProvider: string;
    aiApiKey: string | null;
    hasApiKey: boolean;
    aiModel: string;
    aiSystemPrompt: string | null;
    aiAssistantName: string;
    aiKbOnly: boolean;
    aiLogQueries: boolean;
};

const PROVIDERS = [
    { value: 'openai', label: 'OpenAI (GPT)', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'] },
    { value: 'gemini', label: 'Google Gemini', models: ['gemini-2.0-flash', 'gemini-1.5-pro', 'gemini-1.5-flash'] },
];

export default function AdminAIPage() {
    const { user } = useAuth();
    const authFetch = useAuthFetch();
    const [settings, setSettings] = useState<Settings | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState('');
    const [newApiKey, setNewApiKey] = useState('');
    const [showKey, setShowKey] = useState(false);

    const load = useCallback(async () => {
        const res = await authFetch('/api/admin/settings');
        if (res.ok) { const d = await res.json(); setSettings(d.data); }
        setLoading(false);
    }, [authFetch]);

    useEffect(() => { load(); }, [load]);

    const save = async () => {
        if (!settings) return;
        setSaving(true);
        const body: any = {
            aiProvider: settings.aiProvider,
            aiModel: settings.aiModel,
            aiSystemPrompt: settings.aiSystemPrompt,
            aiAssistantName: settings.aiAssistantName,
            aiKbOnly: settings.aiKbOnly,
            aiLogQueries: settings.aiLogQueries,
        };
        // Only send API key if user typed a new one
        if (newApiKey) body.aiApiKey = newApiKey;

        const res = await authFetch('/api/admin/settings', { method: 'PATCH', body: JSON.stringify(body) });
        if (res.ok) {
            const d = await res.json();
            setSettings(d.data);
            setNewApiKey('');
            setToast('Đã lưu cài đặt thành công!');
            setTimeout(() => setToast(''), 3000);
        } else {
            setToast('Lưu thất bại. Kiểm tra quyền admin.');
            setTimeout(() => setToast(''), 3000);
        }
        setSaving(false);
    };

    const removeKey = async () => {
        setSaving(true);
        const res = await authFetch('/api/admin/settings', { method: 'PATCH', body: JSON.stringify({ aiApiKey: '' }) });
        if (res.ok) { const d = await res.json(); setSettings(d.data); setNewApiKey(''); setToast('Đã xóa API Key'); setTimeout(() => setToast(''), 3000); }
        setSaving(false);
    };

    const currentModels = PROVIDERS.find(p => p.value === settings?.aiProvider)?.models || PROVIDERS[0].models;

    if (loading) return (
        <div className="p-6 flex items-center justify-center min-h-[400px]">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center animate-pulse shadow-xl"><svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09Z" /></svg></div>
        </div>
    );

    if (!settings) return <div className="p-6 text-center text-surface-500">Không thể tải cài đặt</div>;

    return (
        <div className="p-4 sm:p-6">
            <div className="mb-6">
                <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Huấn luyện AI</h2>
                <p className="text-sm text-surface-500 mt-1">Cấu hình trợ lý AI cho doanh nghiệp — chỉ Admin</p>
            </div>

            {/* Toast */}
            {toast && (
                <div className="fixed top-4 right-4 z-50 glass-card px-4 py-3 shadow-2xl animate-slide-up text-sm font-medium text-surface-800">{toast}</div>
            )}

            <div className="space-y-4 max-w-2xl">
                {/* API Key Status */}
                <div className={`glass-card p-5 border-l-4 ${settings.hasApiKey ? 'border-l-emerald-500' : 'border-l-amber-500'}`}>
                    <div className="flex items-center gap-3 mb-1">
                        <span className="text-lg">{settings.hasApiKey ? 'OK' : '!'}</span>
                        <h3 className="font-semibold text-surface-900">
                            {settings.hasApiKey ? 'AI đã được kích hoạt' : 'AI chưa cấu hình API Key'}
                        </h3>
                    </div>
                    <p className="text-xs text-surface-500 ml-8">
                        {settings.hasApiKey
                            ? `Đang sử dụng ${settings.aiProvider === 'openai' ? 'OpenAI' : 'Google Gemini'} — model: ${settings.aiModel}`
                            : 'AI đang trả lời dựa trên Knowledge Base. Nhập API Key để kích hoạt AI thông minh.'}
                    </p>
                </div>

                {/* AI Provider & Key */}
                <div className="glass-card p-5">
                    <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                        Mô hình AI
                    </h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Nhà cung cấp</label>
                            <select className="input-field" value={settings.aiProvider} onChange={e => setSettings({ ...settings, aiProvider: e.target.value, aiModel: PROVIDERS.find(p => p.value === e.target.value)?.models[0] || settings.aiModel })}>
                                {PROVIDERS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Model</label>
                            <select className="input-field" value={settings.aiModel} onChange={e => setSettings({ ...settings, aiModel: e.target.value })}>
                                {currentModels.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">API Key</label>
                            <div className="flex gap-2">
                                <div className="flex-1 relative">
                                    <input
                                        type={showKey ? 'text' : 'password'}
                                        className="input-field pr-10"
                                        placeholder={settings.hasApiKey ? settings.aiApiKey || '' : 'sk-... hoặc AIza...'}
                                        value={newApiKey}
                                        onChange={e => setNewApiKey(e.target.value)}
                                    />
                                    <button type="button" onClick={() => setShowKey(!showKey)} className="absolute right-2 top-1/2 -translate-y-1/2 text-surface-400 text-xs">
                                        {showKey ? 'An' : 'Hiện'}
                                    </button>
                                </div>
                                {settings.hasApiKey && (
                                    <button onClick={removeKey} className="px-3 py-2 text-xs text-red-500 bg-red-50 rounded-xl hover:bg-red-100 transition-all font-medium flex-shrink-0">
                                        Xóa Key
                                    </button>
                                )}
                            </div>
                            <p className="text-[11px] text-surface-400 mt-1">
                                {settings.aiProvider === 'openai'
                                    ? 'Lấy tại: platform.openai.com/api-keys'
                                    : 'Lấy tại: aistudio.google.com/apikey'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Personality */}
                <div className="glass-card p-5">
                    <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                        Tính cách AI
                    </h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Tên trợ lý</label>
                            <input className="input-field" value={settings.aiAssistantName} onChange={e => setSettings({ ...settings, aiAssistantName: e.target.value })} placeholder="VD: Trợ lý HR, Bot pháp chế..." />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Prompt hệ thống</label>
                            <textarea className="input-field" rows={4} value={settings.aiSystemPrompt || ''} onChange={e => setSettings({ ...settings, aiSystemPrompt: e.target.value })} placeholder={`Bạn là trợ lý AI nội bộ của công ty ${user?.workspace?.name || 'Demo'}...`} />
                            <p className="text-[11px] text-surface-400 mt-1">Chỉ dẫn để AI hiểu vai trò và cách trả lời</p>
                        </div>
                    </div>
                </div>

                {/* Safety */}
                <div className="glass-card p-5">
                    <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                        An toàn & Giới hạn
                    </h3>
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-surface-700">Chỉ trả lời từ tài liệu nội bộ</p>
                                <p className="text-[11px] text-surface-400">AI sẽ nhắc khi không tìm được thông tin trong KB</p>
                            </div>
                            <button onClick={() => setSettings({ ...settings, aiKbOnly: !settings.aiKbOnly })} className={`w-12 h-7 rounded-full relative transition-all ${settings.aiKbOnly ? 'bg-brand-500' : 'bg-surface-300'}`}>
                                <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all ${settings.aiKbOnly ? 'right-0.5' : 'left-0.5'}`} />
                            </button>
                        </div>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-surface-700">Ghi nhật ký câu hỏi</p>
                                <p className="text-[11px] text-surface-400">Lưu tất cả câu hỏi để phân tích</p>
                            </div>
                            <button onClick={() => setSettings({ ...settings, aiLogQueries: !settings.aiLogQueries })} className={`w-12 h-7 rounded-full relative transition-all ${settings.aiLogQueries ? 'bg-brand-500' : 'bg-surface-300'}`}>
                                <div className={`absolute top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all ${settings.aiLogQueries ? 'right-0.5' : 'left-0.5'}`} />
                            </button>
                        </div>
                    </div>
                </div>

                <button onClick={save} disabled={saving} className="btn-primary w-full disabled:opacity-50">
                    {saving ? (
                        <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Đang lưu...</span>
                    ) : (
                        <span className="flex items-center gap-2">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>
                            Lưu cài đặt
                        </span>
                    )}
                </button>
            </div>
        </div>
    );
}
