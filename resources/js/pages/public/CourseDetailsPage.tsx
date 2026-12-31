import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { apiClient, formatBDT, getImageUrl } from '../../api/client';
import { Course } from '../../types';
import { MathView } from '../../components/shared/MathView';
import { useAuth } from '../../context/AuthContext';
import { burstConfetti, showMotionToast } from '../../utils/motion';
import {
    BookOpen,
    Users,
    Clock,
    Play,
    PlayCircle,
    Check,
    Lock,
    ChevronDown,
    ChevronUp,
    ArrowRight,
    FileText,
    ExternalLink,
    X,
    Copy,
    Key,
    HelpCircle,
    Minus,
    MonitorSmartphone,
    Video,
    ShieldCheck,
} from 'lucide-react';

const DEFAULT_FEATURES = [
    'Full HD ভিডিও লেকচার ও লাইভ ডিসকাশন',
    'অধ্যায়ভিত্তিক PDF লেকচার শিট ও প্র্যাকটিস নোট',
    'অভিজ্ঞ মেন্টরদের সরাসরি ডাউট সলভিং সাপোর্ট',
    'মোবাইল ও ল্যাপটপ—যেকোনো ডিভাইস থেকে অ্যাক্সেস',
];

export const CourseDetailsPage: React.FC = () => {
    const { slug } = useParams<{ slug: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [course, setCourse] = useState<Course | null>(null);
    const [isEnrolled, setIsEnrolled] = useState(false);
    const [accessKey, setAccessKey] = useState<string | null>(null);
    const [copiedAccessKey, setCopiedAccessKey] = useState(false);
    const [loading, setLoading] = useState(true);
    const [openSections, setOpenSections] = useState<Record<number, boolean>>({});
    const [enrollingFree, setEnrollingFree] = useState(false);
    const [copiedCoupon, setCopiedCoupon] = useState(false);
    const [showHowToBuyModal, setShowHowToBuyModal] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    const [timeLeft, setTimeLeft] = useState({
        days: 18,
        hours: 20,
        minutes: 10,
        seconds: 28,
    });

    useEffect(() => {
        if (!course?.enable_discount_timer) return;

        const updateTimer = () => {
            if (course?.discount_deadline) {
                const diff = new Date(course.discount_deadline).getTime() - new Date().getTime();
                if (diff > 0) {
                    setTimeLeft({
                        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
                        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
                        minutes: Math.floor((diff / 1000 / 60) % 60),
                        seconds: Math.floor((diff / 1000) % 60),
                    });
                    return;
                } else {
                    setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
                    return;
                }
            }
            const now = new Date();
            const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 18, 23, 59, 59);
            const diff = Math.max(0, target.getTime() - now.getTime());
            setTimeLeft({
                days: Math.floor(diff / (1000 * 60 * 60 * 24)),
                hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
                minutes: Math.floor((diff / 1000 / 60) % 60),
                seconds: Math.floor((diff / 1000) % 60),
            });
        };

        updateTimer();
        const interval = setInterval(updateTimer, 1000);
        return () => clearInterval(interval);
    }, [course?.enable_discount_timer, course?.discount_deadline]);

    useEffect(() => {
        const fetchCourse = async () => {
            try {
                const { data } = await apiClient.get(`/courses/${slug}`);
                setCourse(data.course);
                setIsEnrolled(data.is_enrolled || false);
                setAccessKey(data.access_key || null);
                if (data.course?.sections) {
                    const expanded: Record<number, boolean> = {};
                    data.course.sections.forEach((s: any, idx: number) => {
                        expanded[s.id] = idx === 0;
                    });
                    setOpenSections(expanded);
                }
            } catch {
                navigate('/courses');
            } finally {
                setLoading(false);
            }
        };
        fetchCourse();
    }, [slug]);

    const handleCopyAccessKey = (key: string) => {
        navigator.clipboard?.writeText(key);
        setCopiedAccessKey(true);
        showMotionToast('অ্যাক্সেস কী কপি হয়েছে! 📋');
        setTimeout(() => setCopiedAccessKey(false), 2500);
    };

    const toggleSection = (id: number) => {
        setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleFreeEnroll = async () => {
        if (!user) {
            navigate('/login');
            return;
        }
        if (!course) return;

        setEnrollingFree(true);
        try {
            await apiClient.post(`/courses/${course.id}/enroll-free`);
            setIsEnrolled(true);
            const firstLesson = course.sections?.[0]?.lessons?.[0];
            if (firstLesson) {
                navigate(`/learning/${course.id}/lessons/${firstLesson.id}`);
            } else {
                navigate('/student/my-courses');
            }
        } catch (err: any) {
            alert(err.response?.data?.message || 'Enrollment failed.');
        } finally {
            setEnrollingFree(false);
        }
    };

    if (loading) {
        return (
            <div className="max-w-[1240px] mx-auto px-5 py-16 animate-pulse space-y-8">
                <div className="h-10 bg-[var(--bg-subtle)] rounded-xl w-2/3" />
                <div className="h-5 bg-[var(--bg-subtle)] rounded w-1/3" />
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_364px] gap-8">
                    <div className="h-96 bg-[var(--bg-subtle)] rounded-3xl" />
                    <div className="h-96 bg-[var(--bg-subtle)] rounded-3xl" />
                </div>
            </div>
        );
    }

    if (!course) return null;

    const allInstructors: any[] =
        course.instructors && course.instructors.length > 0
            ? course.instructors
            : course.instructor
            ? [course.instructor]
            : [];

    const firstLessonId = course.sections?.[0]?.lessons?.[0]?.id;
    const firstPreviewLesson = course.sections
        ?.flatMap((s) => s.lessons || [])
        .find((l) => l.is_preview);
    const totalEnrolled = (course.fake_enrollment_count || 0) + (course.enrollments_count || 0);
    const courseFeatures =
        course.features && course.features.length > 0
            ? course.features.filter((f: any) => typeof f === 'string' && f.trim().length > 0)
            : DEFAULT_FEATURES;

    const regularPrice = Number(course.price || 0);
    const hasDiscount =
        course.sale_price !== null &&
        course.sale_price !== undefined &&
        Number(course.sale_price) < regularPrice;
    const effectivePrice = hasDiscount
        ? Number(course.sale_price)
        : Number(course.effective_price ?? regularPrice);
    const saveAmount = hasDiscount ? Math.max(0, Math.round(regularPrice - effectivePrice)) : 0;
    const discountPercent =
        course.discount_percent && course.discount_percent > 0
            ? course.discount_percent
            : hasDiscount && regularPrice > 0
            ? Math.round(((regularPrice - effectivePrice) / regularPrice) * 100)
            : 0;

    const isTimerActive = Boolean(course.enable_discount_timer);
    const promoCoupon = course.coupon_code || (isTimerActive ? 'ACPPOWERPLAY500' : '');
    const discountText = course.coupon_discount_text || (saveAmount > 0 ? `৳${saveAmount} ছাড়` : '৳৫০০ ছাড়');

    const thumbUrl = getImageUrl(course.thumbnail || (course as any).thumbnail_url);
    const categoryLabel =
        course.categories && course.categories.length > 0
            ? course.categories[0].name
            : 'অনলাইন ব্যাচ';

    const handleApplyCoupon = (e?: React.MouseEvent<HTMLButtonElement>) => {
        if (navigator.clipboard && promoCoupon) {
            navigator.clipboard.writeText(promoCoupon).catch(() => {});
        }
        if (e) {
            const r = e.currentTarget.getBoundingClientRect();
            burstConfetti(r.left + r.width / 2, r.top);
        } else {
            burstConfetti();
        }
        showMotionToast(`কুপন ${promoCoupon} প্রয়োগ হয়েছে! 🎉`);
        setCopiedCoupon(true);
        setTimeout(() => setCopiedCoupon(false), 2500);
        setTimeout(() => navigate(`/checkout/${course.slug}?coupon=${promoCoupon}`), 450);
    };

    const checkoutDest = `/checkout/${course.slug}${promoCoupon ? `?coupon=${promoCoupon}` : ''}`;

    return (
        <div className="relative py-8 sm:py-10">
            <div className="max-w-[1240px] mx-auto px-5">
                {/* Unified Continuous 2-Column Layout (Matching Handoff Architecture) */}
                <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_364px] gap-8 items-start">
                    {/* LEFT COLUMN: Hero + Perks + Details + Syllabus + Mentors */}
                    <div className="order-2 lg:order-1 space-y-6 min-w-0 w-full">
                        {/* Breadcrumb */}
                        <nav className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                            <Link to="/" className="hover:text-[var(--brand-blue)] transition-colors">হোম</Link>
                            <span>/</span>
                            <Link to="/courses" className="hover:text-[var(--brand-blue)] transition-colors">কোর্সসমূহ</Link>
                            <span>/</span>
                            <span className="text-[var(--brand-blue)] truncate max-w-[240px]">{course.title}</span>
                        </nav>

                        {/* Course Hero Header */}
                        <div className="space-y-4">
                            <div className="flex flex-wrap gap-2">
                                <span className="px-3 py-1 rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] dark:text-blue-300 text-xs font-bold border border-[var(--brand-blue-border)]">
                                    {categoryLabel}
                                </span>
                                {effectivePrice === 0 ? (
                                    <span className="px-3 py-1 rounded-full bg-[var(--success-soft)] text-emerald-600 dark:text-emerald-300 text-xs font-bold border border-[var(--success-border)]">
                                        ফ্রি কোর্স
                                    </span>
                                ) : discountPercent > 0 ? (
                                    <span className="px-3 py-1 rounded-full bg-[var(--brand-orange-soft)] text-[var(--brand-orange)] text-xs font-bold border border-[var(--brand-orange-border)] font-en-num">
                                        -{discountPercent}% ছাড়
                                    </span>
                                ) : null}
                            </div>

                            <h1 className="text-2xl sm:text-4xl font-bold leading-snug text-[var(--text-primary)] tracking-tight">
                                {course.title}
                            </h1>

                            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                                {course.short_description || 'সম্পূর্ণ সিলেবাস অনুযায়ী সাজানো স্পেশাল অনলাইন কোর্স।'}
                            </p>

                            {/* Mentor Pills */}
                            {allInstructors.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {allInstructors.map((inst: any) => {
                                        const rawPhoto =
                                            inst.photo_url ||
                                            inst.teacher_profile?.photo_url ||
                                            inst.teacherProfile?.photo_url;
                                        const photoSrc = rawPhoto ? getImageUrl(rawPhoto) : '';
                                        return (
                                            <Link
                                                key={inst.id}
                                                to={`/teachers/${inst.id}`}
                                                className="inline-flex items-center gap-2 pr-3 pl-1 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand-blue-border)] text-xs font-bold text-[var(--text-primary)] transition-all"
                                            >
                                                <span className="w-7 h-7 rounded-full overflow-hidden grid place-items-center text-white text-[10px] bg-gradient-to-br from-[#1E3A8A] to-[#FD731C] shrink-0">
                                                    {photoSrc ? (
                                                        <img src={photoSrc} alt={inst.name} className="w-full h-full object-cover object-top" />
                                                    ) : (
                                                        (inst.name || 'T').charAt(0).toUpperCase()
                                                    )}
                                                </span>
                                                <span>{inst.name}</span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Meta Info Pills */}
                            <div className="flex flex-wrap gap-2.5 pt-1">
                                {[
                                    { icon: Video, txt: `${course.lessons_count || 0} টি ক্লাস` },
                                    { icon: Users, txt: `${totalEnrolled.toLocaleString('en-US')} শিক্ষার্থী` },
                                    ...(course.class_starts_at ? [{ icon: Clock, txt: `ক্লাস শুরু: ${course.class_starts_at}` }] : []),
                                    { icon: ShieldCheck, txt: '24/7 AI সাপোর্ট' },
                                ].map((pill) => {
                                    const Icon = pill.icon;
                                    return (
                                        <span
                                            key={pill.txt}
                                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-bold text-[var(--text-primary)] shadow-xs"
                                        >
                                            <Icon className="w-3.5 h-3.5 text-[var(--brand-blue)]" />
                                            <span>{pill.txt}</span>
                                        </span>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Enrolled Access Key Card (if available) */}
                        {isEnrolled && accessKey && (
                            <div className="rounded-3xl p-5 bg-[var(--success-soft)] border border-[var(--success-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-emerald-600 text-white grid place-items-center shrink-0">
                                        <Key className="w-5 h-5" />
                                    </span>
                                    <div>
                                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">আপনার কোর্স অ্যাক্সেস কী</div>
                                        <div className="font-mono font-extrabold text-sm text-[var(--text-primary)]">{accessKey}</div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleCopyAccessKey(accessKey)}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
                                >
                                    {copiedAccessKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    <span>{copiedAccessKey ? 'কপি হয়েছে' : 'কপি করুন'}</span>
                                </button>
                            </div>
                        )}

                        {/* Perks Bento */}
                        <section id="overview" className="rounded-3xl p-6 sm:p-7 bg-[var(--surface)] border border-[var(--border)] shadow-xs scroll-mt-24">
                            <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
                                <div className="flex items-center gap-2.5">
                                    <h2 className="text-xl font-bold text-[var(--text-primary)]">এই কোর্সে যা যা থাকছে</h2>
                                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--brand-orange-soft)] text-[var(--brand-orange)] border border-[var(--brand-orange-border)] text-xs font-bold">
                                        {courseFeatures.length}টি ফিচার
                                    </span>
                                </div>
                            </div>
                            <div className="grid sm:grid-cols-2 gap-3">
                                {courseFeatures.map((p, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center gap-3 p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)] text-sm font-semibold text-[var(--text-primary)]"
                                    >
                                        <span className="w-6 h-6 rounded-lg bg-[var(--success-soft)] text-emerald-600 dark:text-emerald-300 grid place-items-center shrink-0">
                                            <Check className="w-3.5 h-3.5" />
                                        </span>
                                        <span>{p}</span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* Course Details */}
                        <section id="course-details" className="rounded-3xl p-6 sm:p-7 bg-[var(--surface)] border border-[var(--border)] shadow-xs space-y-4 scroll-mt-24">
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                                <h2 className="text-xl font-bold flex items-center gap-2 text-[var(--text-primary)]">
                                    <FileText className="w-5 h-5 text-[var(--brand-blue)]" />
                                    <span>কোর্সের বিস্তারিত বিবরণ</span>
                                </h2>
                                {effectivePrice > 0 && !isEnrolled && (
                                    <button
                                        type="button"
                                        onClick={() => setShowHowToBuyModal(true)}
                                        className="px-3.5 py-1.5 rounded-full border border-[var(--border-strong)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--brand-blue)] cursor-pointer"
                                    >
                                        কীভাবে কিনবো?
                                    </button>
                                )}
                            </div>

                            {course.description ? (
                                <MathView
                                    content={course.description}
                                    className="text-[15px] text-[var(--text-secondary)] leading-[1.85]"
                                />
                            ) : (
                                <p className="text-sm text-[var(--text-muted)] italic">কোর্সের বিস্তারিত শীঘ্রই প্রকাশিত হবে।</p>
                            )}
                        </section>

                        {/* Real Curriculum & Syllabus */}
                        <section id="syllabus" className="rounded-3xl p-6 sm:p-7 bg-[var(--surface)] border border-[var(--border)] shadow-xs scroll-mt-24">
                            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
                                <h2 className="text-xl font-bold text-[var(--text-primary)]">কোর্স কারিকুলাম ও সিলেবাস</h2>
                                <span className="text-xs font-semibold text-[var(--text-muted)]">
                                    মোট {course.sections?.length || 0} টি অধ্যায় • {course.lessons_count || 0} টি ক্লাস
                                </span>
                            </div>

                            {course.sections && course.sections.length > 0 ? (
                                <div className="space-y-3">
                                    {course.sections.map((section, sIndex) => {
                                        const isOpen = openSections[section.id];
                                        return (
                                            <div
                                                key={section.id}
                                                className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSection(section.id)}
                                                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left font-bold text-sm text-[var(--text-primary)] cursor-pointer"
                                                >
                                                    <span>
                                                        <span className="font-en-num text-[var(--brand-blue)] mr-2">
                                                            Topic {String(sIndex + 1).padStart(2, '0')}
                                                        </span>
                                                        {section.title}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] shrink-0">
                                                        <span>{section.lessons?.length || 0} ক্লাস</span>
                                                        {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                                    </span>
                                                </button>

                                                {isOpen && (
                                                    <div className="px-4 pb-3 space-y-1.5 border-t border-[var(--border)] pt-2">
                                                        {section.lessons?.map((lesson, lIndex) => (
                                                            <div
                                                                key={lesson.id}
                                                                className="flex items-center justify-between gap-2 py-2 px-2.5 rounded-xl bg-[var(--surface)] text-xs sm:text-sm"
                                                            >
                                                                <span className="flex items-center gap-2 font-medium text-[var(--text-primary)] truncate">
                                                                    {lesson.is_preview || isEnrolled ? (
                                                                        <Play className="w-3.5 h-3.5 text-[var(--brand-blue)] fill-current shrink-0" />
                                                                    ) : (
                                                                        <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                                                                    )}
                                                                    {lesson.is_preview || isEnrolled ? (
                                                                        <Link
                                                                            to={`/learning/${course.id}/lessons/${lesson.id}`}
                                                                            className="truncate hover:text-[var(--brand-blue)] transition-colors"
                                                                        >
                                                                            Class {lIndex + 1}: {lesson.title}
                                                                        </Link>
                                                                    ) : (
                                                                        <span className="truncate">
                                                                            Class {lIndex + 1}: {lesson.title}
                                                                        </span>
                                                                    )}
                                                                </span>
                                                                <span className="flex items-center gap-2 shrink-0">
                                                                    {lesson.is_preview && (
                                                                        <Link
                                                                            to={`/learning/${course.id}/lessons/${lesson.id}`}
                                                                            className="px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-emerald-600 dark:text-emerald-300 text-[10px] font-extrabold border border-[var(--success-border)]"
                                                                        >
                                                                            PREVIEW
                                                                        </Link>
                                                                    )}
                                                                    {lesson.duration_minutes > 0 && (
                                                                        <span className="text-[11px] font-en-num text-[var(--text-muted)]">
                                                                            {lesson.duration_minutes}m
                                                                        </span>
                                                                    )}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="p-8 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] text-center text-sm text-[var(--text-secondary)]">
                                    📅 এই কোর্সের সিলেবাস শীঘ্রই প্রকাশিত হবে।
                                </div>
                            )}
                        </section>

                        {/* Course Mentors */}
                        <section className="rounded-3xl p-6 sm:p-7 bg-[var(--surface)] border border-[var(--border)] shadow-xs">
                            <h2 className="text-xl font-bold mb-4 text-[var(--text-primary)]">কোর্সের অভিজ্ঞ মেন্টর প্যানেল</h2>
                            <div className="grid sm:grid-cols-2 gap-4">
                                {allInstructors.length > 0 ? (
                                    allInstructors.map((teacher: any) => {
                                        const rawPhoto =
                                            teacher.photo_url ||
                                            teacher.teacher_profile?.photo_url ||
                                            teacher.teacherProfile?.photo_url ||
                                            teacher.photo ||
                                            teacher.avatar;
                                        const photoSrc = rawPhoto ? getImageUrl(rawPhoto) : '';
                                        const designation =
                                            teacher.designation ||
                                            teacher.teacher_profile?.designation ||
                                            teacher.teacherProfile?.designation ||
                                            'অনলাইন শিক্ষক ও মেন্টর';
                                        const institution =
                                            teacher.institution ||
                                            teacher.teacher_profile?.institution ||
                                            teacher.teacherProfile?.institution;

                                        return (
                                            <Link
                                                key={teacher.id}
                                                to={`/teachers/${teacher.id}`}
                                                className="flex items-center gap-3.5 p-4 rounded-2xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--brand-blue-border)] transition-all"
                                            >
                                                <div className="w-14 h-14 rounded-2xl overflow-hidden grid place-items-center text-white font-bold shrink-0 bg-gradient-to-br from-[#1E3A8A] to-[#FD731C]">
                                                    {photoSrc ? (
                                                        <img src={photoSrc} alt={teacher.name} className="w-full h-full object-cover object-top" />
                                                    ) : (
                                                        (teacher.name || 'T').charAt(0).toUpperCase()
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="font-bold text-sm text-[var(--text-primary)] truncate">{teacher.name}</h3>
                                                    <p className="text-xs text-[var(--brand-blue)] dark:text-blue-300 truncate">{designation}</p>
                                                    {institution && (
                                                        <p className="text-[11px] text-[var(--text-muted)] truncate">{institution}</p>
                                                    )}
                                                    <span className="text-[11px] font-bold text-[var(--brand-orange)]">প্রোফাইল দেখো →</span>
                                                </div>
                                            </Link>
                                        );
                                    })
                                ) : (
                                    <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
                                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#1E3A8A] to-[#FD731C] text-white grid place-items-center font-black text-xl shrink-0">
                                            M
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-sm text-[var(--text-primary)]">মনোলগ এডু বিশেষজ্ঞ ফ্যাকাল্টি</h3>
                                            <p className="text-xs text-[var(--text-muted)]">অভিজ্ঞ একাডেমিক ও ভর্তি মেন্টরবৃন্দ</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>
                    </div>

                    {/* RIGHT COLUMN: True Floating Collapsible Sticky Enrollment Card */}
                    <aside className="order-1 lg:order-2 lg:sticky lg:top-24 w-full max-w-[540px] mx-auto lg:max-w-none">
                        <div className="rounded-[24px] bg-[var(--surface)] border border-[var(--border)] shadow-xl overflow-hidden">
                            {collapsed ? (
                                <div className="p-4 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                            <strong className="font-en-num text-xl text-[var(--brand-blue)] dark:text-blue-300">
                                                {effectivePrice === 0 ? 'ফ্রি' : formatBDT(effectivePrice)}
                                            </strong>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setCollapsed(false)}
                                            className="w-8 h-8 rounded-lg border border-[var(--border-strong)] grid place-items-center cursor-pointer"
                                        >
                                            <ChevronDown className="w-4 h-4" />
                                        </button>
                                    </div>
                                    {isEnrolled ? (
                                        <Link
                                            to={firstLessonId ? `/learning/${course.id}/lessons/${firstLessonId}` : '/student/my-courses'}
                                            className="w-full h-10 rounded-full bg-emerald-600 text-white text-sm font-bold inline-flex items-center justify-center"
                                        >
                                            ক্লাস শুরু করুন →
                                        </Link>
                                    ) : effectivePrice === 0 ? (
                                        <button
                                            type="button"
                                            onClick={handleFreeEnroll}
                                            disabled={enrollingFree}
                                            className="w-full h-10 rounded-full bg-[var(--brand-blue)] text-white text-sm font-bold cursor-pointer"
                                        >
                                            {enrollingFree ? 'এনরোল হচ্ছে...' : 'ফ্রিতে এনরোল করো →'}
                                        </button>
                                    ) : (
                                        <Link
                                            to={checkoutDest}
                                            className="w-full h-10 rounded-full bg-[var(--brand-blue)] text-white text-sm font-bold inline-flex items-center justify-center"
                                        >
                                            এখনই এনরোল করো →
                                        </Link>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Clean Status Topbar ABOVE Unobstructed 16:9 Thumbnail */}
                                    <div className="flex items-center justify-between px-4 py-2.5 bg-[var(--bg)] border-b border-[var(--border)]">
                                        <span className="inline-flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                            {isEnrolled ? 'আপনি এনরোল্ড' : 'ভর্তি চলছে'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setCollapsed(true)}
                                            title="ছোট করো"
                                            className="hidden lg:grid w-7 h-7 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] place-items-center cursor-pointer"
                                        >
                                            <Minus className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    {/* Unobstructed 16:9 Thumbnail */}
                                    <div className="aspect-video w-full overflow-hidden bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                                        {thumbUrl ? (
                                            <img
                                                src={thumbUrl}
                                                alt={course.title}
                                                className="w-full h-full object-cover"
                                                onError={(e) => {
                                                    (e.currentTarget as HTMLElement).style.display = 'none';
                                                    const fallback = e.currentTarget.parentElement?.querySelector('.course-fallback-img') as HTMLElement;
                                                    if (fallback) fallback.style.display = 'flex';
                                                }}
                                            />
                                        ) : null}
                                        <div className={`course-fallback-img w-full h-full ${thumbUrl ? 'hidden' : 'flex'} items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#EA580C] text-white p-4 text-center`}>
                                            <BookOpen className="w-12 h-12 text-white/75" />
                                        </div>
                                    </div>

                                    {/* Glowing Free Preview Button if a preview lesson exists */}
                                    {firstPreviewLesson && (
                                        <div className="px-4 pt-3">
                                            <Link
                                                to={`/learning/${course.id}/lessons/${firstPreviewLesson.id}`}
                                                className="w-full h-11 rounded-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#FD731C] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_0_20px_-4px_rgba(253,115,28,0.65)] hover:scale-[1.015] transition-transform"
                                            >
                                                <span className="w-6 h-6 rounded-full bg-white/20 grid place-items-center">
                                                    <Play className="w-3 h-3 fill-current ml-0.5" />
                                                </span>
                                                <span>ফ্রি প্রিভিউ ক্লাস দেখো</span>
                                                <span className="px-2 py-0.5 rounded-full bg-white text-[#C2410C] text-[10px] font-extrabold">
                                                    ফ্রি
                                                </span>
                                            </Link>
                                        </div>
                                    )}

                                    <div className="p-4 space-y-3.5">
                                        {/* Price Row */}
                                        <div className="flex items-baseline justify-between gap-2">
                                            <div className="flex items-baseline gap-2">
                                                <span className="font-en-num text-3xl font-extrabold text-[var(--brand-blue)] dark:text-blue-300">
                                                    {effectivePrice === 0 ? 'ফ্রি' : formatBDT(effectivePrice)}
                                                </span>
                                                {hasDiscount && (
                                                    <span className="font-en-num text-sm line-through text-[var(--text-muted)]">
                                                        {formatBDT(regularPrice)}
                                                    </span>
                                                )}
                                            </div>
                                            {saveAmount > 0 && (
                                                <span className="px-2.5 py-0.5 rounded-full bg-[var(--success-soft)] text-emerald-600 dark:text-emerald-300 text-xs font-bold border border-[var(--success-border)] font-en-num">
                                                    সাশ্রয় {formatBDT(saveAmount)}
                                                </span>
                                            )}
                                        </div>

                                        {/* Live Ticking Coupon Countdown Card */}
                                        {isTimerActive && (
                                            <div className="rounded-2xl p-3 border-[1.5px] border-dashed border-sky-400 bg-sky-50/70 dark:bg-blue-950/30 space-y-2.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            navigator.clipboard?.writeText(promoCoupon).catch(() => {});
                                                            showMotionToast(`কুপন ${promoCoupon} কপি হয়েছে! 📋`);
                                                        }}
                                                        className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-sky-300 text-sky-600 dark:text-sky-300 font-en-num text-xs font-extrabold truncate max-w-[130px] cursor-pointer hover:scale-105 transition-transform"
                                                        title="ক্লিক করে কপি করো"
                                                    >
                                                        {promoCoupon}
                                                    </button>
                                                    <span className="text-sm font-extrabold text-[var(--brand-orange)] whitespace-nowrap">
                                                        {discountText}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleApplyCoupon(e)}
                                                        className="px-3 py-1 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#FD731C] to-[#EA580C] hover:brightness-105 cursor-pointer whitespace-nowrap transition-all"
                                                    >
                                                        {copiedCoupon ? '✓ প্রযুক্ত' : 'প্রয়োগ করো'}
                                                    </button>
                                                </div>
                                                <div className="grid grid-cols-4 gap-1.5 text-center">
                                                    {[
                                                        { v: timeLeft.days, l: 'দিন' },
                                                        { v: timeLeft.hours, l: 'ঘণ্টা' },
                                                        { v: timeLeft.minutes, l: 'মিনিট' },
                                                        { v: timeLeft.seconds, l: 'সেকেন্ড' },
                                                    ].map((u) => (
                                                        <div key={u.l} className="rounded-xl bg-[var(--surface)] border border-[var(--border)] py-1.5">
                                                            <div className="font-en-num text-base font-extrabold text-sky-600 dark:text-sky-300 leading-none">
                                                                {String(u.v).padStart(2, '0')}
                                                            </div>
                                                            <div className="text-[10px] font-bold text-[var(--brand-orange)] mt-0.5">{u.l}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Main Enroll CTA */}
                                        {isEnrolled ? (
                                            <Link
                                                to={firstLessonId ? `/learning/${course.id}/lessons/${firstLessonId}` : '/student/my-courses'}
                                                className="w-full h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-md transition-all"
                                            >
                                                <PlayCircle className="w-4 h-4" />
                                                <span>ক্লাস শুরু করুন →</span>
                                            </Link>
                                        ) : effectivePrice === 0 ? (
                                            <button
                                                type="button"
                                                onClick={handleFreeEnroll}
                                                disabled={enrollingFree}
                                                className="w-full h-12 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-sm font-bold shadow-glow-blue transition-all disabled:opacity-50 cursor-pointer"
                                            >
                                                {enrollingFree ? 'এনরোল হচ্ছে...' : 'ফ্রিতে ক্লাস শুরু করো →'}
                                            </button>
                                        ) : (
                                            <Link
                                                to={checkoutDest}
                                                className="w-full h-12 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-sm font-bold inline-flex items-center justify-center shadow-glow-blue transition-all"
                                            >
                                                এখনই এনরোল করো →
                                            </Link>
                                        )}

                                        {/* Secondary How to Buy Button */}
                                        {effectivePrice > 0 && !isEnrolled && (
                                            <button
                                                type="button"
                                                onClick={() => setShowHowToBuyModal(true)}
                                                className="w-full h-10 rounded-xl bg-[var(--brand-blue-soft)] border border-[var(--brand-blue-border)] text-[var(--brand-blue)] dark:text-blue-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-95 cursor-pointer"
                                            >
                                                <HelpCircle className="w-4 h-4" />
                                                <span>কোর্সটি কীভাবে কিনবো? →</span>
                                            </button>
                                        )}

                                        {/* Custom Action Buttons (Preserved from live admin settings) */}
                                        {course.action_buttons && course.action_buttons.length > 0 && (
                                            <div className="space-y-2">
                                                {course.action_buttons.map((btn) => (
                                                    <a
                                                        key={btn.id}
                                                        href={btn.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="w-full h-10 rounded-xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--brand-blue-border)] text-[var(--text-primary)] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
                                                    >
                                                        {btn.type === 'file' ? (
                                                            <FileText className="w-3.5 h-3.5 text-[var(--brand-blue)]" />
                                                        ) : (
                                                            <ExternalLink className="w-3.5 h-3.5 text-[var(--brand-blue)]" />
                                                        )}
                                                        <span>{btn.label}</span>
                                                    </a>
                                                ))}
                                            </div>
                                        )}

                                        {/* Compact 2x2 Bento Grid */}
                                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)]">
                                            {[
                                                { icon: Video, title: 'Full HD ক্লাস', sub: 'লাইভ ও রেকর্ডেড', cls: 'bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300' },
                                                { icon: FileText, title: 'PDF লেকচার শিট', sub: 'অধ্যায়ভিত্তিক নোট', cls: 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300' },
                                                { icon: ShieldCheck, title: 'AI সাপোর্ট', sub: '২৪/৭ ডাউট সলভ', cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300' },
                                                { icon: MonitorSmartphone, title: 'সব ডিভাইসে', sub: 'ফোন ও ল্যাপটপ', cls: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-300' },
                                            ].map((tile) => {
                                                const Icon = tile.icon;
                                                return (
                                                    <div key={tile.title} className="flex items-center gap-2 p-2 rounded-xl bg-[var(--bg)] border border-[var(--border)]">
                                                        <span className={`w-7 h-7 rounded-lg grid place-items-center shrink-0 ${tile.cls}`}>
                                                            <Icon className="w-3.5 h-3.5" />
                                                        </span>
                                                        <div className="min-w-0">
                                                            <div className="text-[11px] font-bold text-[var(--text-primary)] truncate">{tile.title}</div>
                                                            <div className="text-[10px] text-[var(--text-muted)] truncate">{tile.sub}</div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </aside>
                </div>
            </div>

            {/* How To Buy Modal */}
            {showHowToBuyModal && (
                <div
                    className="fixed inset-0 z-[180] bg-slate-950/60 backdrop-blur-sm grid place-items-center p-4"
                    onClick={() => setShowHowToBuyModal(false)}
                >
                    <div
                        className="relative w-full max-w-[520px] rounded-3xl overflow-hidden bg-[var(--surface)] border border-[var(--border)] shadow-2xl animate-pop-in"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => setShowHowToBuyModal(false)}
                            className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/20 text-white grid place-items-center cursor-pointer z-10"
                        >
                            <X className="w-4 h-4" />
                        </button>
                        <div className="p-6 bg-gradient-to-br from-[#1E3A8A] via-[#2563EB] to-[#FD731C] text-white">
                            <h3 className="text-xl font-bold">কোর্সটি কীভাবে কিনবেন?</h3>
                            <p className="text-sm opacity-90 mt-1">সহজ ৪টি ধাপে কোর্সটিতে ভর্তি হোন</p>
                        </div>

                        <div className="p-5 space-y-3">
                            {course.how_to_buy_url ? (
                                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-slate-900 shadow-inner">
                                    {course.how_to_buy_url.includes('youtube.com') || course.how_to_buy_url.includes('youtu.be') ? (
                                        <iframe
                                            src={
                                                course.how_to_buy_url.includes('embed')
                                                    ? course.how_to_buy_url
                                                    : course.how_to_buy_url
                                                          .replace('watch?v=', 'embed/')
                                                          .replace('youtu.be/', 'www.youtube.com/embed/')
                                            }
                                            title="How to buy course"
                                            className="w-full h-full border-0"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                        />
                                    ) : (
                                        <video src={course.how_to_buy_url} controls className="w-full h-full object-contain" />
                                    )}
                                </div>
                            ) : (
                                [
                                    'সাইডবারে “এখনই এনরোল করো” বাটনে ক্লিক করে চেকআউট পেজে যান।',
                                    promoCoupon
                                        ? `কুপন কোড ${promoCoupon} ব্যবহার করলে অতিরিক্ত ছাড় পাবেন।`
                                        : 'কোনো সক্রিয় কুপন বা রেফারেল কোড থাকলে তা প্রয়োগ করুন।',
                                    'বিকাশ, নগদ, রকেট অথবা সূর্যপে (shurjoPay) এর মাধ্যমে পেমেন্ট সম্পন্ন করুন।',
                                    'পেমেন্ট নিশ্চিত হওয়ার সাথে সাথে আপনার ড্যাশবোর্ডে কোর্সটি চালু হয়ে যাবে।',
                                ].map((st, idx) => (
                                    <div key={st} className="flex gap-3 p-3 rounded-2xl bg-[var(--bg)] border border-[var(--border)] text-sm text-[var(--text-primary)]">
                                        <span className="w-7 h-7 rounded-lg bg-[var(--brand-blue)] text-white font-en-num font-bold grid place-items-center shrink-0">
                                            {idx + 1}
                                        </span>
                                        <span>{st}</span>
                                    </div>
                                ))
                            )}

                            <Link
                                to={checkoutDest}
                                onClick={() => setShowHowToBuyModal(false)}
                                className="w-full h-11 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white font-bold text-sm mt-2 inline-flex items-center justify-center gap-1.5"
                            >
                                <span>এখনই এনরোল করো</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
