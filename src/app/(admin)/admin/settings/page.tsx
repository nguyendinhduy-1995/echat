'use client';

import React from 'react';
import { useAuth } from '@/contexts/AuthContext';

export default function AdminSettingsPage() {
    const { user } = useAuth();

    return (
        <div className="p-4 sm:p-6">
            <div className="mb-6">
                <h2 className="text-xl sm:text-2xl font-bold text-surface-900">Cài đặt hệ thống</h2>
                <p className="text-sm text-surface-500 mt-1">Chính sách bảo mật, lưu trữ và vận hành</p>
            </div>

            <div className="space-y-4 max-w-2xl">
                {/* Company Info */}
                <div className="glass-card p-5">
                    <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                        Thông tin công ty
                    </h3>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Tên công ty</label>
                            <input className="input-field" defaultValue={user?.workspace?.name || ''} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-surface-700 mb-1">Tên miền</label>
                            <input className="input-field" defaultValue={user?.workspace?.domain || ''} placeholder="company.echat.vn" />
                        </div>
                    </div>
                </div>

                {/* Retention Policy */}
                <div className="glass-card p-5">
                    <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                        Chính sách lưu trữ
                    </h3>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-surface-700">Giữ tin nhắn</p>
                                <p className="text-[11px] text-surface-400">Thời gian tự động xóa tin nhắn cũ</p>
                            </div>
                            <select className="input-field !w-auto text-sm">
                                <option value="30">30 ngày</option>
                                <option value="90">90 ngày</option>
                                <option value="365">1 năm</option>
                                <option value="0">Vĩnh viễn</option>
                            </select>
                        </div>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-surface-700">Giữ file đính kèm</p>
                                <p className="text-[11px] text-surface-400">Ảnh, video, tài liệu gửi qua chat</p>
                            </div>
                            <select className="input-field !w-auto text-sm">
                                <option value="30">30 ngày</option>
                                <option value="90">90 ngày</option>
                                <option value="365">1 năm</option>
                                <option value="0">Vĩnh viễn</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Security */}
                <div className="glass-card p-5">
                    <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                        Bảo mật
                    </h3>
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-surface-700">Chặn file nguy hiểm</p>
                                <p className="text-[11px] text-surface-400">.exe, .bat, .cmd, .ps1, .sh</p>
                            </div>
                            <div className="w-12 h-7 bg-brand-500 rounded-full relative cursor-pointer">
                                <div className="absolute right-0.5 top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all" />
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-surface-700">Bắt buộc đổi mật khẩu</p>
                                <p className="text-[11px] text-surface-400">Yêu cầu đổi mật khẩu mỗi 90 ngày</p>
                            </div>
                            <div className="w-12 h-7 bg-surface-300 rounded-full relative cursor-pointer">
                                <div className="absolute left-0.5 top-0.5 w-6 h-6 bg-white rounded-full shadow transition-all" />
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-surface-700">Giới hạn dung lượng file</p>
                                <p className="text-[11px] text-surface-400">Dung lượng tối đa cho mỗi file tải lên</p>
                            </div>
                            <select className="input-field !w-auto text-sm">
                                <option value="10">10 MB</option>
                                <option value="25">25 MB</option>
                                <option value="50">50 MB</option>
                                <option value="100">100 MB</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* Export & Danger */}
                <div className="glass-card p-5">
                    <h3 className="font-semibold text-surface-900 mb-4 flex items-center gap-2">
                        Xuất dữ liệu
                    </h3>
                    <div className="flex flex-col sm:flex-row gap-3">
                        <button className="btn-secondary text-sm flex-1">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            Xuất nhật ký (CSV)
                        </button>
                        <button className="btn-secondary text-sm flex-1">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            Xuất nhân viên (CSV)
                        </button>
                    </div>
                </div>

                <button className="btn-primary w-full">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                    </svg>
                    Lưu cài đặt
                </button>
            </div>
        </div>
    );
}
