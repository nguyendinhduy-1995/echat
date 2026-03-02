'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface User {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
    phone: string | null;
    role: string;
    departmentId: string | null;
    departmentName: string | null;
    workspace: {
        id: string;
        name: string;
        domain: string | null;
        logoUrl: string | null;
    };
}

interface AuthContextType {
    user: User | null;
    accessToken: string | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<void>;
    logout: () => void;
    refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const logout = useCallback(() => {
        setUser(null);
        setAccessToken(null);
        setRefreshToken(null);
        localStorage.removeItem('echat_access_token');
        localStorage.removeItem('echat_refresh_token');
        window.location.href = '/login';
    }, []);

    const refreshAuth = useCallback(async () => {
        const storedRefresh = refreshToken || localStorage.getItem('echat_refresh_token');
        if (!storedRefresh) {
            setIsLoading(false);
            return;
        }

        try {
            const res = await fetch('/api/auth/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: storedRefresh }),
            });

            if (!res.ok) {
                logout();
                return;
            }

            const data = await res.json();
            setAccessToken(data.data.accessToken);
            setRefreshToken(data.data.refreshToken);
            localStorage.setItem('echat_access_token', data.data.accessToken);
            localStorage.setItem('echat_refresh_token', data.data.refreshToken);

            // Fetch user info
            const meRes = await fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${data.data.accessToken}` },
            });

            if (meRes.ok) {
                const meData = await meRes.json();
                setUser(meData.data);
            }
        } catch {
            logout();
        } finally {
            setIsLoading(false);
        }
    }, [refreshToken, logout]);

    const login = useCallback(async (email: string, password: string) => {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.error || 'Login failed');
        }

        const data = await res.json();
        setAccessToken(data.data.accessToken);
        setRefreshToken(data.data.refreshToken);
        setUser(data.data.user);
        localStorage.setItem('echat_access_token', data.data.accessToken);
        localStorage.setItem('echat_refresh_token', data.data.refreshToken);
    }, []);

    // Initialize auth on mount
    useEffect(() => {
        const storedToken = localStorage.getItem('echat_access_token');
        const storedRefresh = localStorage.getItem('echat_refresh_token');

        if (storedToken && storedRefresh) {
            setAccessToken(storedToken);
            setRefreshToken(storedRefresh);
            // Verify current token
            fetch('/api/auth/me', {
                headers: { Authorization: `Bearer ${storedToken}` },
            })
                .then(res => {
                    if (res.ok) return res.json();
                    throw new Error('Token expired');
                })
                .then(data => {
                    setUser(data.data);
                    setIsLoading(false);
                })
                .catch(() => {
                    // Try refresh
                    refreshAuth();
                });
        } else {
            setIsLoading(false);
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Auto-refresh token before expiry
    useEffect(() => {
        if (!accessToken) return;

        const interval = setInterval(() => {
            refreshAuth();
        }, 13 * 60 * 1000); // Refresh 2 min before 15min expiry

        return () => clearInterval(interval);
    }, [accessToken, refreshAuth]);

    return (
        <AuthContext.Provider
            value={{
                user,
                accessToken,
                isLoading,
                isAuthenticated: !!user,
                login,
                logout,
                refreshAuth,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

// API fetch helper with auto-auth (debounced refresh to prevent race condition)
export function useAuthFetch() {
    const { accessToken, refreshAuth, logout } = useAuth();
    const refreshPromiseRef = React.useRef<Promise<void> | null>(null);

    return useCallback(
        async (url: string, options: RequestInit = {}) => {
            const headers: Record<string, string> = {
                'Content-Type': 'application/json',
                ...(options.headers as Record<string, string> || {}),
            };

            if (accessToken) {
                headers['Authorization'] = `Bearer ${accessToken}`;
            }

            let res = await fetch(url, { ...options, headers });

            // If 401, try refreshing (deduplicated)
            if (res.status === 401 && accessToken) {
                if (!refreshPromiseRef.current) {
                    refreshPromiseRef.current = refreshAuth().finally(() => {
                        refreshPromiseRef.current = null;
                    });
                }
                await refreshPromiseRef.current;

                const newToken = localStorage.getItem('echat_access_token');
                if (newToken) {
                    headers['Authorization'] = `Bearer ${newToken}`;
                    res = await fetch(url, { ...options, headers });
                } else {
                    logout();
                }
            }

            return res;
        },
        [accessToken, refreshAuth, logout]
    );
}
