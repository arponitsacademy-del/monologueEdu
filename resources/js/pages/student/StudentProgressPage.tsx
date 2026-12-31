import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
    AreaChart,
    Area,
    Legend,
} from 'recharts';
import { apiClient } from '../../api/client';
import {
    TrendingUp,
    TrendingDown,
    Minus,
    BookOpen,
    Clock,
    CheckCircle2,
    XCircle,
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Radio,
    PlayCircle,
    Award,
    Loader2,
    BarChart3,
    Users,
    ArrowRight,
    Trophy,
    ArrowUpCircle,
    ArrowDownCircle,
    Calendar,
} from 'lucide-react';

interface EnrolledCourseTab {
    id: number;
    title: string;
    slug: string;
    thumbnail?: string | null;
}

interface DailyLearningPoint {
    date: string;
    day_label: string;
    live_class_minutes: number;
    video_minutes: number;
    live_exam_minutes: number;
    practice_exam_minutes: number;
    total_minutes: number;
}

interface PerformancePoint {
    submission_id: number;
    exam_id: number;
    exam_title: string;
    short_label: string;
    exam_type: string;
    attempt_type: string;
    course_title: string;
    date_label: string;
    submitted_at: string | null;
    obtained_marks: number;
    total_marks: number;
    percentage: number;
    accuracy: number;
    total_correct: number;
    total_wrong: number;
    completion_minutes: number;
}

interface CourseBreakdownItem {
    course_id: number;
    title: string;
    slug: string;
    thumbnail?: string | null;
    total_classes: number;
    completed_classes: number;
    missed_classes: number;
    recorded_total: number;
    recorded_completed: number;
    recorded_missed: number;
    live_total: number;
    live_attended: number;
    live_missed: number;
    watch_minutes: number;
    completion_percentage: number;
    total_exams: number;
    exams_taken: number;
    exams_missed: number;
    average_score_percentage: number;
    highest_score_percentage: number | null;
    highest_marks: number | null;
    highest_total_marks: number | null;
    lowest_score_percentage: number | null;
    lowest_marks: number | null;
    lowest_total_marks: number | null;
    accuracy_rate: number;
    missed_class_items: Array<{
        id: number;
        type: 'recorded' | 'live';
        title: string;
        duration_minutes: number;
        url: string;
    }>;
    exam_items: Array<{
        id: number;
        title: string;
        exam_type: string;
        status_label: 'taken' | 'missed' | 'pending';
        obtained_marks: number | null;
        total_marks: number;
        percentage: number | null;
        submission_id: number | null;
    }>;
}

interface ProgressResponse {
    enrolled_courses: EnrolledCourseTab[];
    selected_course_id: number | 'all';
    period: '7d' | '10d' | '15d' | '30d' | 'all';
    offset: number;
    date_range: {
        start: string;
        end: string;
        label: string;
    };
    curve_range: {
        days: number | 'all';
        label: string;
    };
    summary: {
        has_recent_activity: boolean;
        total_classes_count: number;
        completed_classes_count: number;
        missed_classes_count: number;
        class_completion_rate: number;
        recorded_classes_total: number;
        recorded_classes_completed: number;
        recorded_classes_missed: number;
        live_classes_total: number;
        live_classes_attended: number;
        live_classes_missed: number;
        live_class_attendance_rate: number;
        total_class_minutes: number;
        recorded_watch_minutes: number;
        live_watch_minutes: number;
        live_exam_minutes: number;
        practice_exam_minutes: number;
        total_learning_minutes: number;
        window_learning_minutes: number;
        avg_daily_minutes: number;
        exams_total: number;
        exams_taken: number;
        exams_missed: number;
        live_exams_total: number;
        live_exams_taken: number;
        live_exams_missed: number;
        practice_exams_taken: number;
        exam_accuracy_rate: number;
        average_exam_percentage: number;
        highest_exam_percentage: number | null;
        highest_exam_marks: number | null;
        highest_exam_total_marks: number | null;
        lowest_exam_percentage: number | null;
        lowest_exam_marks: number | null;
        lowest_exam_total_marks: number | null;
    };
    category_totals: {
        live_class_minutes: number;
        video_minutes: number;
        live_exam_minutes: number;
        practice_exam_minutes: number;
    };
    daily_learning_time: DailyLearningPoint[];
    performance_curve: PerformancePoint[];
    performance_summary: {
        highest_percentage: number;
        highest_marks: number | null;
        highest_total_marks: number | null;
        highest_exam_title: string | null;
        lowest_percentage: number;
        lowest_marks: number | null;
        lowest_total_marks: number | null;
        lowest_exam_title: string | null;
        average_percentage: number;
        latest_percentage: number;
        trend: 'up' | 'down' | 'stable';
        total_attempts: number;
    };
    course_breakdown: CourseBreakdownItem[];
}

const toBn = (val: number | string | null | undefined): string => {
    if (val === null || val === undefined) return '০';
    const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(val).replace(/[0-9]/g, (d) => digits[Number(d)]);
};

