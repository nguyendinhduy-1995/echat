'use client';

import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

type ToastType = 'success' | 'error' | 'info';

interface Toast {
    id: number;
    message: string;
    type: ToastType;
}

interface ToastContextType {
    toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType>({ toast: () => { } });

export function useToast() {
    return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const idRef = useRef(0);

    const toast = useCallback((message: string, type: ToastType = 'success') => {
        const id = ++idRef.current;
        setToasts(prev => [...prev, { id, message, type }]);
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id));
        }, 3000);
    }, []);

    const icons: Record<ToastType, string> = {
        success: '✅',
        error: '❌',
        info: 'ℹ️',
    };

    const colors: Record<ToastType, string> = {
        success: 'bg-emerald-500',
        error: 'bg-red-500',
        info: 'bg-brand-500',
    };

    return (
        <ToastContext.Provider value={{ toast }}>
            {children}
            {/* Toast container */}
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-2 pointer-events-none" style={{ maxWidth: '90vw', width: '380px' }}>
                {toasts.map(t => (
                    <div
                        key={t.id}
                        className="animate-slide-up pointer-events-auto"
                        style={{ animation: 'slide-up 0.3s ease-out' }}
                    >
                        <div className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl text-white text-sm font-medium shadow-xl ${colors[t.type]}`}
                            style={{ backdropFilter: 'blur(12px)' }}
                        >
                            <span>{icons[t.type]}</span>
                            <span className="flex-1">{t.message}</span>
                        </div>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}
