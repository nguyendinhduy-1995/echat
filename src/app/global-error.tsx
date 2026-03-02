'use client';

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <html lang="vi">
            <body style={{ fontFamily: 'Inter, system-ui, sans-serif', background: '#f0f4ff', margin: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '1rem' }}>
                <div style={{ background: 'white', borderRadius: '16px', padding: '2rem', maxWidth: '400px', width: '100%', textAlign: 'center', boxShadow: '0 8px 32px rgba(31,38,135,0.12)' }}>
                    <div style={{ fontSize: '48px', marginBottom: '1rem', color: '#94a3b8' }}>!</div>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.5rem' }}>Lỗi nghiêm trọng</h2>
                    <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '1.5rem' }}>
                        {error.message || 'Ứng dụng gặp sự cố. Vui lòng tải lại trang.'}
                    </p>
                    <button
                        onClick={reset}
                        style={{ background: 'linear-gradient(to right, #6366f1, #4f46e5)', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '12px', fontWeight: 600, cursor: 'pointer', fontSize: '0.875rem' }}
                    >
                        Tải lại trang
                    </button>
                </div>
            </body>
        </html>
    );
}
