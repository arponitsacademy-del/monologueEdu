import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useSettings } from '../../context/SettingsContext';
import { useTheme } from '../../context/ThemeContext';
import { getLocalizedText } from '../../utils/localization';
import { showMotionToast } from '../../utils/motion';
import { apiClient } from '../../api/client';
import {
    Home,
    GraduationCap,
    BookOpen,
    FileText,
    Users,
    ClipboardList,
    Search,
    Menu,
    X,
    LogOut,
    ChevronDown,
    PhoneCall,
    Shield,
    Bell,
    CheckCheck,
    ExternalLink,
    ChevronRight,
    Sun,
    Moon,
    ShoppingBag,
    Globe,
} from 'lucide-react';
import { HeaderMenuItem } from '../../types';

const DEFAULT_NAV_ITEMS: HeaderMenuItem[] = [
    {
        id: '1',
        label: 'হোম',
        label_en: 'Home',
        url: '/',
        is_external: false,
        highlight: false,
    },
    {
        id: '2',
        label: 'কোর্সসমূহ',
        label_en: 'Courses',
        url: '/courses',
        is_external: false,
        highlight: false,
        children: [
            { id: '2-1', label: 'সকল কোর্সসমূহ', label_en: 'All Courses', url: '/courses' },
            { id: '2-2', label: 'HSC একাডেমিক সাইকেল', label_en: 'HSC Academic Cycle', url: '/courses' },
            { id: '2-3', label: 'ইঞ্জিনিয়ারিং ও ভার্সিটি ভর্তি', label_en: 'Engineering & Varsity Admission', url: '/courses' },
            { id: '2-4', label: 'ফ্রি ট্রায়াল ক্লাস', label_en: 'Free Trial Classes', url: '/courses?type=free' },
        ],
    },
    {
        id: '3',
        label: 'বইসমূহ ও বান্ডেল',
        label_en: 'Books & Bundles',
        url: '/courses',
        is_external: false,
        highlight: false,
        children: [
            { id: '3-1', label: 'কম্বো কোর্স বান্ডেল', label_en: 'Combo Course Bundles', url: '/courses' },
            { id: '3-2', label: 'লেকচার শিট ও নোটবুক', label_en: 'Lecture Sheets & Notes', url: '/courses' },
        ],
    },
    {
        id: '4',
        label: 'ফ্রি রিসোর্স',
        label_en: 'Free Resources',
        url: '/courses?type=free',
        is_external: false,
        highlight: false,
    },
    {
        id: '5',
        label: 'ই-বুক ও এক্সাম',
        label_en: 'E-Books & Exams',
        url: '/student/exams',
        is_external: false,
        highlight: true,
    },
    {
        id: '6',
        label: 'যোগাযোগ',
        label_en: 'Contact Us',
        url: '/p/contact',
        is_external: false,
        highlight: false,
    },
];

