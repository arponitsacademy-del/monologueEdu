import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Course, Category, CustomPage } from '../../types';
import { PageBlockRenderer } from '../../components/builder/PageBlockRenderer';
import { PublicCourseCard } from '../../components/shared/PublicCourseCard';
import { Search, BookOpen, SlidersHorizontal, X } from 'lucide-react';

export const CoursesPage: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [courses, setCourses] = useState<Course[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [pageConfig, setPageConfig] = useState<CustomPage | null>(null);
    const [loading, setLoading] = useState(true);

    const activeCategory = searchParams.get('category') || '';
    const activeSearch = searchParams.get('search') || '';
    const initialPriceType = searchParams.get('type') === 'free' ? 'free' : 'all';

    const [query, setQuery] = useState(activeSearch);
    const [priceType, setPriceType] = useState<'all' | 'paid' | 'free'>(initialPriceType);
    const [selectedMentor, setSelectedMentor] = useState<string>('all');
    const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc' | 'lessons'>('popular');

    useEffect(() => {
        setQuery(activeSearch);
    }, [activeSearch]);

    useEffect(() => {
        const typeParam = searchParams.get('type');
        setPriceType(typeParam === 'free' ? 'free' : typeParam === 'paid' ? 'paid' : 'all');
    }, [searchParams]);

    // Fetch categories & custom page config from live API
    useEffect(() => {
        const fetchPageAndCategories = async () => {
            try {
                const [catsRes, pageRes] = await Promise.allSettled([
                    apiClient.get('/categories'),
                    apiClient.get('/pages/courses'),
                ]);

                let allCats: Category[] = [];
                if (catsRes.status === 'fulfilled') {
                    allCats = catsRes.value.data || [];
                }

                let validCats = allCats.filter(c => c.slug !== 'free-courses' && c.slug !== 'paid-courses');

                if (pageRes.status === 'fulfilled' && pageRes.value.data?.page) {
                    const page = pageRes.value.data.page;
                    setPageConfig(page);

                    const tabBlock = (page.blocks || []).find((b: any) => b.type === 'course_tabs');
                    if (tabBlock?.settings?.selectedCategorySlugs && Array.isArray(tabBlock.settings.selectedCategorySlugs)) {
                        const selectedSlugs: string[] = tabBlock.settings.selectedCategorySlugs;
                        if (selectedSlugs.length > 0) {
                            validCats = validCats.filter(c => selectedSlugs.includes(c.slug));
                        }
                    }
                }

                setCategories(validCats);
            } catch {
                // handle error
            }
        };

        fetchPageAndCategories();
    }, []);

    useEffect(() => {
        fetchCourses();
    }, [activeCategory, activeSearch]);

    const fetchCourses = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (activeCategory) params.append('category', activeCategory);
            if (activeSearch) params.append('search', activeSearch);

            const { data } = await apiClient.get(`/courses?${params.toString()}`);
            setCourses(data.data || []);
        } catch {
            // handle error
        } finally {
            setLoading(false);
        }
    };

    const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const newParams = new URLSearchParams(searchParams);
        if (query.trim()) newParams.set('search', query.trim());
        else newParams.delete('search');
        setSearchParams(newParams);
    };

    const handleSelectCategory = (categorySlug: string) => {
        const newParams = new URLSearchParams(searchParams);
        if (!categorySlug || categorySlug === 'all') {
            newParams.delete('category');
        } else {
            newParams.set('category', categorySlug);
        }
        setSearchParams(newParams);
    };

    const handleResetFilters = () => {
        setQuery('');
        setPriceType('all');
        setSelectedMentor('all');
        setSortBy('popular');
        setSearchParams(new URLSearchParams());
    };

    // Unique mentor names from loaded courses
    const mentorOptions = useMemo(() => {
        const set = new Set<string>();
        courses.forEach((c) => {
            if (c.instructors && c.instructors.length > 0) {
                c.instructors.forEach((i) => i.name && set.add(i.name));
            } else if (c.instructor?.name) {
                set.add(c.instructor.name);
            }
        });
        return Array.from(set);
    }, [courses]);

    // Client-side refine for priceType, mentor, live query typing, and sorting
    const displayedCourses = useMemo(() => {
        const q = query.trim().toLowerCase();
        const list = courses.filter((c) => {
            const effPrice =
                c.sale_price !== null && c.sale_price !== undefined && Number(c.sale_price) < Number(c.price)
                    ? Number(c.sale_price)
                    : Number(c.effective_price ?? c.price ?? 0);

            if (priceType === 'free' && effPrice !== 0) return false;
            if (priceType === 'paid' && effPrice === 0) return false;

            if (selectedMentor !== 'all') {
                const names =
                    c.instructors && c.instructors.length > 0
                        ? c.instructors.map((i) => i.name)
                        : c.instructor?.name
                        ? [c.instructor.name]
                        : [];
                if (!names.includes(selectedMentor)) return false;
            }

            if (q) {
                const mentorNames = (c.instructors || []).map((i) => i.name).join(' ') + ' ' + (c.instructor?.name || '');
                const haystack = `${c.title} ${c.short_description || ''} ${mentorNames}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });

        const getPrice = (c: Course) =>
            c.sale_price !== null && c.sale_price !== undefined && Number(c.sale_price) < Number(c.price)
                ? Number(c.sale_price)
                : Number(c.effective_price ?? c.price ?? 0);

        if (sortBy === 'price-asc') return [...list].sort((a, b) => getPrice(a) - getPrice(b));
        if (sortBy === 'price-desc') return [...list].sort((a, b) => getPrice(b) - getPrice(a));
        if (sortBy === 'lessons') return [...list].sort((a, b) => (b.lessons_count || 0) - (a.lessons_count || 0));
        return [...list].sort(
            (a, b) =>
                ((b.fake_enrollment_count || 0) + (b.enrollments_count || 0)) -
                ((a.fake_enrollment_count || 0) + (a.enrollments_count || 0))
        );
    }, [courses, query, priceType, selectedMentor, sortBy]);

    // Preserve custom builder page override if configured in Admin
    const isCustomizedInBuilder =
        pageConfig &&
        Array.isArray(pageConfig.blocks) &&
        pageConfig.blocks.length > 0 &&
        pageConfig.blocks.some((b) => b.type !== 'course_tabs');

    if (isCustomizedInBuilder && pageConfig) {
        return (
            <div className="space-y-0">
                {pageConfig.custom_css && <style>{pageConfig.custom_css}</style>}
                {pageConfig.blocks.map((block) => (
                    <PageBlockRenderer key={block.id} block={block} isBuilder={false} />
                ))}
            </div>
        );
    }

    const currentCategoryObj = categories.find((c) => c.slug === activeCategory);

    return (
        <section className="py-10 sm:py-14 max-w-[1240px] mx-auto px-5">
            {/* Page Header & Search */}
            <div className="mb-8 space-y-4">
                <span className="inline-block px-3 py-1 rounded-full bg-[var(--brand-orange-soft)] border border-[var(--brand-orange-border)] text-[var(--brand-orange)] text-xs font-bold">
                    সকল কোর্স ও ব্যাচ
                </span>
                <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] tracking-tight">
                    {currentCategoryObj ? currentCategoryObj.name : 'তোমার লক্ষ্য অনুযায়ী সঠিক কোর্সটি বেছে নাও'}
                </h1>
                {currentCategoryObj?.description && (
                    <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
                        {currentCategoryObj.description}
                    </p>
                )}

                <form onSubmit={handleSearchSubmit} className="relative max-w-xl">
                    <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-4 top-1/2 -translate-y-1/2" />
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="কোর্স, বিষয় বা শিক্ষকের নাম দিয়ে খুঁজো..."
                        className="w-full h-12 rounded-full bg-[var(--surface)] border border-[var(--border-strong)] pl-11 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--brand-blue)] shadow-xs transition-colors"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => {
                                setQuery('');
                                if (activeSearch) {
                                    const next = new URLSearchParams(searchParams);
                                    next.delete('search');
                                    setSearchParams(next);
                                }
                            }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-[var(--bg-subtle)] grid place-items-center text-[var(--text-muted)] cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </form>
            </div>

            <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-7 items-start">
                {/* Sticky Sidebar Filters */}
                <aside className="lg:sticky lg:top-24 rounded-3xl p-5 bg-[var(--surface)] border border-[var(--border)] shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                        <h2 className="text-sm font-bold flex items-center gap-2 text-[var(--text-primary)]">
                            <SlidersHorizontal className="w-4 h-4 text-[var(--brand-blue)]" />
                            <span>ফিল্টার</span>
                        </h2>
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="text-xs font-bold text-[var(--brand-orange)] hover:underline cursor-pointer"
                        >
                            রিসেট
                        </button>
                    </div>

                    {/* Categories */}
                    <div className="space-y-1.5">
                        <div className="text-xs font-bold text-[var(--text-muted)] uppercase mb-2">ক্যাটাগরি</div>
                        <button
                            type="button"
                            onClick={() => handleSelectCategory('all')}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                                activeCategory === ''
                                    ? 'bg-[var(--brand-blue)] text-white'
                                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg)]'
                            }`}
                        >
                            <span>সব কোর্স</span>
                        </button>
                        {categories.map((cat) => {
                            const isSelected = activeCategory === cat.slug;
                            return (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => handleSelectCategory(cat.slug)}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                                        isSelected
                                            ? 'bg-[var(--brand-blue)] text-white'
                                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg)]'
                                    }`}
                                >
                                    <span className="truncate">{cat.name}</span>
                                    {cat.courses_count !== undefined && cat.courses_count > 0 && (
                                        <span className="text-xs opacity-80 font-en-num">{cat.courses_count}</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Price Filter */}
                    <div>
                        <div className="text-xs font-bold text-[var(--text-muted)] uppercase mb-2">মূল্য</div>
                        <div className="grid grid-cols-3 p-1 rounded-xl bg-[var(--bg-subtle)] gap-1">
                            {[
                                { id: 'all', label: 'সব' },
                                { id: 'paid', label: 'পেইড' },
                                { id: 'free', label: 'ফ্রি' },
                            ].map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setPriceType(p.id as typeof priceType)}
                                    className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                                        priceType === p.id
                                            ? 'bg-[var(--surface)] text-[var(--brand-blue)] shadow-xs'
                                            : 'text-[var(--text-muted)]'
                                    }`}
                                >
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Mentor Filter */}
                    {mentorOptions.length > 0 && (
                        <div>
                            <div className="text-xs font-bold text-[var(--text-muted)] uppercase mb-2">মেন্টর</div>
                            <select
                                value={selectedMentor}
                                onChange={(e) => setSelectedMentor(e.target.value)}
                                className="w-full h-10 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-sm font-semibold text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                                <option value="all">সকল মেন্টর</option>
                                {mentorOptions.map((m) => (
                                    <option key={m} value={m}>
                                        {m}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </aside>

                {/* Catalog Grid */}
                <div className="space-y-5 min-w-0">
                    <div className="flex items-center justify-between gap-3 flex-wrap p-3.5 rounded-2xl bg-[var(--surface)] border border-[var(--border)]">
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                            {displayedCourses.length}টি কোর্স পাওয়া গেছে
                        </span>
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                            className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3 text-xs font-bold text-[var(--text-primary)] outline-none cursor-pointer"
                        >
                            <option value="popular">জনপ্রিয়তা অনুযায়ী</option>
                            <option value="price-asc">দাম: কম থেকে বেশি</option>
                            <option value="price-desc">দাম: বেশি থেকে কম</option>
                            <option value="lessons">ক্লাস সংখ্যা: বেশি</option>
                        </select>
                    </div>

                    {loading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                            {[1, 2, 3, 4, 5, 6].map((n) => (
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
                    ) : displayedCourses.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                            {displayedCourses.map((course) => (
                                <PublicCourseCard key={course.id} course={course} />
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-12 text-center space-y-3">
                            <BookOpen className="w-10 h-10 text-[var(--text-muted)] opacity-50 mx-auto" />
                            <p className="font-bold text-[var(--text-primary)]">কোনো কোর্স পাওয়া যায়নি</p>
                            <p className="text-xs text-[var(--text-muted)]">
                                অন্য কিওয়ার্ড বা ফিল্টার দিয়ে আবার চেষ্টা করো।
                            </p>
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--brand-blue)] text-white text-xs font-bold cursor-pointer"
                            >
                                সকল কোর্স দেখো
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
};
