import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: 'eChat — Nhắn tin doanh nghiệp',
        short_name: 'eChat',
        description: 'Nền tảng nhắn tin nội bộ, trợ lý AI, và quản lý văn bản pháp lý dành cho doanh nghiệp',
        start_url: '/inbox',
        display: 'standalone',
        background_color: '#f0f4ff',
        theme_color: '#4f46e5',
        orientation: 'portrait-primary',
        categories: ['business', 'productivity', 'communication'],
        icons: [
            {
                src: '/icons/icon-192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/icons/icon-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any',
            },
            {
                src: '/icons/icon-maskable-192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'maskable',
            },
            {
                src: '/icons/icon-maskable-512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
            },
        ],
        screenshots: [],
        shortcuts: [
            {
                name: 'Tin nhắn',
                short_name: 'Chat',
                url: '/inbox',
                icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
            },
            {
                name: 'Trợ lý AI',
                short_name: 'AI',
                url: '/assistant',
                icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
            },
        ],
    };
}