export const Navbar: React.FC = () => {
    const { user, logout } = useAuth();
    const { language, toggleLanguage } = useLanguage();
    const { settings, loading } = useSettings();
    const { isDark, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
    const [openMobileSubmenuId, setOpenMobileSubmenuId] = useState<string | null>(null);
    const [searchModalOpen, setSearchModalOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [logoError, setLogoError] = useState(false);
    const [notifications, setNotifications] = useState<any[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const [scrollProgress, setScrollProgress] = useState(0);
    const [announcementDismissed, setAnnouncementDismissed] = useState(false);

    const navRef = useRef<HTMLElement | null>(null);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearCloseTimer = () => {
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    };

    const handleDropdownEnter = (id: string) => {
        clearCloseTimer();
        setOpenDropdownId(id);
    };

    const handleDropdownLeave = () => {
        clearCloseTimer();
        closeTimerRef.current = setTimeout(() => {
            setOpenDropdownId(null);
        }, 180);
    };

    const normalizeInternalUrl = (rawUrl?: string) => {
        const trimmed = (rawUrl || '/').trim();
        if (!trimmed || trimmed === '#') return '/';
        if (trimmed.startsWith('/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
            return trimmed;
        }
        return `/${trimmed}`;
    };

    const headerSettings = settings?.header_settings;
    const logoUrl = headerSettings?.logo_url ?? settings?.logo_url ?? '/assets/monologue-logo.png';
    const logoHeight = headerSettings?.logo_height || 40;

    const brandTitle = getLocalizedText(
        headerSettings?.brand_title,
        headerSettings?.brand_title_en,
        language
    ) || (settings?.site_name ? settings.site_name.split(' ')[0] : 'MONOLOGUE');

    const brandSubtitle = getLocalizedText(
        headerSettings?.brand_subtitle,
        headerSettings?.brand_subtitle_en,
        language
    ) || (settings?.site_name && settings.site_name.split(' ').length > 1
        ? settings.site_name.split(' ').slice(1).join(' ')
        : 'EDU');

    const announcementText = getLocalizedText(
        headerSettings?.announcement_text,
        headerSettings?.announcement_text_en,
        language
    );

    const ctaButtonText = getLocalizedText(
        headerSettings?.cta_button_text,
        headerSettings?.cta_button_text_en,
        language
    );

    const menuItems: HeaderMenuItem[] = (headerSettings?.menu_items && headerSettings.menu_items.length > 0)
        ? headerSettings.menu_items
        : DEFAULT_NAV_ITEMS;

    useEffect(() => {
        setLogoError(false);
    }, [logoUrl]);

    useEffect(() => {
        const onScroll = () => {
            const y = window.scrollY;
            setScrolled(y > 24);
            const max = document.documentElement.scrollHeight - window.innerHeight;
            setScrollProgress(max > 0 ? Math.min(100, (y / max) * 100) : 0);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setSearchModalOpen((v) => !v);
            }
            if (e.key === 'Escape') {
                setSearchModalOpen(false);
                setNotifDropdownOpen(false);
                setOpenDropdownId(null);
            }
        };
        const onClickOutside = (e: MouseEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) {
                setOpenDropdownId(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        document.addEventListener('mousedown', onClickOutside);
        return () => {
            clearCloseTimer();
            window.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('mousedown', onClickOutside);
        };
    }, []);

    useEffect(() => {
        setMobileMenuOpen(false);
        setOpenDropdownId(null);
        setOpenMobileSubmenuId(null);
        setSearchModalOpen(false);
        setNotifDropdownOpen(false);
    }, [location.pathname, location.search]);

    useEffect(() => {
        if (!user) return;
        const fetchNotifs = async () => {
            try {
                const { data } = await apiClient.get('/notifications');
                setNotifications(data.data || []);
                const unreadRes = await apiClient.get('/notifications/unread-count');
                setUnreadCount(unreadRes.data.unread_count || 0);
            } catch {}
        };
        fetchNotifs();
        const interval = setInterval(fetchNotifs, 30000);
        return () => clearInterval(interval);
    }, [user]);

    const markAllRead = async () => {
        try {
            await apiClient.post('/notifications/read-all');
            setUnreadCount(0);
            setNotifications(prev => prev.map(n => ({ ...n, read_at: new Date().toISOString() })));
        } catch {}
    };

    const handleNotificationClick = async (n: any) => {
        try {
            if (!n.read_at) {
                await apiClient.post(`/notifications/${n.id}/read`);
                setNotifications(prev => prev.map(item => item.id === n.id ? { ...item, read_at: new Date().toISOString() } : item));
                setUnreadCount(prev => Math.max(0, prev - 1));
            }
        } catch {}
        setNotifDropdownOpen(false);
        const targetLink = n.data?.link || n.link;
        if (targetLink) {
            navigate(targetLink);
        }
    };

    const getDashboardPath = () => {
        if (!user) return '/login';
        if (user.role === 'admin' || Boolean(user.custom_role_id || user.custom_role)) return '/admin';
        if (user.role === 'teacher') return '/teacher';
        return '/student';
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            navigate(`/courses?search=${encodeURIComponent(searchQuery.trim())}`);
            setSearchModalOpen(false);
            setSearchQuery('');
        }
    };

    const isHome = location.pathname === '/';

    // Sub-Header Banner Dismissal State (preserves existing admin banner setting)
    const bannerKey = `${headerSettings?.banner_image_url || ''}_${headerSettings?.banner_title || ''}_${headerSettings?.banner_bg_color || ''}`;
    const [bannerDismissed, setBannerDismissed] = useState<boolean>(() => {
        try {
            return sessionStorage.getItem(`monologue_header_banner_dismissed_${bannerKey}`) === 'true';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            const isDismissed = sessionStorage.getItem(`monologue_header_banner_dismissed_${bannerKey}`) === 'true';
            setBannerDismissed(isDismissed);
        } catch {
            setBannerDismissed(false);
        }
    }, [bannerKey]);

    const handleDismissBanner = () => {
        setBannerDismissed(true);
        try {
            sessionStorage.setItem(`monologue_header_banner_dismissed_${bannerKey}`, 'true');
        } catch {}
    };

    const shouldShowBanner = Boolean(
        headerSettings?.banner_enabled &&
        !bannerDismissed &&
        (headerSettings?.banner_show_on === 'home' ? isHome : true)
    );

    const getNavIcon = (item: HeaderMenuItem, active: boolean) => {
        const cls = `w-3.5 h-3.5 ${active ? 'text-[var(--brand-orange)]' : 'opacity-70'}`;
        if (item.url === '/') return <Home className={cls} />;
        if (item.url.includes('course')) return <GraduationCap className={cls} />;
        if (item.label.includes('বই') || item.label.toLowerCase().includes('book')) return <ShoppingBag className={cls} />;
        if (item.url.includes('exam')) return <FileText className={cls} />;
        if (item.url.includes('contact')) return <Users className={cls} />;
        return <BookOpen className={cls} />;
    };

    const isItemActive = (item: HeaderMenuItem) => {
        if (item.url === '/') return location.pathname === '/';
        const cleanUrl = item.url.split('?')[0];
        return cleanUrl !== '/' && location.pathname.startsWith(cleanUrl);
    };

    return (
        <>
            {/* Top Slim Live Status & Announcement Strip */}
            {!announcementDismissed && (
                <div
                    style={headerSettings?.announcement_enabled && headerSettings.announcement_bg ? { backgroundColor: headerSettings.announcement_bg } : undefined}
                    className="relative z-[60] bg-gradient-to-r from-[#0B1120] via-[#1E3A8A] to-[#9A3412] text-white text-xs sm:text-[13px] font-medium"
                >
                    <div className="max-w-[1240px] mx-auto px-4 pr-11 py-2 flex items-center justify-center gap-2 sm:gap-3 flex-wrap text-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                            <span className="relative w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-ring" />
                            {language === 'en' ? 'LIVE BATCH' : 'ভর্তি চলছে'}
                        </span>
                        <span className="text-white/95">
                            {headerSettings?.announcement_enabled && announcementText
                                ? announcementText
                                : language === 'en'
                                ? 'HSC, DU Admission & Job Prep live batches are now open!'
                                : 'HSC, DU অ্যাডমিশন ও জব প্রস্তুতির নতুন লাইভ ব্যাচে ভর্তি চলছে!'}
                        </span>
                        <Link
                            to={headerSettings?.announcement_enabled && headerSettings.announcement_link ? headerSettings.announcement_link : '/courses'}
                            className="inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 transition-colors"
                        >
                            <span>{language === 'en' ? 'View Courses' : 'কোর্সগুলো দেখুন'}</span>
                            <ChevronRight className="w-3 h-3" />
                        </Link>
                    </div>
                    <button
                        type="button"
                        onClick={() => setAnnouncementDismissed(true)}
                        aria-label="Close announcement"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full grid place-items-center text-white/75 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Signature Floating Glass Island Header */}
            <header
                className={`${headerSettings?.sticky !== false ? 'sticky top-0' : 'relative'} z-50 transition-all duration-300 ${
                    scrolled ? 'pt-2 px-3 sm:px-5' : 'pt-3 px-3 sm:px-5'
                }`}
            >
                <div
                    className={`header-island relative max-w-[1260px] mx-auto rounded-[22px] border border-[var(--border)] transition-all duration-300 ${
                        scrolled ? 'h-[64px]' : 'h-[70px]'
                    }`}
                >
                    {/* Ambient Corner Brand Sheen (contained safely inside rounded mask) */}
                    <div className="pointer-events-none absolute inset-0 rounded-[22px] overflow-hidden">
                        <div
                            aria-hidden="true"
                            className="absolute -left-16 -top-12 w-48 h-28 rounded-full bg-blue-500/12 blur-2xl"
                        />
                        <div
                            aria-hidden="true"
                            className="absolute -right-16 -top-12 w-48 h-28 rounded-full bg-orange-500/12 blur-2xl"
                        />
                        {/* Hairline Gradient Scroll Progress Beam */}
                        <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-transparent">
                            <div
                                className="h-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#F97316] transition-[width] duration-75"
                                style={{ width: `${scrollProgress}%` }}
                            />
                        </div>
                    </div>

                    <div className="relative h-full px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
                        {/* Brand Signature Mark — Unmodified Official Logo */}
                        <Link to="/" className="flex items-center shrink-0 group">
                            {logoUrl && !logoError ? (
                                <img
                                    src={logoUrl}
                                    alt={settings?.site_name || 'Monologue Edu'}
                                    onError={() => setLogoError(true)}
                                    style={{ maxHeight: `${Math.min(logoHeight, 44)}px` }}
                                    className="h-9 sm:h-10 w-auto max-w-[175px] object-contain transition-transform duration-300 group-hover:scale-105"
                                />
                            ) : loading ? (
                                <div className="h-9 w-28 shrink-0" />
                            ) : (
                                <div className="flex items-center gap-2">
                                    <div className="w-9 h-9 rounded-xl bg-[var(--brand-blue)] text-white flex items-center justify-center font-black shadow-sm">
                                        <GraduationCap className="w-5 h-5" />
                                    </div>
                                    <div className="flex flex-col leading-none">
                                        <span className="text-base font-extrabold tracking-tight text-[var(--brand-blue)]">
                                            {brandTitle}
                                        </span>
                                        <span className="text-[10px] font-extrabold tracking-widest text-[var(--brand-orange)]">
                                            {brandSubtitle}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </Link>

                        {/* Center Segmented Floating Navigation Dock (Desktop) */}
                        <nav
                            ref={navRef}
                            aria-label="Primary Navigation"
                            className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-[var(--bg-subtle)]/90 border border-[var(--border)] shadow-inner relative z-[70]"
                        >
                            {menuItems.map((item) => {
                                const hasChildren = Boolean(item.children && item.children.length > 0);
                                const active = isItemActive(item);
                                const isOpen = openDropdownId === item.id;
                                const itemLabel = getLocalizedText(item.label, item.label_en, language) || item.label;

                                if (hasChildren) {
                                    return (
                                        <div
                                            key={item.id}
                                            className={`relative ${isOpen ? 'z-[80]' : 'z-10'}`}
                                            onMouseEnter={() => handleDropdownEnter(item.id)}
                                            onMouseLeave={handleDropdownLeave}
                                        >
                                            <button
                                                type="button"
                                                aria-expanded={isOpen}
                                                aria-haspopup="menu"
                                                onClick={() => {
                                                    clearCloseTimer();
                                                    setOpenDropdownId((prev) => (prev === item.id ? null : item.id));
                                                }}
                                                className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13.5px] font-semibold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                                                    active || isOpen
                                                        ? 'bg-[var(--surface)] text-[var(--brand-blue)] shadow-sm ring-1 ring-[var(--border)]'
                                                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]/60'
                                                }`}
                                            >
                                                {getNavIcon(item, active || isOpen)}
                                                <span>{itemLabel}</span>
                                                <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[var(--brand-orange)]' : ''}`} />
                                                {active && (
                                                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-[3px] rounded-full bg-gradient-to-r from-[var(--brand-blue)] to-[var(--brand-orange)]" />
                                                )}
                                            </button>

                                            {isOpen && (
                                                <div
                                                    role="menu"
                                                    onMouseEnter={() => handleDropdownEnter(item.id)}
                                                    onMouseLeave={handleDropdownLeave}
                                                    className="absolute left-0 top-full pt-2.5 min-w-[240px] w-max max-w-xs z-[120]"
                                                >
                                                    <div className="bg-[var(--surface)] rounded-2xl shadow-2xl border border-[var(--border)] py-2 animate-pop-in">
                                                        {item.children!.map((sub) => {
                                                            const subLabel = getLocalizedText(sub.label, sub.label_en, language) || sub.label;
                                                            const subUrl = normalizeInternalUrl(sub.url);
                                                            const isExt = Boolean(
                                                                sub.is_external ||
                                                                subUrl.startsWith('http://') ||
                                                                subUrl.startsWith('https://') ||
                                                                subUrl.startsWith('mailto:') ||
                                                                subUrl.startsWith('tel:')
                                                            );
                                                            return isExt ? (
                                                                <a
                                                                    key={sub.id}
                                                                    href={subUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    onClick={() => setOpenDropdownId(null)}
                                                                    className="flex items-center justify-between gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--brand-blue-soft)] hover:text-[var(--brand-blue)] transition-colors cursor-pointer"
                                                                >
                                                                    <span>{subLabel}</span>
                                                                    <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                                                                </a>
                                                            ) : (
                                                                <Link
                                                                    key={sub.id}
                                                                    to={subUrl}
                                                                    onClick={() => setOpenDropdownId(null)}
                                                                    className="flex items-center justify-between gap-2.5 px-4 py-2.5 text-[13px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--brand-blue-soft)] hover:text-[var(--brand-blue)] transition-colors cursor-pointer"
                                                                >
                                                                    <span>{subLabel}</span>
                                                                    <ChevronRight className="w-3.5 h-3.5 opacity-45 shrink-0" />
                                                                </Link>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                }

                                if (item.is_external || item.url.startsWith('http')) {
                                    return (
                                        <a
                                            key={item.id}
                                            href={item.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13.5px] font-semibold whitespace-nowrap text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]/60 transition-all duration-200"
                                        >
                                            {getNavIcon(item, false)}
                                            <span>{itemLabel}</span>
                                            <ExternalLink className="w-3 h-3 opacity-60" />
                                        </a>
                                    );
                                }

                                return (
                                    <Link
                                        key={item.id}
                                        to={item.url}
                                        className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13.5px] font-semibold whitespace-nowrap transition-all duration-200 ${
                                            active
                                                ? 'bg-[var(--surface)] text-[var(--brand-blue)] shadow-sm ring-1 ring-[var(--border)]'
                                                : item.highlight
                                                ? 'text-[var(--brand-orange)] hover:bg-[var(--surface)]/80'
                                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface)]/60'
                                        }`}
                                    >
                                        {getNavIcon(item, active)}
                                        <span>{itemLabel}</span>
                                        {active && (
                                            <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-[3px] rounded-full bg-gradient-to-r from-[var(--brand-blue)] to-[var(--brand-orange)]" />
                                        )}
                                    </Link>
                                );
                            })}
                        </nav>

                        {/* Right Utility Command Dock */}
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {/* Search Pill */}
                            <button
                                type="button"
                                onClick={() => setSearchModalOpen(true)}
                                aria-label="Quick Search"
                                className="hidden xl:flex items-center gap-2 h-9 px-3.5 rounded-full border border-[var(--border)] bg-[var(--bg)]/80 hover:border-[var(--brand-blue-border)] hover:bg-[var(--brand-blue-soft)] text-[var(--text-muted)] hover:text-[var(--brand-blue)] text-xs font-semibold transition-all cursor-pointer"
                            >
                                <Search className="w-3.5 h-3.5" />
                                <span>খুঁজো...</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSearchModalOpen(true)}
                                aria-label="Search"
                                className="xl:hidden w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] grid place-items-center text-[var(--text-secondary)] hover:text-[var(--brand-blue)] hover:border-[var(--brand-blue-border)] transition-all cursor-pointer"
                            >
                                <Search className="w-4 h-4" />
                            </button>

                            {/* Language Pill */}
                            <button
                                type="button"
                                onClick={() => {
                                    const nextLang = language === 'bn' ? 'en' : 'bn';
                                    toggleLanguage();
                                    showMotionToast(nextLang === 'en' ? 'Switched to English' : 'বাংলা ভাষা চালু হয়েছে');
                                }}
                                aria-label="Switch language"
                                className="hidden sm:inline-flex items-center gap-1 h-9 px-2.5 rounded-full border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand-blue-border)] hover:bg-[var(--brand-blue-soft)] text-[var(--text-primary)] hover:text-[var(--brand-blue)] text-xs font-en-num font-bold transition-all cursor-pointer"
                            >
                                <Globe className="w-3.5 h-3.5" />
                                <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
                            </button>

                            {/* Theme Toggle */}
                            {headerSettings?.show_theme_toggle !== false && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const nextDark = !isDark;
                                        toggleTheme();
                                        showMotionToast(nextDark ? 'ডার্ক মোড চালু হয়েছে 🌙' : 'লাইট মোড চালু হয়েছে ☀️');
                                    }}
                                    aria-label="Toggle theme"
                                    title={isDark ? 'লাইট মোড' : 'ডার্ক মোড'}
                                    className="w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] grid place-items-center text-[var(--text-secondary)] hover:text-[var(--brand-orange)] hover:border-[var(--brand-orange-border)] hover:rotate-12 transition-all duration-300 cursor-pointer"
                                >
                                    {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                                </button>
                            )}

                            {/* Optional Custom Header CTA Button */}
                            {headerSettings?.cta_button_enabled && ctaButtonText && (
                                headerSettings.cta_button_link?.startsWith('http') ? (
                                    <a
                                        href={headerSettings.cta_button_link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="hidden md:inline-flex items-center gap-1 h-9 px-3.5 rounded-full text-xs font-bold text-[var(--brand-orange)] bg-[var(--brand-orange-soft)] border border-[var(--brand-orange-border)] hover:brightness-95 transition-all"
                                    >
                                        <span>{ctaButtonText}</span>
                                    </a>
                                ) : (
                                    <Link
                                        to={headerSettings.cta_button_link || '/courses'}
                                        className="hidden md:inline-flex items-center gap-1 h-9 px-3.5 rounded-full text-xs font-bold text-[var(--brand-orange)] bg-[var(--brand-orange-soft)] border border-[var(--brand-orange-border)] hover:brightness-95 transition-all"
                                    >
                                        <span>{ctaButtonText}</span>
                                    </Link>
                                )
                            )}

                            {/* Authentication & Notifications */}
                            {user ? (
                                <div className="flex items-center gap-1.5">
                                    {/* Notification Bell */}
                                    <div className="relative">
                                        <button
                                            type="button"
                                            onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                                            className="relative w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] grid place-items-center text-[var(--text-secondary)] hover:text-[var(--brand-blue)] hover:border-[var(--brand-blue-border)] transition-all cursor-pointer"
                                            title="নোটিফিকেশনসমূহ"
                                        >
                                            <Bell className="w-4 h-4" />
                                            {unreadCount > 0 && (
                                                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--brand-orange)] text-white text-[9px] font-en-num font-extrabold grid place-items-center border-2 border-[var(--surface)]">
                                                    {unreadCount}
                                                </span>
                                            )}
                                        </button>

                                        {notifDropdownOpen && (
                                            <div
                                                className="absolute right-0 mt-2 w-72 sm:w-80 bg-[var(--surface)] rounded-2xl shadow-2xl border border-[var(--border)] py-2 z-50 animate-pop-in"
                                                onMouseLeave={() => setNotifDropdownOpen(false)}
                                            >
                                                <div className="px-4 py-2 border-b border-[var(--border)] flex items-center justify-between">
                                                    <span className="text-xs font-bold text-[var(--text-primary)]">নোটিফিকেশনসমূহ</span>
                                                    {unreadCount > 0 && (
                                                        <button
                                                            onClick={markAllRead}
                                                            className="text-[10px] font-bold text-[var(--brand-blue)] hover:underline flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <CheckCheck className="w-3 h-3" />
                                                            <span>পড়েছি চিহ্নিত করুন</span>
                                                        </button>
                                                    )}
                                                </div>
                                                <div className="max-h-60 overflow-y-auto divide-y divide-[var(--border)]">
                                                    {notifications.length === 0 ? (
                                                        <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                                                            কোনো নতুন নোটিফিকেশন নেই
                                                        </div>
                                                    ) : (
                                                        notifications.slice(0, 8).map((n) => (
                                                            <div
                                                                key={n.id}
                                                                onClick={() => handleNotificationClick(n)}
                                                                className={`p-3 hover:bg-[var(--bg)] transition-colors cursor-pointer ${
                                                                    !n.read_at ? 'bg-[var(--brand-blue-soft)]' : ''
                                                                }`}
                                                            >
                                                                <div className="flex items-center justify-between gap-1">
                                                                    <p className="text-xs font-bold text-[var(--text-primary)] line-clamp-1">
                                                                        {n.data?.title || n.title || 'বিজ্ঞপ্তি'}
                                                                    </p>
                                                                    {!n.read_at && (
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand-blue)] shrink-0" />
                                                                    )}
                                                                </div>
                                                                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                                                                    {n.data?.message || n.message}
                                                                </p>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* User Dashboard Chip */}
                                    <Link
                                        to={getDashboardPath()}
                                        className="hidden sm:inline-flex items-center gap-2 h-9 pl-1.5 pr-3 rounded-full bg-[var(--brand-blue-soft)] border border-[var(--brand-blue-border)] text-[var(--brand-blue)] dark:text-blue-200 text-xs font-bold whitespace-nowrap hover:brightness-95 transition-all"
                                        title={user.role === 'admin' ? 'অ্যাডমিন প্যানেলে যান' : 'ড্যাশবোর্ডে যান'}
                                    >
                                        <span className="w-6 h-6 rounded-full bg-[var(--brand-blue)] text-white grid place-items-center font-en-num text-[11px]">
                                            {user.name.trim().charAt(0).toUpperCase()}
                                        </span>
                                        <span className="max-w-[96px] truncate">{user.name.trim().split(/\s+/)[0]}</span>
                                    </Link>

                                    {/* Quick Logout */}
                                    <button
                                        type="button"
                                        onClick={logout}
                                        className="w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] grid place-items-center text-[var(--text-muted)] hover:text-rose-500 hover:border-rose-300 transition-all cursor-pointer"
                                        title="লগআউট"
                                    >
                                        <LogOut className="w-4 h-4" />
                                    </button>
                                </div>
                            ) : (
                                <Link
                                    to="/login"
                                    className="hidden sm:inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-[13px] font-semibold shadow-glow-blue hover:-translate-y-0.5 transition-all whitespace-nowrap"
                                >
                                    <span>{language === 'en' ? 'Log in' : 'লগইন'}</span>
                                </Link>
                            )}

                            {/* Mobile Hamburger */}
                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen((v) => !v)}
                                aria-label="Toggle menu"
                                className="lg:hidden w-9 h-9 rounded-full border border-[var(--border)] bg-[var(--surface)] grid place-items-center text-[var(--text-primary)] cursor-pointer"
                            >
                                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Sleek Glass Mobile Drawer */}
                {mobileMenuOpen && (
                    <div className="lg:hidden max-w-[1260px] mx-auto mt-2 rounded-[22px] border border-[var(--border)] header-island p-4 animate-pop-in">
                        <nav className="grid gap-1.5 mb-3">
                            {menuItems.map((item) => {
                                const itemLabel = getLocalizedText(item.label, item.label_en, language) || item.label;
                                const active = isItemActive(item);
                                const hasChildren = Boolean(item.children && item.children.length > 0);

                                return (
                                    <div key={item.id} className="space-y-1">
                                        {hasChildren ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setOpenMobileSubmenuId((prev) => (prev === item.id ? null : item.id))
                                                }
                                                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-[15px] font-semibold transition-colors cursor-pointer ${
                                                    active || openMobileSubmenuId === item.id
                                                        ? 'bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] border border-[var(--brand-blue-border)]'
                                                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                                                }`}
                                            >
                                                <span className="flex items-center gap-3">
                                                    <span className={`w-8 h-8 rounded-xl grid place-items-center ${active || openMobileSubmenuId === item.id ? 'bg-[var(--brand-blue)] text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'}`}>
                                                        {getNavIcon(item, active || openMobileSubmenuId === item.id)}
                                                    </span>
                                                    <span>{itemLabel}</span>
                                                </span>
                                                <ChevronDown className={`w-4 h-4 transition-transform ${openMobileSubmenuId === item.id ? 'rotate-180' : ''}`} />
                                            </button>
                                        ) : item.is_external || item.url.startsWith('http') ? (
                                            <a
                                                href={item.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                onClick={() => setMobileMenuOpen(false)}
                                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-[15px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                                            >
                                                <span className="flex items-center gap-3">
                                                    <span className="w-8 h-8 rounded-xl grid place-items-center bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                                                        {getNavIcon(item, false)}
                                                    </span>
                                                    <span>{itemLabel}</span>
                                                </span>
                                                <ExternalLink className="w-3.5 h-3.5 opacity-60" />
                                            </a>
                                        ) : (
                                            <Link
                                                to={normalizeInternalUrl(item.url)}
                                                onClick={() => setMobileMenuOpen(false)}
                                                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-[15px] font-semibold transition-colors ${
                                                    active
                                                        ? 'bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] border border-[var(--brand-blue-border)]'
                                                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                                                }`}
                                            >
                                                <span className={`w-8 h-8 rounded-xl grid place-items-center ${active ? 'bg-[var(--brand-blue)] text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'}`}>
                                                    {getNavIcon(item, active)}
                                                </span>
                                                <span>{itemLabel}</span>
                                            </Link>
                                        )}

                                        {hasChildren && openMobileSubmenuId === item.id && (
                                            <div className="pl-12 pr-2 py-1 space-y-1">
                                                {item.children!.map((sub) => {
                                                    const subLabel = getLocalizedText(sub.label, sub.label_en, language) || sub.label;
                                                    const subUrl = normalizeInternalUrl(sub.url);
                                                    const isExt = Boolean(sub.is_external || subUrl.startsWith('http://') || subUrl.startsWith('https://'));
                                                    return isExt ? (
                                                        <a
                                                            key={sub.id}
                                                            href={subUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            onClick={() => setMobileMenuOpen(false)}
                                                            className="flex items-center justify-between py-2 px-3 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--brand-blue)]"
                                                        >
                                                            <span>• {subLabel}</span>
                                                            <ExternalLink className="w-3 h-3 opacity-60" />
                                                        </a>
                                                    ) : (
                                                        <Link
                                                            key={sub.id}
                                                            to={subUrl}
                                                            onClick={() => setMobileMenuOpen(false)}
                                                            className="block py-2 px-3 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--brand-blue)]"
                                                        >
                                                            • {subLabel}
                                                        </Link>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </nav>

                        <div className="pt-3 border-t border-[var(--border)] flex items-center gap-2">
                            {user ? (
                                <>
                                    <Link
                                        to={getDashboardPath()}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-full bg-[var(--brand-blue)] text-white text-sm font-semibold shadow-glow-blue"
                                    >
                                        <Shield className="w-4 h-4" />
                                        <span>{user.role === 'admin' ? 'অ্যাডমিন প্যানেল' : `ড্যাশবোর্ড (${user.name.split(' ')[0]})`}</span>
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMobileMenuOpen(false);
                                            logout();
                                        }}
                                        className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 grid place-items-center cursor-pointer"
                                        title="লগআউট"
                                    >
                                        <LogOut className="w-4 h-4" />
                                    </button>
                                </>
                            ) : (
                                <div className="grid grid-cols-2 gap-2 w-full">
                                    <button
                                        type="button"
                                        onClick={() => toggleLanguage()}
                                        className="flex items-center justify-center gap-1.5 h-10 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-bold text-[var(--text-primary)] cursor-pointer"
                                    >
                                        <Globe className="w-4 h-4" />
                                        <span>{language === 'bn' ? 'English (EN)' : 'বাংলা (BN)'}</span>
                                    </button>
                                    <Link
                                        to="/login"
                                        onClick={() => setMobileMenuOpen(false)}
                                        className="flex items-center justify-center gap-1.5 h-10 rounded-full bg-[var(--brand-blue)] text-white text-sm font-semibold shadow-glow-blue"
                                    >
                                        <span>{language === 'en' ? 'Log in' : 'লগইন'}</span>
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </header>

            {/* Optional Sub-Header Admin Promotional Banner (Preserved 100%) */}
            {shouldShowBanner && (
                <div
                    style={{
                        backgroundColor: headerSettings?.banner_bg_color || '#1E3A8A',
                        color: headerSettings?.banner_text_color || '#ffffff',
                    }}
                    className="w-full relative shadow-xs overflow-hidden border-b border-black/10 z-40 mt-2 transition-all duration-300"
                >
                    {headerSettings?.banner_mode !== 'text' && headerSettings?.banner_image_url ? (
                        headerSettings.banner_link ? (
                            headerSettings.banner_link.startsWith('http') ? (
                                <a
                                    href={headerSettings.banner_link}
                                    target={headerSettings.banner_link_open_new_tab ? '_blank' : '_self'}
                                    rel={headerSettings.banner_link_open_new_tab ? 'noopener noreferrer' : undefined}
                                    className="block relative w-full h-[55px] sm:h-[70px] md:h-[80px] lg:h-[85px] group overflow-hidden"
                                >
                                    <img
                                        src={headerSettings.banner_image_url}
                                        alt={headerSettings.banner_title || 'Promotional Banner'}
                                        className="w-full h-full object-cover sm:object-contain object-center mx-auto transition-transform duration-300 group-hover:scale-[1.008]"
                                    />
                                </a>
                            ) : (
                                <Link
                                    to={headerSettings.banner_link}
                                    className="block relative w-full h-[55px] sm:h-[70px] md:h-[80px] lg:h-[85px] group overflow-hidden"
                                >
                                    <img
                                        src={headerSettings.banner_image_url}
                                        alt={headerSettings.banner_title || 'Promotional Banner'}
                                        className="w-full h-full object-cover sm:object-contain object-center mx-auto transition-transform duration-300 group-hover:scale-[1.008]"
                                    />
                                </Link>
                            )
                        ) : (
                            <div className="relative w-full h-[55px] sm:h-[70px] md:h-[80px] lg:h-[85px] overflow-hidden">
                                <img
                                    src={headerSettings.banner_image_url}
                                    alt={headerSettings.banner_title || 'Promotional Banner'}
                                    className="w-full h-full object-cover sm:object-contain object-center mx-auto"
                                />
                            </div>
                        )
                    ) : (
                        <div className="py-2.5 sm:py-3 px-4 sm:px-6 lg:px-8">
                            <div className="max-w-[1240px] mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm">
                                <div className="flex items-center gap-2.5 min-w-0 pr-6 sm:pr-0">
                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                                    <span className="font-extrabold truncate text-white">
                                        {headerSettings?.banner_title || 'নতুন ব্যাচে প্রথম ক্লাস একদম ফ্রি!'}
                                    </span>
                                    {headerSettings?.banner_subtitle && (
                                        <span className="hidden md:inline text-xs text-white/90 truncate font-medium">
                                            • {headerSettings.banner_subtitle}
                                        </span>
                                    )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {headerSettings?.banner_btn_text && (
                                        headerSettings.banner_btn_link?.startsWith('http') ? (
                                            <a
                                                href={headerSettings.banner_btn_link}
                                                target={headerSettings.banner_link_open_new_tab ? '_blank' : '_self'}
                                                rel={headerSettings.banner_link_open_new_tab ? 'noopener noreferrer' : undefined}
                                                style={{
                                                    backgroundColor: headerSettings.banner_btn_bg || '#FD731C',
                                                    color: headerSettings.banner_btn_text_color || '#ffffff',
                                                }}
                                                className="px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs hover:brightness-110 transition-all flex items-center gap-1"
                                            >
                                                <span>{headerSettings.banner_btn_text}</span>
                                                <ChevronRight className="w-3.5 h-3.5" />
                                            </a>
                                        ) : (
                                            <Link
                                                to={headerSettings.banner_btn_link || headerSettings.banner_link || '/courses'}
                                                style={{
                                                    backgroundColor: headerSettings.banner_btn_bg || '#FD731C',
                                                    color: headerSettings.banner_btn_text_color || '#ffffff',
                                                }}
                                                className="px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs hover:brightness-110 transition-all flex items-center gap-1"
                                            >
                                                <span>{headerSettings.banner_btn_text}</span>
                                                <ChevronRight className="w-3.5 h-3.5" />
                                            </Link>
                                        )
                                    )}

                                    {headerSettings?.banner_secondary_text && (
                                        headerSettings.banner_secondary_link ? (
                                            <a
                                                href={headerSettings.banner_secondary_link}
                                                className="hidden lg:flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors"
                                            >
                                                <PhoneCall className="w-3.5 h-3.5" />
                                                <span>{headerSettings.banner_secondary_text}</span>
                                            </a>
                                        ) : (
                                            <span className="hidden lg:flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/15 text-white text-xs font-bold">
                                                <PhoneCall className="w-3.5 h-3.5" />
                                                <span>{headerSettings.banner_secondary_text}</span>
                                            </span>
                                        )
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {headerSettings?.banner_closeable !== false && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                handleDismissBanner();
                            }}
                            className="absolute top-1/2 -translate-y-1/2 right-2 sm:right-4 w-6 h-6 rounded-full bg-black/40 hover:bg-black/75 text-white flex items-center justify-center transition-all cursor-pointer z-30"
                            title="ব্যানার বন্ধ করুন"
                            aria-label="Close banner"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            )}

            {/* Quick Search Modal (Ctrl + K) */}
            {searchModalOpen && (
                <div
                    className="fixed inset-0 z-[180] bg-slate-950/55 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
                    onClick={() => setSearchModalOpen(false)}
                >
                    <div
                        className="w-full max-w-[560px] rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-2xl overflow-hidden animate-pop-in"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleSearchSubmit}>
                            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border)]">
                                <Search className="w-5 h-5 text-[var(--brand-blue)] shrink-0" />
                                <input
                                    type="text"
                                    autoFocus
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="কোর্স, বিষয় বা শিক্ষকের নাম লিখো..."
                                    className="flex-1 bg-transparent text-sm outline-none text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                                />
                                <button
                                    type="button"
                                    onClick={() => setSearchModalOpen(false)}
                                    className="text-xs font-en-num font-bold px-2 py-1 rounded-lg bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer"
                                >
                                    ESC
                                </button>
                            </div>
                            <div className="p-4 flex items-center justify-between gap-3 bg-[var(--bg)]">
                                <span className="text-xs text-[var(--text-muted)]">
                                    উদাহরণ: HSC, DU B-Unit, Physics, English...
                                </span>
                                <button
                                    type="submit"
                                    className="px-5 py-2 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-xs font-bold shadow-glow-blue transition-all cursor-pointer"
                                >
                                    খুঁজুন →
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
};
