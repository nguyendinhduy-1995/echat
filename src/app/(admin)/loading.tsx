export default function AdminLoading() {
    return (
        <div className="flex-1 flex items-center justify-center min-h-[60vh]">
            <div className="text-center">
                <div className="relative mx-auto mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-xl animate-pulse">
                        <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75" />
                        </svg>
                    </div>
                    <div className="absolute inset-0 w-12 h-12 rounded-2xl border-2 border-indigo-200 animate-ping opacity-30" />
                </div>
                <div className="space-y-2">
                    <div className="w-28 h-2 bg-surface-200 dark:bg-slate-700 rounded-full mx-auto animate-pulse" />
                    <div className="w-16 h-1.5 bg-surface-100 dark:bg-slate-800 rounded-full mx-auto animate-pulse" style={{ animationDelay: '150ms' }} />
                </div>
            </div>
        </div>
    );
}
