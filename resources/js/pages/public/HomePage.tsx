import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, formatBDT, getImageUrl } from '../../api/client';
import { Course, Category, CustomPage } from '../../types';
import { PageBlockRenderer } from '../../components/builder/PageBlockRenderer';
import { PublicCourseCard } from '../../components/shared/PublicCourseCard';
import {
    ArrowRight,
    Award,
    BookOpen,
    Boxes,
    Check,
    CheckCircle2,
    ChevronDown,
    Cpu,
    Play,
    ShieldCheck,
    Sparkles,
    Video,
} from 'lucide-react';

interface FeaturedTeacher {
    id: number;
    name: string;
    email?: string;
    designation: string;
    institution: string;
    photo_url?: string | null;
    bio?: string | null;
    expertise?: string | null;
    courses_count: number;
}

interface FeaturedBundle {
    id: number;
    title: string;
    slug: string;
    thumbnail?: string | null;
    short_description?: string | null;
    regular_price: number;
    sale_price: number;
    courses_count?: number;
    courses?: { id: number; title: string; thumbnail?: string | null }[];
}

const MENTOR_GRADIENTS = [
    'linear-gradient(135deg, #1E3A8A, #2563EB)',
    'linear-gradient(135deg, #0F766E, #14B8A6)',
    'linear-gradient(135deg, #7C3AED, #6366F1)',
    'linear-gradient(135deg, #C2410C, #FD731C)',
    'linear-gradient(135deg, #1D4ED8, #0EA5E9)',
    'linear-gradient(135deg, #BE123C, #F43F5E)',
];

const FAQS = [
    {
        q: 'ভর্তি হওয়ার পর ক্লাস ও লেকচার শিট কীভাবে পাবো?',
        a: 'পেমেন্ট সম্পন্ন হওয়ার সাথে সাথেই তোমার ড্যাশবোর্ডে লাইভ ক্লাসের লিংক, Full HD রেকর্ডেড ভিডিও আর্কাইভ এবং অধ্যায়ভিত্তিক PDF লেকচার শিট চালু হয়ে যাবে।',
    },
    {
        q: 'লাইভ ক্লাস মিস করলে পরে দেখতে পারবো?',
        a: 'হ্যাঁ, প্রতিটি লাইভ ক্লাসের রেকর্ডেড ভার্সন সংরক্ষিত থাকে। তুমি নিজের সুবিধামতো যেকোনো সময় রিভিশন দিতে পারবে।',
    },
    {
        q: 'অনলাইন মডেল টেস্ট ও লিডারবোর্ড কীভাবে কাজ করে?',
        a: 'পরীক্ষাগুলো বাস্তব বোর্ড ও ভর্তি পরীক্ষার মতো নেগেটিভ মার্কিংসহ টাইমারভিত্তিক নেওয়া হয়। পরীক্ষা জমা দেওয়ার সাথে সাথে উত্তরপত্র রিভিউ, ব্যাখ্যা এবং লিডারবোর্ডে তোমার অবস্থান দেখতে পারবে।',
    },
    {
        q: 'কোর্স কেনার পেমেন্ট মাধ্যমগুলো কী কী?',
        a: 'bKash সরাসরি পেমেন্ট, Nagad, Rocket, এবং Visa/MasterCard (shurjoPay) এর মাধ্যমে নিরাপদে পেমেন্ট সম্পন্ন করা যায়।',
    },
];

