import React from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowUp,
    ArrowUpRight,
    BookOpen,
    CheckCircle2,
    Mail,
    MapPin,
    MessageCircle,
    Phone,
    ShieldCheck,
    Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useSettings } from '../../context/SettingsContext';
import { getLocalizedText } from '../../utils/localization';

export const Footer: React.FC = () => {
    const { t, language } = useLanguage();
    const { settings } = useSettings();
    const footer = settings?.footer_settings;
    const [logoError, setLogoError] = React.useState(false);

    const logoUrl = footer?.logo_url || settings?.logo_url || settings?.header_settings?.logo_url || '/assets/monologue-logo.png';

    const brandTitle = getLocalizedText(footer?.brand_title, footer?.brand_title_en, language)
        || (settings?.site_name ? settings.site_name.split(' ')[0] : 'Monologue');
    const brandSubtitle = getLocalizedText(footer?.brand_subtitle, footer?.brand_subtitle_en, language)
        || (settings?.site_name && settings.site_name.split(' ').length > 1 ? settings.site_name.split(' ').slice(1).join(' ') : 'Edu');

    const description = getLocalizedText(footer?.description, footer?.description_en, language)
        || 'বাংলাদেশের শিক্ষার্থীদের জন্য দেশসেরা মেন্টর, গোছানো নোট এবং AI ডাউট সলভিংয়ের সমন্বয়ে আধুনিক লার্নিং প্ল্যাটফর্ম।';

    const col2Title = getLocalizedText(footer?.column_2_title, footer?.column_2_title_en, language) || 'প্ল্যাটফর্ম';
    const rawCol2Links = footer?.column_2_links && footer.column_2_links.length > 0
        ? footer.column_2_links
        : [
            { id: '1', label: 'হোম', url: '/' },
            { id: '2', label: 'সকল কোর্সসমূহ', url: '/courses' },
            { id: '3', label: 'অনলাইন এক্সাম', url: '/student/exams' },
            { id: '4', label: 'লিডারবোর্ড', url: '/student/leaderboard' },
        ];
    const col2Links = rawCol2Links.map(link => ({
        ...link,
        label: getLocalizedText(link.label, link.label_en, language) || link.label,
    }));

    const col3Title = getLocalizedText(footer?.column_3_title, footer?.column_3_title_en, language) || 'ক্যাটাগরি';
    const rawCol3Links = footer?.column_3_links && footer.column_3_links.length > 0
        ? footer.column_3_links
        : [
            { id: '1', label: 'HSC একাডেমিক', url: '/courses' },
            { id: '2', label: 'অ্যাডমিশন প্রস্তুতি', url: '/courses' },
            { id: '3', label: 'ফ্রি রিসোর্স', url: '/courses?type=free' },
            { id: '4', label: 'মডেল টেস্ট', url: '/student/exams' },
        ];
    const col3Links = rawCol3Links.map(link => ({
        ...link,
        label: getLocalizedText(link.label, link.label_en, language) || link.label,
    }));

    const col4Title = getLocalizedText(footer?.column_4_title, footer?.column_4_title_en, language) || 'সরাসরি যোগাযোগ';
    const phone = footer?.phone || settings?.contact_phone || '+880 1305 966507';
    const phoneHours = getLocalizedText(footer?.phone_hours, footer?.phone_hours_en, language) || 'হেল্পলাইন খোলা: সকাল ১০টা – রাত ১০টা';
    const email = footer?.email || settings?.contact_email || 'support@monologueedu.com';
    const address = getLocalizedText(footer?.address, footer?.address_en, language) || 'Plot-78, Block-D, Zoo Road, Mirpur-2, Dhaka-1216';

    const cleanPhoneDigits = phone.replace(/[^0-9]/g, '');
    const waHref = cleanPhoneDigits
        ? `https://wa.me/${cleanPhoneDigits.startsWith('88') ? cleanPhoneDigits : '88' + cleanPhoneDigits}`
        : 'https://wa.me/8801305966507';

    const defaultCopyright = `© 2026 ${brandTitle} ${brandSubtitle}. ${t.footer.rightsReserved || 'সর্বস্বত্ব সংরক্ষিত।'}`;
    const copyrightText = getLocalizedText(footer?.copyright_text, footer?.copyright_text_en, language)
        || settings?.copyright_text
        || defaultCopyright;

    const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

    // Resolve official social URLs with admin overrides if configured
    const findSocial = (key: string, fallback: string) => {
        const found = (footer?.social_links || []).find((s) =>
            (s.platform || '').toLowerCase().includes(key)
        );
        return found?.url || fallback;
    };

    return (
        <footer className="relative mt-20 pt-20 pb-8 bg-[var(--bg-alt)] border-t border-[var(--border)] overflow-hidden footer-grid-pattern text-[var(--text-primary)] transition-colors">
            {/* Soft Ambient Gradient Glows */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-32 left-1/4 w-96 h-96 rounded-full bg-blue-500/10 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-10 w-80 h-80 rounded-full bg-orange-500/10 blur-3xl"
            />

            <div className="relative z-10 max-w-[1240px] mx-auto px-5">
                {/* Elevated Signature Study Companion Card */}
                <div className="mb-14 rounded-[28px] p-7 sm:p-10 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#C2410C] text-white shadow-2xl relative overflow-hidden">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(36rem_20rem_at_85%_15%,rgba(255,255,255,0.16),transparent_60%)]"
                    />
                    <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                        <div className="max-w-xl">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold mb-3">
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                <span>মনোলগ এডু লার্নিং ক্যাম্পাস</span>
                            </div>
                            <h2 className="text-2xl sm:text-3xl font-bold leading-snug mb-2">
                                তোমার স্বপ্নকে বাস্তবে রূপ দিতে প্রস্তুত তো?
                            </h2>
                            <p className="text-white/85 text-sm sm:text-base">
                                ৫০,০০০+ শিক্ষার্থীর সাথে যুক্ত হয়ে লাইভ ক্লাস, মডেল টেস্ট ও ২৪/৭ AI ডাউট সলভার দিয়ে প্রস্তুতি নাও।
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                            <Link
                                to="/courses"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-slate-900 text-sm font-bold shadow-lg hover:bg-slate-50 hover:-translate-y-0.5 transition-all"
                            >
                                <span>কোর্সগুলো দেখো</span>
                                <ArrowUpRight className="w-4 h-4" />
                            </Link>
                            <a
                                href={waHref}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-white text-sm font-semibold hover:bg-emerald-500/35 hover:-translate-y-0.5 transition-all"
                            >
                                <MessageCircle className="w-4 h-4 text-emerald-300" />
                                <span>WhatsApp সাপোর্ট</span>
                            </a>
                        </div>
                    </div>
                </div>

                {/* Main 4-Zone Footer Architecture */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-[var(--border)]">
                    {/* Brand Mission & Live Status */}
                    <div className="lg:col-span-4 space-y-5">
                        <Link to="/" className="inline-flex items-center gap-2.5 group">
                            {logoUrl && !logoError ? (
                                <img
                                    src={logoUrl}
                                    alt={`${brandTitle} ${brandSubtitle}`}
                                    onError={() => setLogoError(true)}
                                    className="h-12 w-auto max-w-[200px] object-contain transition-transform duration-300 group-hover:scale-105"
                                />
                            ) : (
                                <>
                                    <div className="w-10 h-10 rounded-xl bg-[var(--brand-blue)] flex items-center justify-center text-white shadow-md">
                                        <BookOpen className="w-5 h-5" />
                                    </div>
                                    <span className="text-2xl font-black tracking-tight text-[var(--brand-blue)]">
                                        {brandTitle} <span className="text-[var(--brand-orange)]">{brandSubtitle}</span>
                                    </span>
                                </>
                            )}
                        </Link>

                        <p className="text-sm leading-relaxed text-[var(--text-secondary)] max-w-xs">
                            {description}
                        </p>

                        {/* Live Trust & Helpline Pill */}
                        <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-[var(--surface)] border border-[var(--border)] shadow-xs text-xs font-semibold text-[var(--text-primary)]">
                            <span className="relative w-2 h-2 rounded-full bg-emerald-500 text-emerald-500 pulse-ring" />
                            <span>{phoneHours}</span>
                        </div>

                        {/* Official Colorful Social Links */}
                        <div className="pt-1">
                            <div className="text-xs font-bold text-[var(--text-muted)] mb-2.5">আমাদের সাথে যুক্ত হোন</div>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <a href={findSocial('facebook', 'https://www.facebook.com/MonologueEdu')} target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook" className="w-10 h-10 rounded-xl bg-[#1877F2] text-white grid place-items-center shadow-md hover:-translate-y-1 transition-transform">
                                    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z" /></svg>
                                </a>
                                <a href={findSocial('instagram', 'https://www.instagram.com/monologueedu/')} target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram" className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white grid place-items-center shadow-md hover:-translate-y-1 transition-transform">
                                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1"><rect x="2.5" y="2.5" width="19" height="19" rx="5" /><circle cx="12" cy="12" r="4.2" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>
                                </a>
                                <a href={findSocial('youtube', 'https://www.youtube.com/@MonologueEdu')} target="_blank" rel="noreferrer" aria-label="YouTube" title="YouTube" className="w-10 h-10 rounded-xl bg-[#FF0000] text-white grid place-items-center shadow-md hover:-translate-y-1 transition-transform">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.08 0 12 0 12s0 3.92.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.88.5-5.8.5-5.8s0-3.92-.5-5.8zM9.6 15.6V8.4l6.25 3.6-6.25 3.6z" /></svg>
                                </a>
                                <a href={findSocial('whatsapp', waHref)} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp" className="w-10 h-10 rounded-xl bg-[#25D366] text-white grid place-items-center shadow-md hover:-translate-y-1 transition-transform">
                                    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm5.79 14.07c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.2-1.18-1.57-1.18-2.99 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.78-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2.01.89 2.16.07.14.12.31.02.5-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.14-.3.3-.13.59.17.29.76 1.25 1.63 2.03 1.12 1 2.06 1.31 2.35 1.46.29.14.46.12.63-.07.17-.2.73-.85.92-1.14.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.15.49.22.56.34.07.12.07.7-.17 1.38z" /></svg>
                                </a>
                                <a href={findSocial('linkedin', 'https://www.linkedin.com/company/monologueedu/')} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn" className="w-10 h-10 rounded-xl bg-[#0A66C2] text-white grid place-items-center shadow-md hover:-translate-y-1 transition-transform">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.26 2.37 4.26 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z" /></svg>
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* Platform Links */}
                    <div className="lg:col-span-2">
                        <h4 className="text-sm font-bold text-[var(--text-primary)] mb-4 uppercase tracking-wider">
                            {col2Title}
                        </h4>
                        <ul className="space-y-2.5 text-sm">
                            {col2Links.map((link) => (
                                <li key={link.id || link.label}>
                                    {link.url.startsWith('http') ? (
                                        <a
                                            href={link.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--brand-blue)] hover:translate-x-1 transition-all"
                                        >
                                            <span>{link.label}</span>
                                        </a>
                                    ) : (
                                        <Link
                                            to={link.url}
                                            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--brand-blue)] hover:translate-x-1 transition-all"
                                        >
                                            <span>{link.label}</span>
                                        </Link>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Student Tracks */}
                    <div className="lg:col-span-2">
                        <h4 className="text-sm font-bold text-[var(--text-primary)] mb-4 uppercase tracking-wider">
                            {col3Title}
                        </h4>
                        <ul className="space-y-2.5 text-sm">
                            {col3Links.map((link) => (
                                <li key={link.id || link.label}>
                                    {link.url.startsWith('http') ? (
                                        <a
                                            href={link.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--brand-orange)] hover:translate-x-1 transition-all"
                                        >
                                            <span>{link.label}</span>
                                        </a>
                                    ) : (
                                        <Link
                                            to={link.url}
                                            className="inline-flex items-center gap-1 text-[var(--text-secondary)] hover:text-[var(--brand-orange)] hover:translate-x-1 transition-all"
                                        >
                                            <span>{link.label}</span>
                                        </Link>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Direct Contact & Payments Card */}
                    <div className="lg:col-span-4">
                        <div className="rounded-3xl p-5 bg-[var(--surface)] border border-[var(--border)] shadow-sm space-y-3.5">
                            <div className="flex items-center justify-between">
                                <h4 className="text-sm font-bold text-[var(--text-primary)]">
                                    {col4Title}
                                </h4>
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Verified
                                </span>
                            </div>

                            {phone && (
                                <a
                                    href={`tel:${phone.replace(/\s+/g, '')}`}
                                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand-blue-border)] transition-colors"
                                >
                                    <span className="w-8 h-8 rounded-xl bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] grid place-items-center shrink-0">
                                        <Phone className="w-4 h-4" />
                                    </span>
                                    <span className="font-en-num font-bold text-sm text-[var(--text-primary)]">{phone}</span>
                                </a>
                            )}

                            {email && (
                                <a
                                    href={`mailto:${email}`}
                                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand-orange-border)] transition-colors"
                                >
                                    <span className="w-8 h-8 rounded-xl bg-[var(--brand-orange-soft)] text-[var(--brand-orange)] grid place-items-center shrink-0">
                                        <Mail className="w-4 h-4" />
                                    </span>
                                    <span className="font-en-num text-sm font-medium text-[var(--text-secondary)] truncate">
                                        {email}
                                    </span>
                                </a>
                            )}

                            {address && (
                                <div className="flex items-start gap-2.5 px-1 text-xs text-[var(--text-muted)]">
                                    <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[var(--brand-blue)]" />
                                    <span>{address}</span>
                                </div>
                            )}

                            <div className="flex items-start gap-2.5 px-1 text-xs text-[var(--text-secondary)] font-semibold">
                                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
                                <span>ট্রেড লাইসেন্স: <strong className="font-en-num text-[var(--text-primary)]">TRAD/DNCC/000969/2026</strong></span>
                            </div>

                            <div className="pt-3 border-t border-[var(--border)] text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span>shurjoPay এর মাধ্যমে নিরাপদ পেমেন্ট</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Official shurjoPay Payment Gateway Banner */}
                <div className="relative z-10 pt-6 pb-2">
                    <div className="w-full rounded-2xl bg-white border border-[var(--border)] p-3 sm:p-4 shadow-xs overflow-hidden">
                        <img
                            src="/assets/shurjopay-banner.jpg"
                            alt="Powered by shurjoPay — Supported Payment Gateways"
                            className="w-full h-auto max-h-[150px] object-contain mx-auto block"
                        />
                    </div>
                </div>

                {/* Bottom Copyright & Back-to-Top Bar */}
                <div className="relative z-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-[13px] text-[var(--text-muted)]">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1">
                        <span>{copyrightText}</span>
                    </div>

                    <button
                        type="button"
                        onClick={scrollToTop}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] font-semibold hover:border-[var(--brand-blue-border)] hover:text-[var(--brand-blue)] hover:-translate-y-0.5 transition-all shadow-xs cursor-pointer"
                    >
                        <span>উপরে যাও</span>
                        <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                </div>

                {/* Signature Oversized Subtle Wordmark Watermark */}
                <div
                    aria-hidden="true"
                    className="select-none pointer-events-none mt-4 text-center font-en-num font-extrabold tracking-[-0.05em] leading-[0.82] text-[clamp(2.8rem,11.5vw,9.6rem)] text-[var(--text-primary)]/[0.035] dark:text-white/[0.035] whitespace-nowrap"
                >
                    MONOLOGUE EDU
                </div>
            </div>
        </footer>
    );
};