const formatDurationBn = (minutes: number): string => {
    const mins = Math.round(minutes || 0);
    if (mins <= 0) return '০ মি.';
    if (mins < 60) return `${toBn(mins)} মি.`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${toBn(hrs)} ঘ. ${toBn(rem)} মি.` : `${toBn(hrs)} ঘ.`;
};

const formatShortMinutes = (minutes: number): string => {
    const m = Math.round(minutes || 0);
    if (m <= 0) return '0m';
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    const r = m % 60;
    return r > 0 ? `${h}h ${r}m` : `${h}h`;
};

export const StudentProgressPage: React.FC = () => {
    const [selectedCourseId, setSelectedCourseId] = useState<number | 'all'>('all');
    const [period, setPeriod] = useState<'7d' | '10d' | '15d' | '30d' | 'all'>('7d');
    const [offset, setOffset] = useState<number>(0);
    const [curveDays, setCurveDays] = useState<number | 'all'>('all');
    const [customCurveInput, setCustomCurveInput] = useState<string>('');

    const [data, setData] = useState<ProgressResponse | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string>('');

    useEffect(() => {
        fetchProgress(selectedCourseId, period, offset, curveDays);
    }, [selectedCourseId, period, offset, curveDays]);

    const fetchProgress = async (
        courseId: number | 'all',
        targetPeriod: '7d' | '10d' | '15d' | '30d' | 'all',
        targetOffset: number,
        targetCurveDays: number | 'all'
    ) => {
        try {
            if (data) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }
            setErrorMsg('');
            const res = await apiClient.get('/student/progress', {
                params: {
                    course_id: courseId,
                    period: targetPeriod,
                    offset: targetOffset,
                    curve_days: targetCurveDays,
                },
            });
            setData(res.data);
        } catch (err: any) {
            console.error('Failed to load student progress', err);
            setErrorMsg('প্রোগ্রেস তথ্য লোড করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handlePeriodChange = (nextPeriod: '7d' | '10d' | '15d' | '30d' | 'all') => {
        setPeriod(nextPeriod);
        setOffset(0);
    };

    const handleApplyCustomCurveDays = (e: React.FormEvent) => {
        e.preventDefault();
        const parsed = parseInt(customCurveInput, 10);
        if (!isNaN(parsed) && parsed >= 1 && parsed <= 365) {
            setCurveDays(parsed);
        }
    };

    const summary = data?.summary;
    const categoryTotals = data?.category_totals;
    const dailyData = data?.daily_learning_time || [];
    const perfCurve = data?.performance_curve || [];
    const perfSummary = data?.performance_summary;
    const courseBreakdown = data?.course_breakdown || [];
    const enrolledCourses = data?.enrolled_courses || [];

    const periodLabelMap: Record<'7d' | '10d' | '15d' | '30d' | 'all', string> = {
        '7d': 'Last 7 days',
        '10d': 'Last 10 days',
        '15d': 'Last 15 days',
        '30d': 'Last 30 days',
        all: 'All Time',
    };
    const periodLabel = periodLabelMap[period];
    const curvePresets: Array<{ label: string; value: number | 'all' }> = [
        { label: '৭ দিন', value: 7 },
        { label: '১০ দিন', value: 10 },
        { label: '১৫ দিন', value: 15 },
        { label: '৩০ দিন', value: 30 },
        { label: 'সব সময়', value: 'all' },
    ];

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-16">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                        <BarChart3 className="w-7 h-7 text-emerald-600" />
                        <span>প্রোগ্রেস ট্র্যাক</span>
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                        আপনার এনরোল করা প্রতিটি কোর্সের ক্লাস উপস্থিতি, মোট শেখার সময়, পরীক্ষা ও পারফরম্যান্স কার্ভ
                    </p>
                </div>

                <Link
                    to="/student/my-courses"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-sky-300 text-slate-700 hover:text-sky-700 text-xs font-bold shadow-2xs transition-colors self-start sm:self-auto"
                >
                    <BookOpen className="w-4 h-4 text-sky-600" />
                    <span>আমার কোর্সসমূহ</span>
                </Link>
            </div>

            {/* Course Filter Pills */}
            {enrolledCourses.length > 0 && (
                <div className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 shrink-0">
                        <BookOpen className="w-4 h-4 text-emerald-600" />
                        <span>কোর্স নির্বাচন:</span>
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 flex-1">
                        <button
                            type="button"
                            onClick={() => setSelectedCourseId('all')}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                                selectedCourseId === 'all'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            আমার সকল কোর্স ({toBn(enrolledCourses.length)})
                        </button>
                        {enrolledCourses.map((c) => (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => setSelectedCourseId(c.id)}
                                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 truncate max-w-[220px] transition-all cursor-pointer ${
                                    selectedCourseId === c.id
                                        ? 'bg-emerald-600 text-white shadow-xs'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                                title={c.title}
                            >
                                {c.title}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {errorMsg && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {loading ? (
                <div className="py-20 bg-white rounded-3xl border border-slate-200/80 shadow-xs flex flex-col items-center justify-center gap-3 text-slate-400">
                    <Loader2 className="w-9 h-9 text-emerald-600 animate-spin" />
                    <span className="text-xs font-bold text-slate-500">আপনার প্রোগ্রেস বিশ্লেষণ করা হচ্ছে...</span>
                </div>
            ) : enrolledCourses.length === 0 ? (
                <div className="bg-white rounded-3xl p-12 border border-slate-200/80 shadow-xs text-center space-y-4">
                    <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                        <BarChart3 className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-black text-slate-900">এখনো কোনো কোর্সে এনরোল করা হয়নি</h3>
                    <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                        যেকোনো কোর্সে এনরোল করলে আপনার ক্লাস উপস্থিতি, শেখার সময়, মিসড ক্লাস/পরীক্ষা ও পারফরম্যান্স কার্ভ এখানে ট্র্যাক করতে পারবেন।
                    </p>
                    <Link
                        to="/courses"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors"
                    >
                        <span>কোর্সসমূহ দেখুন</span>
                        <ArrowRight className="w-4 h-4" />
                    </Link>
                </div>
            ) : summary && (
                <>
                    {/* Top Warm Learning Activity Status Banner (Matching Reference Design) */}
                    <div className={`rounded-2xl px-5 py-3.5 border flex items-center gap-3.5 shadow-2xs ${
                        summary.has_recent_activity
                            ? 'bg-emerald-50/80 border-emerald-200/80 text-emerald-950'
                            : 'bg-[#FFF6E5] border-[#F7E2B8] text-slate-800'
                    }`}>
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-2xs ${
                            summary.has_recent_activity ? 'bg-white text-emerald-600' : 'bg-white text-amber-500'
                        }`}>
                            <TrendingUp className="w-5 h-5" />
                        </div>
                        <p className="text-xs sm:text-sm font-bold leading-relaxed">
                            {summary.has_recent_activity ? (
                                <>
                                    অসাধারণ! নির্বাচিত সময়কালে আপনি{' '}
                                    <span className="text-emerald-700 font-black">{formatDurationBn(summary.window_learning_minutes)}</span>{' '}
                                    পড়াশোনা করেছেন — মোট <span className="font-black">{toBn(summary.completed_classes_count)}/{toBn(summary.total_classes_count)}</span> টি ক্লাস সম্পন্ন এবং{' '}
                                    <span className="font-black">{toBn(summary.exams_taken)}/{toBn(summary.exams_total)}</span> টি পরীক্ষায় অংশগ্রহণ করেছেন।
                                </>
                            ) : (
                                <>
                                    {period === '7d'
                                        ? 'গত সাতদিনে আপনার কোনো লার্নিং অ্যাক্টিভিটি পাওয়া যায় নি'
                                        : period === '10d'
                                        ? 'গত ১০ দিনে আপনার কোনো লার্নিং অ্যাক্টিভিটি পাওয়া যায় নি'
                                        : period === '15d'
                                        ? 'গত ১৫ দিনে আপনার কোনো লার্নিং অ্যাক্টিভিটি পাওয়া যায় নি'
                                        : period === '30d'
                                        ? 'গত ৩০ দিনে আপনার কোনো লার্নিং অ্যাক্টিভিটি পাওয়া যায় নি'
                                        : 'এখনো আপনার কোনো লার্নিং অ্যাক্টিভিটি রেকর্ড হয়নি — আজই ক্লাস ও পরীক্ষা শুরু করুন!'}
                                </>
                            )}
                        </p>
                    </div>

                    {/* 2-COLUMN HERO ANALYTICS (Reference Layout: Learning Activity + Total Learning Time) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        {/* LEFT CARD: লার্নিং অ্যাক্টিভিটি */}
                        <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-5">
                            {/* Header + Date Range Navigator */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-base sm:text-lg font-black text-slate-900">লার্নিং অ্যাক্টিভিটি</h2>
                                    <p className="text-xs font-medium text-slate-400 mt-0.5">{data?.date_range?.label}</p>
                                </div>

                                {period !== 'all' && (
                                    <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 self-start sm:self-auto">
                                        <button
                                            type="button"
                                            onClick={() => setOffset((o) => o + 1)}
                                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer transition-colors"
                                            title="পূর্ববর্তী সময়কাল"
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </button>
                                        <span className="min-w-[82px] text-center">{periodLabel}</span>
                                        <button
                                            type="button"
                                            disabled={offset === 0}
                                            onClick={() => setOffset((o) => Math.max(0, o - 1))}
                                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                            title="পরবর্তী সময়কাল"
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Soft Pastel Stat Tiles Grid (Exact Reference Visual Structure) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {/* Left Tall Tile: ক্লাস উপস্থিতি ও সম্পন্ন */}
                                <div className="sm:row-span-2 rounded-2xl p-5 bg-gradient-to-br from-[#DCFCE7] via-[#ECFEF3] to-[#F4FDF7] border border-emerald-200/70 flex flex-col justify-between min-h-[195px]">
                                    <div>
                                        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-extrabold text-emerald-950">
                                            <span className="flex items-center gap-2">
                                                <Users className="w-4 h-4 text-emerald-600 shrink-0" />
                                                <span>ক্লাস সম্পন্ন ও উপস্থিতি</span>
                                            </span>
                                            <ChevronRight className="w-4 h-4 text-emerald-700" />
                                        </div>
                                        <div className="text-3xl sm:text-4xl font-black text-slate-900 mt-3 tracking-tight">
                                            {toBn(summary.class_completion_rate)}%
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 pt-4 border-t border-emerald-200/60 text-xs">
                                        <div className="flex items-center justify-between text-emerald-900 font-bold">
                                            <span>মোট সম্পন্ন ক্লাস</span>
                                            <span>{toBn(summary.completed_classes_count)} / {toBn(summary.total_classes_count)}</span>
                                        </div>
                                        <div className="flex items-center justify-between text-rose-700 font-bold">
                                            <span>মিসড / বাকি ক্লাস</span>
                                            <span>{toBn(summary.missed_classes_count)} টি</span>
                                        </div>
                                        <div className="flex items-center justify-between text-slate-600 text-[11px] font-medium">
                                            <span>লাইভ উপস্থিতি</span>
                                            <span>{toBn(summary.live_classes_attended)} / {toBn(summary.live_classes_total)}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Top Right Tile: মোট ক্লাস সময় (মিনিট) */}
                                <div className="rounded-2xl p-4 bg-gradient-to-br from-[#FEF9C3]/80 via-[#FEFCE8] to-white border border-amber-200/70 flex flex-col justify-between">
                                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                                        <span>মোট ক্লাস সময়</span>
                                        <Clock className="w-4 h-4 text-amber-500" />
                                    </div>
                                    <div className="mt-2.5 flex items-baseline gap-2">
                                        <span className="text-2xl font-black text-slate-900">
                                            {formatDurationBn(summary.total_class_minutes)}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                        ভিডিও {formatDurationBn(summary.recorded_watch_minutes)} • লাইভ {formatDurationBn(summary.live_watch_minutes)}
                                    </p>
                                </div>

                                {/* Middle Right Tile: পরীক্ষায় অংশগ্রহণ / মিস */}
                                <div className="rounded-2xl p-4 bg-gradient-to-br from-[#FFEDD5]/85 via-[#FFF7ED] to-white border border-orange-200/70 flex flex-col justify-between">
                                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                                        <span>পরীক্ষায় অংশগ্রহণ</span>
                                        <ClipboardList className="w-4 h-4 text-orange-500" />
                                    </div>
                                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                                        <span className="text-2xl font-black text-slate-900">
                                            {toBn(summary.exams_taken)} / {toBn(summary.exams_total)}
                                        </span>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                            summary.exams_missed > 0
                                                ? 'bg-rose-100 text-rose-700'
                                                : 'bg-emerald-100 text-emerald-700'
                                        }`}>
                                            {summary.exams_missed > 0 ? `মিস/বাকি: ${toBn(summary.exams_missed)}টি` : 'সব সম্পন্ন'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-1 font-medium">
                                        লাইভ পরীক্ষা: {toBn(summary.live_exams_taken)}/{toBn(summary.live_exams_total)} • মিস: {toBn(summary.live_exams_missed)}টি
                                    </p>
                                </div>

                                {/* Bottom Left Tile: মিসড ক্লাস (ভিডিও + লাইভ) */}
                                <div className="rounded-2xl p-4 bg-gradient-to-br from-[#EDE9FE]/85 via-[#F5F3FF] to-white border border-purple-200/70 flex flex-col justify-between">
                                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                                        <span>মিসড ক্লাস (ভিডিও ও লাইভ)</span>
                                        <AlertCircle className="w-4 h-4 text-purple-600" />
                                    </div>
                                    <div className="mt-2.5 flex items-baseline gap-2">
                                        <span className="text-2xl font-black text-slate-900">
                                            {toBn(summary.missed_classes_count)} টি
                                        </span>
                                        <span className="text-[11px] font-bold text-purple-700">
                                            (ভিডিও {toBn(summary.recorded_classes_missed)} • লাইভ {toBn(summary.live_classes_missed)})
                                        </span>
                                    </div>
                                </div>

                                {/* Bottom Right Tile: সঠিক উত্তর দেওয়ার হার */}
                                <div className="rounded-2xl p-4 bg-gradient-to-br from-[#DBEAFE]/80 via-[#EFF6FF] to-white border border-sky-200/70 flex flex-col justify-between">
                                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                                        <span>সঠিক উত্তর দেওয়ার হার</span>
                                        <CheckCircle2 className="w-4 h-4 text-sky-600" />
                                    </div>
                                    <div className="mt-2.5 flex items-baseline justify-between gap-2">
                                        <span className="text-2xl font-black text-slate-900">
                                            {toBn(summary.exam_accuracy_rate)}%
                                        </span>
                                        <span className="text-[11px] font-bold text-sky-700">
                                            গড় স্কোর: {toBn(summary.average_exam_percentage)}%
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* RIGHT CARD: মোট শেখার সময় (Daily Learning Time Chart — Matching Reference Design) */}
                        <div className="lg:col-span-6 bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-4">
                            <div className="flex items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-base sm:text-lg font-black text-slate-900">মোট শেখার সময়</h2>
                                    <p className="text-xs font-semibold text-slate-500 mt-0.5">
                                        এই সময়কালে মোট: <strong className="text-slate-900">{formatDurationBn(summary.window_learning_minutes)}</strong>
                                    </p>
                                </div>

                                <div className="flex flex-col items-end gap-1.5">
                                    <select
                                        value={period}
                                        onChange={(e) => handlePeriodChange(e.target.value as '7d' | '10d' | '15d' | '30d' | 'all')}
                                        className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                                    >
                                        <option value="7d">Last 7 Days</option>
                                        <option value="10d">Last 10 Days</option>
                                        <option value="15d">Last 15 Days</option>
                                        <option value="30d">Last 30 Days</option>
                                        <option value="all">All Time</option>
                                    </select>
                                    <span className="text-[11px] text-slate-400 font-semibold flex items-center gap-1">
                                        <span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />
                                        প্রতিদিনের গড় সময়: {formatDurationBn(summary.avg_daily_minutes)}
                                    </span>
                                </div>
                            </div>

                            {/* Stacked Bar Chart */}
                            <div className="h-60 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={dailyData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis
                                            dataKey="day_label"
                                            tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                                            axisLine={{ stroke: '#cbd5e1' }}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            orientation="right"
                                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                                            axisLine={false}
                                            tickLine={false}
                                            tickFormatter={(v) => `${v}m`}
                                        />
                                        <Tooltip
                                            cursor={{ fill: '#f8fafc' }}
                                            contentStyle={{
                                                borderRadius: '14px',
                                                border: '1px solid #e2e8f0',
                                                boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                                                fontSize: '12px',
                                            }}
                                            formatter={(value: any, name: any) => {
                                                const labelMap: Record<string, string> = {
                                                    live_class_minutes: 'লাইভ ক্লাস',
                                                    video_minutes: 'ভিডিও ক্লাস',
                                                    live_exam_minutes: 'লাইভ পরীক্ষা',
                                                    practice_exam_minutes: 'প্র্যাকটিস পরীক্ষা',
                                                };
                                                return [`${value} মিনিট`, labelMap[name] || name];
                                            }}
                                        />
                                        <Bar dataKey="live_class_minutes" stackId="a" fill="#6366f1" radius={[0, 0, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="video_minutes" stackId="a" fill="#f43f5e" radius={[0, 0, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="live_exam_minutes" stackId="a" fill="#0ea5e9" radius={[0, 0, 0, 0]} maxBarSize={28} />
                                        <Bar dataKey="practice_exam_minutes" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={28} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Bottom Category Time Summary Strip (Matching Reference Screenshot) */}
                            {categoryTotals && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
                                    <div>
                                        <span className="text-xs font-extrabold text-indigo-600 block">লাইভ ক্লাস</span>
                                        <span className="text-sm font-black text-slate-800">{formatShortMinutes(categoryTotals.live_class_minutes)}</span>
                                    </div>
                                    <div>
                                        <span className="text-xs font-extrabold text-rose-500 block">ভিডিও ক্লাস</span>
                                        <span className="text-sm font-black text-slate-800">{formatShortMinutes(categoryTotals.video_minutes)}</span>
                                    </div>
                                    <div>
                                        <span className="text-xs font-extrabold text-sky-600 block">লাইভ পরীক্ষা</span>
                                        <span className="text-sm font-black text-slate-800">{formatShortMinutes(categoryTotals.live_exam_minutes)}</span>
                                    </div>
                                    <div>
                                        <span className="text-xs font-extrabold text-amber-500 block">প্র্যাকটিস পরীক্ষা</span>
                                        <span className="text-sm font-black text-slate-800">{formatShortMinutes(categoryTotals.practice_exam_minutes)}</span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* PERFORMANCE CURVE SECTION */}
                    <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-5">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <TrendingUp className="w-5 h-5 text-indigo-600" />
                                    <h2 className="text-base sm:text-lg font-black text-slate-900">
                                        পারফরম্যান্স কার্ভ (Performance Curve)
                                    </h2>
                                    {refreshing && (
                                        <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                                    )}
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    প্রতিটি পরীক্ষায় আপনার প্রাপ্ত নম্বর (%) ও সঠিকতার ধারাবাহিক অগ্রগতি •{' '}
                                    <span className="font-bold text-indigo-600">{data?.curve_range?.label || 'সব সময়'}</span>
                                </p>
                            </div>

                            {/* Flexible Day Range Selector: 7d, 10d, 15d, 30d, All + Custom Days */}
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl gap-1">
                                    {curvePresets.map((preset) => (
                                        <button
                                            key={String(preset.value)}
                                            type="button"
                                            onClick={() => {
                                                setCurveDays(preset.value);
                                                setCustomCurveInput('');
                                            }}
                                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                curveDays === preset.value
                                                    ? 'bg-indigo-600 text-white shadow-2xs'
                                                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                                            }`}
                                        >
                                            {preset.label}
                                        </button>
                                    ))}
                                </div>

                                <form onSubmit={handleApplyCustomCurveDays} className="inline-flex items-center gap-1.5">
                                    <div className="relative flex items-center">
                                        <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                                        <input
                                            type="number"
                                            min={1}
                                            max={365}
                                            value={customCurveInput}
                                            onChange={(e) => setCustomCurveInput(e.target.value)}
                                            placeholder="কাস্টম দিন"
                                            className="w-28 pl-8 pr-2 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={!customCurveInput || Number(customCurveInput) < 1 || Number(customCurveInput) > 365}
                                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-indigo-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        দেখুন
                                    </button>
                                </form>
                            </div>
                        </div>

                        {/* Highest / Lowest / Average / Latest KPI Strip */}
                        {perfSummary && perfSummary.total_attempts > 0 && (
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                {/* Highest Score */}
                                <div className="rounded-2xl p-3.5 bg-gradient-to-br from-emerald-50 to-white border border-emerald-200/80 space-y-1">
                                    <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700">
                                        <span>সর্বোচ্চ নম্বর (Highest)</span>
                                        <ArrowUpCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                                    </div>
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-xl font-black text-slate-900">
                                            {perfSummary.highest_marks !== null && perfSummary.highest_total_marks !== null
                                                ? `${toBn(perfSummary.highest_marks)}/${toBn(perfSummary.highest_total_marks)}`
                                                : `${toBn(perfSummary.highest_percentage)}%`}
                                        </span>
                                        <span className="text-xs font-extrabold text-emerald-700">
                                            ({toBn(perfSummary.highest_percentage)}%)
                                        </span>
                                    </div>
                                    {perfSummary.highest_exam_title && (
                                        <p className="text-[11px] text-slate-500 font-medium truncate" title={perfSummary.highest_exam_title}>
                                            {perfSummary.highest_exam_title}
                                        </p>
                                    )}
                                </div>

                                {/* Lowest Score */}
                                <div className="rounded-2xl p-3.5 bg-gradient-to-br from-rose-50 to-white border border-rose-200/80 space-y-1">
                                    <div className="flex items-center justify-between text-[11px] font-bold text-rose-700">
                                        <span>সর্বনিম্ন নম্বর (Lowest)</span>
                                        <ArrowDownCircle className="w-4 h-4 text-rose-600 shrink-0" />
                                    </div>
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-xl font-black text-slate-900">
                                            {perfSummary.lowest_marks !== null && perfSummary.lowest_total_marks !== null
                                                ? `${toBn(perfSummary.lowest_marks)}/${toBn(perfSummary.lowest_total_marks)}`
                                                : `${toBn(perfSummary.lowest_percentage)}%`}
                                        </span>
                                        <span className="text-xs font-extrabold text-rose-700">
                                            ({toBn(perfSummary.lowest_percentage)}%)
                                        </span>
                                    </div>
                                    {perfSummary.lowest_exam_title && (
                                        <p className="text-[11px] text-slate-500 font-medium truncate" title={perfSummary.lowest_exam_title}>
                                            {perfSummary.lowest_exam_title}
                                        </p>
                                    )}
                                </div>

                                {/* Average Score */}
                                <div className="rounded-2xl p-3.5 bg-gradient-to-br from-sky-50 to-white border border-sky-200/80 space-y-1">
                                    <div className="flex items-center justify-between text-[11px] font-bold text-sky-700">
                                        <span>গড় স্কোর (Average)</span>
                                        <BarChart3 className="w-4 h-4 text-sky-600 shrink-0" />
                                    </div>
                                    <div className="text-xl font-black text-slate-900">
                                        {toBn(perfSummary.average_percentage)}%
                                    </div>
                                    <p className="text-[11px] text-slate-500 font-medium">
                                        মোট {toBn(perfSummary.total_attempts)} টি পরীক্ষার গড়
                                    </p>
                                </div>

                                {/* Latest & Trend */}
                                <div className="rounded-2xl p-3.5 bg-gradient-to-br from-indigo-50 to-white border border-indigo-200/80 space-y-1">
                                    <div className="flex items-center justify-between text-[11px] font-bold text-indigo-700">
                                        <span>সর্বশেষ ও ট্রেন্ড</span>
                                        {perfSummary.trend === 'up' && <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0" />}
                                        {perfSummary.trend === 'down' && <TrendingDown className="w-4 h-4 text-rose-600 shrink-0" />}
                                        {perfSummary.trend === 'stable' && <Minus className="w-4 h-4 text-slate-500 shrink-0" />}
                                    </div>
                                    <div className="flex items-baseline gap-2">
                                        <span className="text-xl font-black text-slate-900">
                                            {toBn(perfSummary.latest_percentage)}%
                                        </span>
                                        <span className={`text-[11px] font-extrabold ${
                                            perfSummary.trend === 'up'
                                                ? 'text-emerald-700'
                                                : perfSummary.trend === 'down'
                                                ? 'text-rose-700'
                                                : 'text-slate-600'
                                        }`}>
                                            {perfSummary.trend === 'up'
                                                ? 'উন্নতি হচ্ছে'
                                                : perfSummary.trend === 'down'
                                                ? 'আরও অনুশীলন প্রয়োজন'
                                                : 'স্থিতিশীল'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 font-medium">
                                        সর্বশেষ পরীক্ষার ফলাফল
                                    </p>
                                </div>
                            </div>
                        )}

                        {perfCurve.length === 0 ? (
                            <div className="py-12 rounded-2xl bg-slate-50/80 border border-dashed border-slate-200 text-center space-y-3">
                                <Award className="w-10 h-10 text-slate-300 mx-auto" />
                                <p className="text-sm font-bold text-slate-700">
                                    {curveDays !== 'all'
                                        ? `গত ${toBn(curveDays)} দিনে কোনো পরীক্ষার পারফরম্যান্স ডেটা পাওয়া যায়নি`
                                        : 'এখনো কোনো পরীক্ষার পারফরম্যান্স ডেটা নেই'}
                                </p>
                                <p className="text-xs text-slate-500 max-w-md mx-auto">
                                    {curveDays !== 'all'
                                        ? 'অন্য সময়কাল নির্বাচন করুন অথবা সব সময়ের পারফরম্যান্স কার্ভ দেখুন।'
                                        : 'আপনার কোর্সের লাইভ বা প্র্যাকটিস পরীক্ষায় অংশগ্রহণ করলে এখানে আপনার পারফরম্যান্স কার্ভ তৈরি হবে।'}
                                </p>
                                <div className="flex items-center justify-center gap-2 flex-wrap">
                                    {curveDays !== 'all' && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCurveDays('all');
                                                setCustomCurveInput('');
                                            }}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 text-slate-700 hover:text-indigo-700 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                                        >
                                            <span>সব সময়ের কার্ভ দেখুন</span>
                                        </button>
                                    )}
                                    <Link
                                        to="/student/exams"
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors"
                                    >
                                        <ClipboardList className="w-3.5 h-3.5" />
                                        <span>পরীক্ষাসমূহ দেখুন</span>
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <div className="h-72 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={perfCurve} margin={{ top: 10, right: 20, left: -12, bottom: 5 }}>
                                        <defs>
                                            <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                                            </linearGradient>
                                            <linearGradient id="accuracyGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis
                                            dataKey="short_label"
                                            tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                                            axisLine={{ stroke: '#cbd5e1' }}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            domain={[0, 100]}
                                            tick={{ fontSize: 11, fill: '#94a3b8' }}
                                            axisLine={false}
                                            tickLine={false}
                                            tickFormatter={(v) => `${v}%`}
                                        />
                                        <Tooltip
                                            content={({ active, payload }) => {
                                                if (!active || !payload || !payload.length) return null;
                                                const pt = payload[0].payload as PerformancePoint;
                                                return (
                                                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xl text-xs space-y-1.5 max-w-xs">
                                                        <div className="font-black text-slate-900">{pt.exam_title}</div>
                                                        <div className="text-[11px] text-slate-500">
                                                            {pt.course_title} • {pt.date_label}
                                                        </div>
                                                        <div className="pt-1.5 border-t border-slate-100 space-y-1">
                                                            <div className="flex justify-between gap-4">
                                                                <span className="text-indigo-600 font-bold">প্রাপ্ত নম্বর:</span>
                                                                <span className="font-black text-slate-900">
                                                                    {toBn(pt.obtained_marks)} / {toBn(pt.total_marks)} ({toBn(pt.percentage)}%)
                                                                </span>
                                                            </div>
                                                            <div className="flex justify-between gap-4">
                                                                <span className="text-emerald-600 font-bold">সঠিকতার হার:</span>
                                                                <span className="font-black text-slate-900">{toBn(pt.accuracy)}%</span>
                                                            </div>
                                                            <div className="flex justify-between gap-4 text-[11px] text-slate-500">
                                                                <span>সঠিক / ভুল:</span>
                                                                <span>{toBn(pt.total_correct)} সঠিক • {toBn(pt.total_wrong)} ভুল</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            }}
                                        />
                                        <Legend
                                            wrapperStyle={{ fontSize: '12px', fontWeight: 700, paddingTop: '8px' }}
                                            formatter={(value) =>
                                                value === 'percentage' ? 'প্রাপ্ত নম্বর (%)' : 'সঠিক উত্তরের হার (%)'
                                            }
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="percentage"
                                            stroke="#4f46e5"
                                            strokeWidth={3}
                                            fillOpacity={1}
                                            fill="url(#scoreGrad)"
                                            dot={{ r: 4, fill: '#4f46e5', stroke: '#ffffff', strokeWidth: 2 }}
                                            activeDot={{ r: 6 }}
                                        />
                                        <Area
                                            type="monotone"
                                            dataKey="accuracy"
                                            stroke="#10b981"
                                            strokeWidth={2.5}
                                            strokeDasharray="4 4"
                                            fillOpacity={1}
                                            fill="url(#accuracyGrad)"
                                            dot={{ r: 3.5, fill: '#10b981', stroke: '#ffffff', strokeWidth: 2 }}
                                        />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>

                    {/* COURSE-BY-COURSE DETAILED BREAKDOWN (Classes, Minutes, Missed Classes, Exams & Missed Exams) */}
                    <div className="space-y-4">
                        <h2 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                            <BookOpen className="w-5 h-5 text-sky-600" />
                            <span>কোর্সভিত্তিক বিস্তারিত প্রোগ্রেস ({toBn(courseBreakdown.length)} টি কোর্স)</span>
                        </h2>

                        <div className="space-y-5">
                            {courseBreakdown.map((course) => (
                                <div
                                    key={course.course_id}
                                    className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden"
                                >
                                    {/* Course Top Summary Header */}
                                    <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        <div className="space-y-1.5 flex-1">
                                            <h3 className="text-base sm:text-lg font-black text-slate-900">
                                                {course.title}
                                            </h3>
                                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/70">
                                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                                    ক্লাস সম্পন্ন: {toBn(course.completed_classes)}/{toBn(course.total_classes)}
                                                </span>
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold border border-amber-200/70">
                                                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                                                    মোট ক্লাস সময়: {formatDurationBn(course.watch_minutes)}
                                                </span>
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold border border-rose-200/70">
                                                    <XCircle className="w-3.5 h-3.5 text-rose-600" />
                                                    মিসড ক্লাস: {toBn(course.missed_classes)} টি
                                                </span>
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 font-bold border border-indigo-200/70">
                                                    <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
                                                    পরীক্ষা দিয়েছেন: {toBn(course.exams_taken)}/{toBn(course.total_exams)} (মিস: {toBn(course.exams_missed)})
                                                </span>
                                                {course.highest_score_percentage !== null && (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/70">
                                                        <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-600" />
                                                        সর্বোচ্চ: {toBn(course.highest_marks)}/{toBn(course.highest_total_marks)} ({toBn(course.highest_score_percentage)}%)
                                                    </span>
                                                )}
                                                {course.lowest_score_percentage !== null && (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold border border-rose-200/70">
                                                        <ArrowDownCircle className="w-3.5 h-3.5 text-rose-600" />
                                                        সর্বনিম্ন: {toBn(course.lowest_marks)}/{toBn(course.lowest_total_marks)} ({toBn(course.lowest_score_percentage)}%)
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="w-full lg:w-52 shrink-0 space-y-1.5">
                                            <div className="flex items-center justify-between text-xs font-extrabold">
                                                <span className="text-slate-500">কোর্স অগ্রগতি</span>
                                                <span className="text-emerald-600">{toBn(course.completion_percentage)}%</span>
                                            </div>
                                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-emerald-500 to-sky-500 rounded-full transition-all duration-500"
                                                    style={{ width: `${course.completion_percentage}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* 2-Column Missed Classes & Exam Status */}
                                    <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-100">
                                        {/* Left: Missed / Remaining Classes */}
                                        <div className="p-5 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-xs sm:text-sm font-black text-slate-800 flex items-center gap-1.5">
                                                    <PlayCircle className="w-4 h-4 text-rose-500" />
                                                    <span>মিসড / বাকি ক্লাস ({toBn(course.missed_classes)} টি)</span>
                                                </h4>
                                                <span className="text-[11px] text-slate-400 font-semibold">
                                                    ভিডিও {toBn(course.recorded_missed)} • লাইভ {toBn(course.live_missed)}
                                                </span>
                                            </div>

                                            {course.missed_class_items.length === 0 ? (
                                                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-100 text-xs font-bold text-emerald-700 flex items-center gap-2">
                                                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                                                    <span>অভিনন্দন! এই কোর্সের কোনো ক্লাস মিস বা বাকি নেই।</span>
                                                </div>
                                            ) : (
                                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                                    {course.missed_class_items.map((cls) => (
                                                        <Link
                                                            key={`${cls.type}-${cls.id}`}
                                                            to={cls.url}
                                                            className="p-2.5 rounded-xl bg-slate-50 hover:bg-sky-50/70 border border-slate-100 hover:border-sky-200 flex items-center justify-between gap-2 transition-colors group"
                                                        >
                                                            <div className="flex items-center gap-2.5 min-w-0">
                                                                {cls.type === 'live' ? (
                                                                    <Radio className="w-4 h-4 text-rose-500 shrink-0" />
                                                                ) : (
                                                                    <PlayCircle className="w-4 h-4 text-sky-600 shrink-0" />
                                                                )}
                                                                <div className="truncate">
                                                                    <div className="text-xs font-bold text-slate-800 group-hover:text-sky-700 truncate">
                                                                        {cls.title}
                                                                    </div>
                                                                    <div className="text-[10px] text-slate-400 font-semibold">
                                                                        {cls.type === 'live' ? 'মিসড লাইভ ক্লাস' : cls.duration_minutes > 0 ? `ভিডিও ক্লাস • ${toBn(cls.duration_minutes)} মি.` : 'ভিডিও ক্লাস'}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-sky-700 shrink-0 group-hover:bg-sky-600 group-hover:text-white group-hover:border-sky-600 transition-colors">
                                                                দেখুন
                                                            </span>
                                                        </Link>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Right: Course Exams Status (Taken vs Missed) */}
                                        <div className="p-5 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h4 className="text-xs sm:text-sm font-black text-slate-800 flex items-center gap-1.5">
                                                    <ClipboardList className="w-4 h-4 text-indigo-600" />
                                                    <span>পরীক্ষার অবস্থা ({toBn(course.exams_taken)}/{toBn(course.total_exams)})</span>
                                                </h4>
                                                <span className="text-[11px] text-slate-400 font-semibold">
                                                    গড়: {toBn(course.average_score_percentage)}% • সঠিকতা: {toBn(course.accuracy_rate)}%
                                                </span>
                                            </div>

                                            {course.exam_items.length === 0 ? (
                                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs font-medium text-slate-500">
                                                    এই কোর্সে এখনো কোনো পরীক্ষা প্রকাশিত হয়নি।
                                                </div>
                                            ) : (
                                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                                    {course.exam_items.map((ex) => (
                                                        <div
                                                            key={ex.id}
                                                            className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                                                        >
                                                            <div className="min-w-0 flex-1">
                                                                <div className="text-xs font-bold text-slate-800 truncate">
                                                                    {ex.title}
                                                                </div>
                                                                <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                                                                    <span className="font-semibold text-slate-500">
                                                                        {ex.exam_type === 'live' ? '🔴 লাইভ এক্সাম' : '📝 প্র্যাকটিস'}
                                                                    </span>
                                                                    {ex.obtained_marks !== null && (
                                                                        <span className="font-extrabold text-emerald-700">
                                                                            নম্বর: {toBn(ex.obtained_marks)}/{toBn(ex.total_marks)} ({toBn(ex.percentage)}%)
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="flex items-center gap-1.5 shrink-0">
                                                                {ex.status_label === 'taken' ? (
                                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                                                        সম্পন্ন
                                                                    </span>
                                                                ) : ex.status_label === 'missed' ? (
                                                                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[10px]">
                                                                        মিসড (Absent)
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                                                                        বাকি
                                                                    </span>
                                                                )}

                                                                {ex.exam_type === 'live' && (ex.status_label === 'taken' || ex.status_label === 'missed') && (
                                                                    <Link
                                                                        to={`/student/leaderboard?exam_id=${ex.id}`}
                                                                        className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition-colors"
                                                                        title="লিডারবোর্ড দেখুন"
                                                                    >
                                                                        <Trophy className="w-3 h-3" />
                                                                    </Link>
                                                                )}

                                                                {ex.status_label !== 'taken' && (
                                                                    <Link
                                                                        to={`/exams/${ex.id}/take`}
                                                                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold transition-colors"
                                                                    >
                                                                        দিন
                                                                    </Link>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};
