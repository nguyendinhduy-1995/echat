'use client';

import { useEffect, useRef, useCallback } from 'react';

type SSEEvent = {
    type: 'connected' | 'messages' | 'notifications' | 'heartbeat';
    data?: any;
    userId?: string;
    online?: string[];
};

type SSECallbacks = {
    onMessage?: (messages: any[]) => void;
    onNotification?: (notifications: any[]) => void;
    onOnlineUsers?: (userIds: string[]) => void;
};

export function useSSE(token: string | null, callbacks: SSECallbacks) {
    const esRef = useRef<EventSource | null>(null);
    const cbRef = useRef(callbacks);
    cbRef.current = callbacks;

    const connect = useCallback(() => {
        if (!token || typeof window === 'undefined') return;

        // Close existing connection
        esRef.current?.close();

        const es = new EventSource(`/api/sse`, {
            // Note: EventSource doesn't support custom headers natively
            // Auth is handled via cookie/query in production
        });

        es.onmessage = (event) => {
            try {
                const parsed: SSEEvent = JSON.parse(event.data);

                switch (parsed.type) {
                    case 'messages':
                        cbRef.current.onMessage?.(parsed.data || []);
                        break;
                    case 'notifications':
                        cbRef.current.onNotification?.(parsed.data || []);
                        break;
                    case 'heartbeat':
                        cbRef.current.onOnlineUsers?.(parsed.online || []);
                        break;
                }
            } catch {
                // Ignore parse errors
            }
        };

        es.onerror = () => {
            es.close();
            // Reconnect after 5 seconds
            setTimeout(() => connect(), 5000);
        };

        esRef.current = es;
    }, [token]);

    useEffect(() => {
        connect();
        return () => {
            esRef.current?.close();
            esRef.current = null;
        };
    }, [connect]);

    return {
        close: () => esRef.current?.close(),
        reconnect: connect,
    };
}