export const HomePage: React.FC = () => {
    const [customPage, setCustomPage] = useState<CustomPage | null>(null);
    const [courses, setCourses] = useState<Course[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [bundles, setBundles] = useState<FeaturedBundle[]>([]);
    const [activeCategory, setActiveCategory] = useState<string>('all');
    const [teachers, setTeachers] = useState<FeaturedTeacher[]>([]);
    const [loading, setLoading] = useState(true);
    const [coursesLoading, setCoursesLoading] = useState(false);
    const [teachersLoading, setTeachersLoading] = useState(true);
    const [openFaq, setOpenFaq] = useState<number>(0);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [coursesRes, catsRes, pageRes, teachersRes, bundlesRes] = await Promise.allSettled([
                    apiClient.get('/courses?per_page=12'),
                    apiClient.get('/categories'),
                    apiClient.get('/pages/home'),
                    apiClient.get('/teachers/featured'),
                    apiClient.get('/bundles/featured'),
                ]);

                if (coursesRes.status === 'fulfilled') {
                    setCourses(coursesRes.value.data.data || []);
                }
                if (catsRes.status === 'fulfilled') {
                    const allCats: Category[] = catsRes.value.data || [];
                    setCategories(allCats.filter((c) => c.slug !== 'free-courses' && c.slug !== 'paid-courses'));
                }
                if (pageRes.status === 'fulfilled' && pageRes.value.data?.page) {
                    setCustomPage(pageRes.value.data.page);
                }
                if (teachersRes.status === 'fulfilled') {
                    const teacherList = teachersRes.value.data?.data || teachersRes.value.data?.teachers || [];
                    setTeachers(teacherList);
                }
                if (bundlesRes.status === 'fulfilled') {
                    setBundles(bundlesRes.value.data?.bundles || []);
                }
            } catch {
                // handle error silently
            } finally {
                setLoading(false);
                setTeachersLoading(false);
            }
        };
        fetchData();
    }, []);

    const handleCategoryClick = async (slug: string) => {
        if (activeCategory === slug) return;
        setActiveCategory(slug);
        setCoursesLoading(true);
        try {
            const url =
                slug === 'all'
                    ? '/courses?per_page=12'
                    : `/courses?per_page=12&category=${encodeURIComponent(slug)}`;
            const res = await apiClient.get(url);
            setCourses(res.data.data || []);
        } catch {
            // handle error
        } finally {
            setCoursesLoading(false);
        }
    };

    if (customPage && Array.isArray(customPage.blocks) && customPage.blocks.length > 0) {
        return (
            <div className="space-y-0 overflow-hidden font-sans">
                {customPage.custom_css && <style>{customPage.custom_css}</style>}
                {customPage.blocks.map((block) => (
                    <PageBlockRenderer key={block.id} block={block} isBuilder={false} />
                ))}
            </div>
        );
    }

    return (
        <div className="overflow-hidden">
            {/* 1. HERO SECTION — Monologue Edu 2.0 Aurora Glass Layout */}
            <section className="relative py-12 sm:py-16 lg:py-20 bg-[var(--bg-alt)] border-b border-[var(--border)]">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-blue-500/20 blur-3xl animate-aurora-a"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-orange-500/20 blur-3xl animate-aurora-b"
                />

                <div className="relative z-10 max-w-[1240px] mx-auto px-5 grid lg:grid-cols-12 gap-10 items-center">
                    <div className="lg:col-span-7 space-y-6 animate-pop-in">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--brand-orange-soft)] border border-[var(--brand-orange-border)] text-[var(--brand-orange)] text-xs font-bold">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>বাংলাদেশের আধুনিকতম স্টুডেন্ট-ফ্রেন্ডলি এডটেক</span>
                        </div>

                        <h1 className="text-3xl sm:text-5xl font-bold leading-[1.18] tracking-tight text-[var(--text-primary)]">
                            <span className="gradient-text">HSC, DU ও জব প্রস্তুতি</span> এখন আরও সহজ, স্মার্ট ও আনন্দময়
                        </h1>

                        <p className="text-base sm:text-lg text-[var(--text-secondary)] leading-relaxed max-w-2xl">
                            অভিজ্ঞ মেন্টরদের লাইভ ক্লাস, অধ্যায়ভিত্তিক PDF নোট, লাইভ মডেল টেস্ট এবং ২৪/৭ AI ডাউট সলভারের সাথে সাজিয়ে নাও তোমার স্বপ্নের প্রস্তুতি।
                        </p>

                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                to="/courses"
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-sm font-bold shadow-glow-blue hover:-translate-y-0.5 transition-all"
                            >
                                <span>কোর্সগুলো দেখো</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                            <Link
                                to="/student/exams"
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-[#FD731C] to-[#EA580C] text-white text-sm font-bold shadow-glow-orange hover:-translate-y-0.5 transition-all"
                            >
                                <Sparkles className="w-4 h-4" />
                                <span>অনলাইন এক্সাম দাও</span>
                            </Link>
                        </div>

                        {/* Trust Stats */}
                        <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg">
                            {[
                                { val: '50,000+', lbl: 'শিক্ষার্থী' },
                                { val: '100+', lbl: 'লাইভ ক্লাস' },
                                { val: '24/7', lbl: 'AI ডাউট সলভ' },
                            ].map((st) => (
                                <div
                                    key={st.lbl}
                                    className="rounded-2xl p-3 bg-[var(--surface)] border border-[var(--border)] shadow-xs"
                                >
                                    <div className="font-en-num text-xl sm:text-2xl font-extrabold text-[var(--brand-blue)] dark:text-blue-300">
                                        {st.val}
                                    </div>
                                    <div className="text-xs font-semibold text-[var(--text-muted)]">{st.lbl}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="lg:col-span-5 relative animate-pop-in" style={{ animationDelay: '120ms' }}>
                        <div className="relative rounded-[28px] overflow-hidden border border-[var(--border)] shadow-2xl bg-[var(--surface)] group">
                            <img
                                src="/assets/hero-student.jpg"
                                alt="Monologue Edu Student Learning"
                                className="w-full aspect-[4/4.3] object-cover object-top group-hover:scale-[1.03] transition-transform duration-700"
                            />
                            <div className="absolute inset-x-4 bottom-4 rounded-2xl p-3.5 bg-slate-950/75 backdrop-blur-md border border-white/15 text-white flex items-center justify-between gap-3 animate-float-slow">
                                <div className="flex items-center gap-3">
                                    <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#FD731C] grid place-items-center shrink-0">
                                        <Sparkles className="w-5 h-5" />
                                    </span>
                                    <div>
                                        <div className="text-sm font-bold">24/7 AI Study Tutor</div>
                                        <div className="text-[11px] text-white/75">তাৎক্ষণিক বাংলা ও ইংরেজি সমাধান</div>
                                    </div>
                                </div>
                                <Link
                                    to="/courses?type=free"
                                    className="px-3 py-1.5 rounded-full bg-white text-slate-900 text-xs font-bold shrink-0 hover:bg-slate-100 transition-colors"
                                >
                                    ফ্রি ক্লাস
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. POPULAR COURSES GRID */}
            <section id="courses" className="py-16 max-w-[1240px] mx-auto px-5">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
                    <div>
                        <span className="inline-block text-xs font-bold uppercase tracking-wider text-[var(--brand-orange)] mb-1">
                            জনপ্রিয় ব্যাচ
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                            জনপ্রিয় কোর্সসমূহ
                        </h2>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => handleCategoryClick('all')}
                            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                                activeCategory === 'all'
                                    ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)] shadow-sm'
                                    : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--brand-blue-border)]'
                            }`}
                        >
                            সবগুলো
                        </button>
                        {categories.map((cat) => (
                            <button
                                key={cat.id}
                                type="button"
                                onClick={() => handleCategoryClick(cat.slug)}
                                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                                    activeCategory === cat.slug
                                        ? 'bg-[var(--brand-blue)] text-white border-[var(--brand-blue)] shadow-sm'
                                        : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border)] hover:border-[var(--brand-blue-border)]'
                                }`}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>
                </div>

                {loading || coursesLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3].map((n) => (
                            <div
                                key={n}
                                className="rounded-[22px] bg-[var(--surface)] border border-[var(--border)] p-4 animate-pulse space-y-4"
                            >
                                <div className="aspect-video bg-[var(--bg-subtle)] rounded-xl" />
                                <div className="h-5 bg-[var(--bg-subtle)] rounded w-3/4" />
                                <div className="h-4 bg-[var(--bg-subtle)] rounded w-1/2" />
                            </div>
                        ))}
                    </div>
                ) : courses.length === 0 ? (
                    <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-12 text-center space-y-3">
                        <BookOpen className="w-10 h-10 text-[var(--text-muted)] mx-auto opacity-50" />
                        <p className="font-bold text-[var(--text-primary)]">বর্তমানে কোনো কোর্স পাওয়া যায়নি</p>
                        <p className="text-xs text-[var(--text-muted)]">খুব শীঘ্রই এই ক্যাটাগরিতে নতুন ব্যাচের কোর্স যুক্ত করা হবে।</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {courses.map((c) => (
                            <PublicCourseCard key={c.id} course={c} />
                        ))}
                    </div>
                )}
            </section>

            {/* 3. FEATURED COURSE BUNDLES (Shown when live bundles exist) */}
            {bundles.length > 0 && (
                <section className="py-12 max-w-[1240px] mx-auto px-5">
                    <div className="rounded-[28px] p-7 sm:p-10 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#C2410C] text-white shadow-2xl space-y-7 relative overflow-hidden">
                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                            <div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold mb-2">
                                    <Boxes className="w-3.5 h-3.5 text-amber-300" />
                                    <span>কম্বো বান্ডেল অফার</span>
                                </span>
                                <h2 className="text-2xl sm:text-3xl font-bold">স্পেশাল কোর্স বান্ডেলসমূহ</h2>
                                <p className="text-white/80 text-sm mt-1">
                                    একাধিক কোর্স একসাথে বান্ডেল আকারে নিয়ে প্রস্তুতি সম্পন্ন করো সর্বোচ্চ সাশ্রয়ী মূল্যে।
                                </p>
                            </div>
                            <Link
                                to="/courses"
                                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-amber-200 hover:text-white transition-colors"
                            >
                                <span>সবগুলো দেখুন</span>
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {bundles.map((bundle) => (
                                <div
                                    key={bundle.id}
                                    className="rounded-2xl p-5 bg-white/10 backdrop-blur-md border border-white/20 flex flex-col justify-between gap-4 hover:bg-white/15 transition-all"
                                >
                                    <div className="space-y-3">
                                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold">
                                            {bundle.courses_count || bundle.courses?.length || 0} টি কোর্স একসাথে
                                        </span>
                                        <h3 className="text-lg font-bold line-clamp-2">{bundle.title}</h3>
                                        {bundle.short_description && (
                                            <p className="text-xs text-white/80 line-clamp-2">{bundle.short_description}</p>
                                        )}
                                        {bundle.courses && bundle.courses.length > 0 && (
                                            <div className="space-y-1 pt-1">
                                                {bundle.courses.slice(0, 3).map((c) => (
                                                    <div key={c.id} className="text-xs text-white/90 flex items-center gap-1.5 truncate">
                                                        <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                                                        <span className="truncate">{c.title}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-3">
                                        <div>
                                            <div className="text-xs text-white/65 line-through font-en-num">
                                                {formatBDT(bundle.regular_price)}
                                            </div>
                                            <div className="text-xl font-extrabold text-amber-300 font-en-num">
                                                {formatBDT(bundle.sale_price)}
                                            </div>
                                        </div>
                                        <Link
                                            to={`/checkout/${bundle.slug}?type=bundle`}
                                            className="px-4 py-2 rounded-full bg-white text-slate-900 font-bold text-xs hover:bg-slate-100 transition-colors"
                                        >
                                            বান্ডেলটি নিন →
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            {/* 4. WHY STUDENTS LOVE MONOLOGUE EDU */}
            <section className="py-16 bg-[var(--bg-alt)] border-y border-[var(--border)]">
                <div className="max-w-[1240px] mx-auto px-5">
                    <div className="text-center max-w-2xl mx-auto mb-10">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--brand-blue)]">
                            কেন মনোলগ এডু আলাদা
                        </span>
                        <h2 className="text-2xl sm:text-3xl font-bold mt-1 text-[var(--text-primary)]">
                            এক প্ল্যাটফর্মেই প্রস্তুতির সবকিছু
                        </h2>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {[
                            { icon: Video, title: 'Full HD লাইভ ও আর্কাইভ', desc: 'মিস করলেও যেকোনো সময় রিভিশন দেওয়ার সুবিধা।' },
                            { icon: Cpu, title: '২৪/৭ AI ডাউট সাপোর্ট', desc: 'রাত ২টাতেও যেকোনো প্রশ্ন ও MCQ-এর সহজ সমাধান।' },
                            { icon: BookOpen, title: 'লেকচার শিট ও PDF নোট', desc: 'অধ্যায়ভিত্তিক হ্যান্ডনোট, প্র্যাকটিস শিট ও ফর্মুলা গাইড।' },
                            { icon: Award, title: 'মডেল টেস্ট ও লিডারবোর্ড', desc: 'টাইমার ও নেগেটিভ মার্কিংসহ রিয়েল পরীক্ষার অভিজ্ঞতা।' },
                        ].map((f) => {
                            const Icon = f.icon;
                            return (
                                <div
                                    key={f.title}
                                    className="rounded-[22px] p-6 bg-[var(--surface)] border border-[var(--border)] hover:-translate-y-1 hover:border-[var(--brand-blue-border)] hover:shadow-lg transition-all"
                                >
                                    <span className="w-12 h-12 rounded-2xl bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] dark:text-blue-300 grid place-items-center mb-4">
                                        <Icon className="w-6 h-6" />
                                    </span>
                                    <h3 className="text-lg font-bold mb-1.5 text-[var(--text-primary)]">{f.title}</h3>
                                    <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{f.desc}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* 5. DEDICATED AI & LIVE EXAM HIGHLIGHT BANNER */}
            <section className="py-16 max-w-[1240px] mx-auto px-5">
                <div className="rounded-[28px] p-8 sm:p-12 bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#EA580C] text-white shadow-2xl grid lg:grid-cols-12 gap-8 items-center">
                    <div className="lg:col-span-8 space-y-4">
                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-xs font-bold">
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            Smart Learning &amp; Live Exam Hall
                        </span>
                        <h2 className="text-2xl sm:text-4xl font-bold leading-snug">
                            যেকোনো প্রশ্নে আটকে গেলে সাথে আছে তোমার ২৪/৭ <span className="text-amber-300">স্মার্ট প্রস্তুতি</span> ও লাইভ এক্সাম হল
                        </h2>
                        <p className="text-white/85 text-sm sm:text-base max-w-2xl">
                            লাইভ মডেল টেস্টে অংশগ্রহণ করো, সাথে সাথেই সঠিক-ভুল উত্তর ও ব্যাখ্যা রিভিউ দেখো এবং তোমার প্রোগ্রেস ট্র্যাকারে দৈনিক উন্নতি যাচাই করো।
                        </p>
                        <div className="flex flex-wrap gap-3 pt-1">
                            <Link
                                to="/student/exams"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-slate-900 font-bold text-sm hover:-translate-y-0.5 transition-all"
                            >
                                <Play className="w-4 h-4 fill-current" />
                                <span>মডেল টেস্ট দাও</span>
                            </Link>
                            <Link
                                to="/student/leaderboard"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white/15 border border-white/25 text-white font-semibold text-sm hover:bg-white/25 transition-all"
                            >
                                <span>লিডারবোর্ড দেখো</span>
                            </Link>
                        </div>
                    </div>
                    <div className="lg:col-span-4 rounded-2xl p-5 bg-white/10 backdrop-blur-md border border-white/20 space-y-2.5 text-sm">
                        <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold">
                            <CheckCircle2 className="w-4 h-4" /> Instant Exam Review &amp; Analytics
                        </div>
                        <div className="p-3 rounded-xl bg-slate-950/40 text-white/95">
                            “পরীক্ষা শেষে প্রতিটি প্রশ্নের সঠিক উত্তর ও ব্যাখ্যা কি সাথে সাথে দেখা যাবে?”
                        </div>
                        <div className="p-3 rounded-xl bg-white/15 text-white/90 text-xs leading-relaxed">
                            হ্যাঁ! সাবমিট করার সাথে সাথেই সঠিক উত্তর, ভুল উত্তর, ব্যাখ্যা এবং লিডারবোর্ডে তোমার র‍্যাংক দেখতে পারবে।
                        </div>
                    </div>
                </div>
            </section>

            {/* 6. MENTORS PANEL */}
            <section id="mentors" className="py-16 bg-[var(--bg-alt)] border-y border-[var(--border)]">
                <div className="max-w-[1240px] mx-auto px-5">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
                        <div>
                            <span className="text-xs font-bold uppercase tracking-wider text-[var(--brand-orange)]">
                                মেন্টর প্যানেল
                            </span>
                            <h2 className="text-2xl sm:text-3xl font-bold mt-1 text-[var(--text-primary)]">
                                অভিজ্ঞ শিক্ষক ও মেন্টরবৃন্দ
                            </h2>
                        </div>
                        <Link
                            to="/courses"
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--brand-blue)] hover:underline"
                        >
                            <span>সকল কোর্স দেখো</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>

                    {teachersLoading ? (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {[1, 2, 3].map((n) => (
                                <div key={n} className="h-24 rounded-2xl bg-[var(--surface)] border border-[var(--border)] animate-pulse" />
                            ))}
                        </div>
                    ) : teachers.length === 0 ? (
                        <div className="rounded-2xl p-8 bg-[var(--surface)] border border-[var(--border)] text-center text-sm text-[var(--text-muted)]">
                            শীঘ্রই আমাদের মেন্টর প্যানেল যুক্ত হবে।
                        </div>
                    ) : (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {teachers.map((m, idx) => {
                                const grad = MENTOR_GRADIENTS[idx % MENTOR_GRADIENTS.length];
                                const photo = m.photo_url ? getImageUrl(m.photo_url) : '';
                                return (
                                    <Link
                                        key={m.id}
                                        to={`/teachers/${m.id}`}
                                        className="flex items-center gap-4 p-4 rounded-2xl bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--brand-blue-border)] hover:-translate-y-1 hover:shadow-lg transition-all"
                                    >
                                        <div
                                            className="relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 grid place-items-center text-white font-en-num text-xl font-extrabold"
                                            style={{ background: grad }}
                                        >
                                            {photo ? (
                                                <img
                                                    src={photo}
                                                    alt={m.name}
                                                    className="w-full h-full object-cover object-top"
                                                    onError={(e) => {
                                                        (e.currentTarget as HTMLElement).style.display = 'none';
                                                    }}
                                                />
                                            ) : (
                                                (m.name || 'M').charAt(0).toUpperCase()
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="font-bold text-[var(--text-primary)] truncate">{m.name}</h3>
                                            <p className="text-xs font-semibold text-[var(--brand-blue)] dark:text-blue-300 truncate">
                                                {m.designation || 'শিক্ষক মেন্টর'}
                                            </p>
                                            <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                                                {m.institution || 'Monologue Edu'}
                                            </p>
                                            <span className="inline-block text-[11px] font-bold text-[var(--brand-orange)] mt-1">
                                                সম্পূর্ণ প্রোফাইল →
                                            </span>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            {/* 7. FAQ SECTION */}
            <section className="py-16 max-w-3xl mx-auto px-5">
                <div className="text-center mb-8">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--brand-blue)]">FAQ</span>
                    <h2 className="text-2xl sm:text-3xl font-bold mt-1 text-[var(--text-primary)]">সাধারণ জিজ্ঞাসা</h2>
                </div>
                <div className="space-y-3">
                    {FAQS.map((f, i) => {
                        const open = openFaq === i;
                        return (
                            <div
                                key={f.q}
                                className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] overflow-hidden"
                            >
                                <button
                                    type="button"
                                    onClick={() => setOpenFaq(open ? -1 : i)}
                                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 font-bold text-[var(--text-primary)] cursor-pointer"
                                >
                                    <span>{f.q}</span>
                                    <ChevronDown
                                        className={`w-5 h-5 text-[var(--brand-blue)] shrink-0 transition-transform ${
                                            open ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>
                                {open && (
                                    <div className="px-5 pb-4 text-sm text-[var(--text-secondary)] leading-relaxed">
                                        {f.a}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div className="mt-10 p-6 rounded-2xl bg-[var(--brand-blue-soft)] border border-[var(--brand-blue-border)] flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <ShieldCheck className="w-8 h-8 text-[var(--brand-blue)] shrink-0" />
                        <div>
                            <strong className="block text-[var(--text-primary)]">কোনো প্রশ্ন আছে?</strong>
                            <span className="text-xs text-[var(--text-secondary)]">
                                আমাদের সাপোর্ট টিম প্রতিদিন সকাল ১০টা – রাত ১০টা পর্যন্ত আছে।
                            </span>
                        </div>
                    </div>
                    <a
                        href="https://wa.me/8801305966507"
                        target="_blank"
                        rel="noreferrer"
                        className="px-5 py-2.5 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-sm font-bold shrink-0 transition-colors"
                    >
                        WhatsApp করো
                    </a>
                </div>
            </section>
        </div>
    );
};
