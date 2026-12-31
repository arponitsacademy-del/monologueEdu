import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSettings } from '../../context/SettingsContext';
import { apiClient } from '../../api/client';
import { Phone, Lock, BookOpen, AlertCircle, ArrowRight, Eye, EyeOff } from 'lucide-react';

export const LoginPage: React.FC = () => {
    const { login } = useAuth();
    const { t } = useLanguage();
    const { settings } = useSettings();
    const navigate = useNavigate();

    const logoUrl = settings?.logo_url || settings?.header_settings?.logo_url || '/assets/monologue-logo.png';
    const [logoError, setLogoError] = useState(false);

    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const { data } = await apiClient.post('/auth/login', {
                phone,
                password,
            });

            login(data.token, data.user);

            // Redirect based on role
            if (data.user.role === 'admin') {
                navigate('/admin');
            } else if (data.user.role === 'teacher') {
                navigate('/teacher');
            } else {
                navigate('/student');
            }
        } catch (err: any) {
            setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
            <div className="max-w-[460px] w-full space-y-6 bg-[var(--surface)] p-7 sm:p-8 rounded-3xl border border-[var(--border)] shadow-2xl animate-pop-in">
                {/* Brand Logo & Title */}
                <div className="text-center space-y-2.5">
                    {logoUrl && !logoError ? (
                        <Link to="/" className="inline-block transition-transform hover:scale-105 mx-auto">
                            <img
                                src={logoUrl}
                                alt={settings?.site_name || 'Monologue Edu'}
                                onError={() => setLogoError(true)}
                                className="h-11 sm:h-12 w-auto object-contain mx-auto max-w-[200px]"
                            />
                        </Link>
                    ) : (
                        <div className="w-12 h-12 rounded-2xl bg-[var(--brand-blue)] flex items-center justify-center text-white mx-auto shadow-glow-blue">
                            <BookOpen className="w-6 h-6" />
                        </div>
                    )}
                    <div>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                            {t.auth.loginTitle}
                        </h2>
                        <p className="text-xs text-[var(--text-muted)] mt-1">
                            {t.auth.loginSub}
                        </p>
                    </div>
                </div>

                {/* Handoff Segmented Auth Switcher */}
                <div className="grid grid-cols-2 p-1 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border)]">
                    <div className="py-2 rounded-xl text-sm font-bold text-center bg-[var(--surface)] text-[var(--brand-blue)] shadow-sm">
                        লগইন
                    </div>
                    <Link
                        to="/register"
                        className="py-2 rounded-xl text-sm font-bold text-center text-[var(--text-muted)] hover:text-[var(--brand-orange)] transition-colors"
                    >
                        নতুন অ্যাকাউন্ট
                    </Link>
                </div>

                {error && (
                    <div className="p-3.5 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger-border)] text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-[var(--text-primary)] mb-1.5">
                            {t.auth.phoneLabel}
                        </label>
                        <div className="relative">
                            <input
                                type="text"
                                required
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder={t.auth.phonePlaceholder}
                                className="w-full h-11 pl-10 pr-4 bg-[var(--bg)] border border-[var(--border-strong)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--brand-blue)] transition-all"
                            />
                            <Phone className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                        </div>
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-bold text-[var(--text-primary)]">
                                {t.auth.passwordLabel}
                            </label>
                            <Link
                                to="/forgot-password"
                                className="text-xs font-bold text-[var(--brand-blue)] hover:underline"
                            >
                                পাসওয়ার্ড ভুলে গেছেন?
                            </Link>
                        </div>
                        <div className="relative">
                            <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={t.auth.passwordPlaceholder}
                                className="w-full h-11 pl-10 pr-11 bg-[var(--bg)] border border-[var(--border-strong)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--brand-blue)] transition-all"
                            />
                            <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-3.5" />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute right-2.5 top-2 rounded-lg transition-colors cursor-pointer"
                                title={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                            >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-11 rounded-xl bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white font-bold text-sm shadow-glow-blue flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                    >
                        <span>{loading ? t.common.loading : t.auth.loginBtn}</span>
                        <ArrowRight className="w-4 h-4" />
                    </button>
                </form>

                <div className="text-center text-xs text-[var(--text-muted)] pt-3 border-t border-[var(--border)]">
                    {t.auth.noAccount}{' '}
                    <Link to="/register" className="font-bold text-[var(--brand-orange)] hover:underline">
                        {t.auth.registerBtn}
                    </Link>
                </div>
            </div>
        </div>
    );
};
