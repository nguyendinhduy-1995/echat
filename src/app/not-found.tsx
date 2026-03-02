import Link from 'next/link';

export default function NotFound() {
    return (
        <div className="min-h-screen flex items-center justify-center p-4">
            <div className="glass-card p-8 max-w-md w-full text-center animate-scale-in">
                <div className="text-6xl mb-4 text-surface-300"><svg className="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" /></svg></div>
                <h2 className="text-xl font-bold text-surface-900 mb-2">Không tìm thấy trang</h2>
                <p className="text-sm text-surface-500 mb-6">
                    Trang bạn đang tìm không tồn tại hoặc đã bị di chuyển.
                </p>
                <Link href="/inbox" className="btn-primary inline-flex">
                    Về trang chủ
                </Link>
            </div>
        </div>
    );
}
