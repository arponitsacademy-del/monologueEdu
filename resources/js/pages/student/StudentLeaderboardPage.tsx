import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import {
    Trophy,
    Crown,
    Medal,
    Award,
    BookOpen,
    Calendar,
    ChevronDown,
    Loader2,
    Sparkles,
    AlertCircle,
    CheckCircle2,
    Clock,
    UserCheck,
    FileText,
    Users,
    Radio
} from 'lucide-react';

interface EnrolledCourse {
    id: number;
    title: string;
    slug: string;
    thumbnail?: string | null;
}

interface LiveExamSummary {
    id: number;
    title: string;
    course_id?: number | null;
    course_title?: string | null;
    total_marks: number;
    duration_minutes: number;
    start_time?: string | null;
    end_time?: string | null;
    is_live_active: boolean;
    is_live_expired: boolean;
    participants_count: number;
    user_participated_live: boolean;
    user_status?: 'participated' | 'absent';
    user_rank: number | null;
    user_marks: number | null;
}

interface LeaderboardItem {
    rank: number;
    user_id: number;
    name: string;
    total_points: number;
    total_correct?: number;
    total_completion_seconds?: number;
    exams_count: number;
    is_current_user: boolean;
}

interface CurrentUserRanking {
    rank: number | null;
    user_id: number;
    name: string;
    total_points: number;
    total_correct?: number;
    exams_count: number;
    is_current_user: boolean;
    is_absent?: boolean;
}

const formatBengaliOrdinal = (rank: number): string => {
    if (rank === 1) return '১ম';
    if (rank === 2) return '২য়';
    if (rank === 3) return '৩য়';
    if (rank === 4) return '৪র্থ';
    if (rank === 5) return '৫ম';
    if (rank === 6) return '৬ষ্ঠ';
    if (rank === 7) return '৭ম';
    if (rank === 8) return '৮ম';
    if (rank === 9) return '৯ম';
    if (rank === 10) return '১০ম';
    return `${toBengaliNumber(rank)}তম`;
};

const toBengaliNumber = (num: number | string | null | undefined): string => {
    if (num === null || num === undefined) return '-';
    const bengaliDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    return String(num).replace(/[0-9]/g, (w) => bengaliDigits[+w]);
};

const getAvatarGradient = (name: string) => {
    const gradients = [
        'from-sky-500 to-indigo-600',
        'from-emerald-500 to-teal-600',
        'from-violet-500 to-purple-600',
        'from-amber-500 to-orange-600',
        'from-rose-500 to-pink-600',
        'from-cyan-500 to-blue-600',
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash += name.charCodeAt(i);
    return gradients[Math.abs(hash) % gradients.length];
};

export const StudentLeaderboardPage: React.FC = () => {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();

    const initialExamParam = searchParams.get('exam_id');
    const initialExamId: string | number = initialExamParam && !Number.isNaN(Number(initialExamParam))
        ? Number(initialExamParam)
        : 'all';

    // Filters: course_id ('all' | number), exam_id ('all' | number), and period ('week' | 'month' | 'all')
    const [selectedCourseId, setSelectedCourseId] = useState<string | number>('all');
    const [selectedExamId, setSelectedExamId] = useState<string | number>(initialExamId);
    const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'all'>('all');

    const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
    const [liveExams, setLiveExams] = useState<LiveExamSummary[]>([]);
    const [selectedExam, setSelectedExam] = useState<LiveExamSummary | null>(null);
    const [leaderboard, setLeaderboard] = useState<LeaderboardItem[]>([]);
    const [currentUser, setCurrentUser] = useState<CurrentUserRanking | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        fetchLeaderboard(selectedCourseId, selectedExamId, selectedPeriod);
    }, [selectedCourseId, selectedExamId, selectedPeriod]);

    const handleSelectCourse = (courseId: string | number) => {
        setSelectedCourseId(courseId);
        setSelectedExamId('all');
        setSearchParams({});
    };

    const handleSelectExam = (examId: string | number) => {
        setSelectedExamId(examId);
        if (examId === 'all') {
            setSearchParams({});
        } else {
            setSearchParams({ exam_id: String(examId) });
        }
    };

    const fetchLeaderboard = async (
        courseId: string | number,
        examId: string | number,
        period: 'week' | 'month' | 'all'
    ) => {
        setLoading(true);
        setErrorMsg('');
        try {
            const params: any = {
                period,
                course_id: courseId || 'all',
            };
            if (examId && examId !== 'all') {
                params.exam_id = examId;
            }

            const { data } = await apiClient.get('/student/leaderboard', { params });
            setEnrolledCourses(data.enrolled_courses || []);
            setLiveExams(data.live_exams || []);
            setSelectedExam(data.selected_exam || null);
            setLeaderboard(data.leaderboard || []);
            setCurrentUser(data.current_user || null);
        } catch (err: any) {
            console.error('Failed to load leaderboard', err);
            setErrorMsg('লিডারবোর্ড তথ্য লোড করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
        } finally {
            setLoading(false);
        }
    };

    // Extract Top 3 and rest
    const rank1 = leaderboard.find((item) => item.rank === 1);
    const rank2 = leaderboard.find((item) => item.rank === 2);
    const rank3 = leaderboard.find((item) => item.rank === 3);
    const restList = leaderboard.filter((item) => item.rank > 3);

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-20">
            {/* Header & Filter Row */}
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
                            <Trophy className="w-7 h-7 text-amber-500" />
                            <span>লিডারবোর্ড</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
                            লাইভ পরীক্ষায় অংশগ্রহণকারী শিক্ষার্থীদের ফলাফল ও মেধা তালিকা
                        </p>
                    </div>

                    {/* Time Filter Pills (Shown for overall leaderboard; per-exam always shows all live-time takers) */}
                    {selectedExamId === 'all' ? (
                        <div className="bg-slate-200/70 p-1.5 rounded-full inline-flex items-center text-xs font-bold self-start sm:self-auto shadow-2xs">
                            <button
                                type="button"
                                onClick={() => setSelectedPeriod('week')}
                                className={`px-4 py-1.5 rounded-full transition-all cursor-pointer ${
                                    selectedPeriod === 'week'
                                        ? 'bg-white text-slate-800 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                এই সপ্তাহ
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedPeriod('month')}
                                className={`px-4 py-1.5 rounded-full transition-all cursor-pointer ${
                                    selectedPeriod === 'month'
                                        ? 'bg-white text-slate-800 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                এই মাস
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedPeriod('all')}
                                className={`px-4 py-1.5 rounded-full transition-all cursor-pointer ${
                                    selectedPeriod === 'all'
                                        ? 'bg-white text-slate-800 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                সব সময়
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => handleSelectExam('all')}
                            className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors self-start sm:self-auto cursor-pointer"
                        >
                            ← সামগ্রিক লিডারবোর্ড দেখুন
                        </button>
                    )}
                </div>

                {/* Course Selection Tabs / Dropdown */}
                {enrolledCourses.length > 0 && (
                    <div className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 shrink-0">
                            <BookOpen className="w-4 h-4 text-sky-600" />
                            <span>কোর্স ফিল্টার:</span>
                        </div>

                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none flex-1">
                            <button
                                type="button"
                                onClick={() => handleSelectCourse('all')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                                    selectedCourseId === 'all'
                                        ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                আমার সকল কোর্স
                            </button>

                            {enrolledCourses.map((c) => (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => handleSelectCourse(c.id)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 truncate max-w-[200px] transition-all cursor-pointer ${
                                        selectedCourseId === c.id
                                            ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-xs'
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

                {/* Live Exams Selector (Shows names of all live exams taken during live time) */}
                {liveExams.length > 0 && (
                    <div className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-xs space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-slate-800">
                                <Radio className="w-4 h-4 text-rose-500" />
                                <span>লাইভ এক্সামভিত্তিক লিডারবোর্ড ({toBengaliNumber(liveExams.length)}টি লাইভ পরীক্ষা)</span>
                            </div>
                            <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                                পরীক্ষার নামে ক্লিক করে ঐ পরীক্ষার মেধাতালিকা দেখুন
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {/* Overall Combined Option */}
                            <button
                                type="button"
                                onClick={() => handleSelectExam('all')}
                                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                                    selectedExamId === 'all'
                                        ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-400 ring-2 ring-amber-400/25 shadow-xs'
                                        : 'bg-slate-50/70 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                        <Trophy className="w-3 h-3" />
                                        সামগ্রিক
                                    </span>
                                    <span className="text-[11px] font-bold text-slate-500">
                                        {toBengaliNumber(liveExams.length)}টি পরীক্ষা
                                    </span>
                                </div>
                                <div className="font-extrabold text-xs sm:text-sm text-slate-900">
                                    সকল লাইভ এক্সাম (মোট পয়েন্ট)
                                </div>
                                <div className="text-[11px] text-slate-500">
                                    সব লাইভ পরীক্ষার সম্মিলিত লিডারবোর্ড
                                </div>
                            </button>

                            {/* Individual Live Exam Cards */}
                            {liveExams.map((exam) => {
                                const isActive = Number(selectedExamId) === exam.id;
                                const isAbsent = !exam.user_participated_live;
                                return (
                                    <div
                                        key={exam.id}
                                        onClick={() => handleSelectExam(exam.id)}
                                        role="button"
                                        tabIndex={0}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                handleSelectExam(exam.id);
                                            }
                                        }}
                                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                            isActive
                                                ? 'bg-gradient-to-br from-sky-50 to-indigo-50 border-sky-500 ring-2 ring-sky-500/25 shadow-xs'
                                                : 'bg-white border-slate-200 hover:border-sky-300 hover:bg-sky-50/30'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-1.5">
                                            {exam.is_live_active ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500 text-white">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                                    লাইভ চলছে
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    লাইভ সম্পন্ন
                                                </span>
                                            )}

                                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                                                <Users className="w-3 h-3" />
                                                {toBengaliNumber(exam.participants_count)} জন
                                            </span>
                                        </div>

                                        <div>
                                            <div className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1" title={exam.title}>
                                                {exam.title}
                                            </div>
                                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                                {exam.course_title || 'লাইভ এক্সাম'} • পূর্ণমান {toBengaliNumber(exam.total_marks)}
                                            </div>
                                        </div>

                                        {/* Rank or Absent status + Leaderboard button right beside it */}
                                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                            {!isAbsent && exam.user_rank !== null ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-black text-[11px]">
                                                    <Award className="w-3 h-3 text-amber-500" />
                                                    <span>র‍্যাংক: {formatBengaliOrdinal(exam.user_rank)}</span>
                                                    <span className="text-slate-500 font-bold">({toBengaliNumber(exam.user_marks)}/{toBengaliNumber(exam.total_marks)})</span>
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[11px]">
                                                    অনুপস্থিত (Absent)
                                                </span>
                                            )}

                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleSelectExam(exam.id);
                                                }}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer ${
                                                    isActive
                                                        ? 'bg-sky-600 text-white shadow-2xs'
                                                        : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                                                }`}
                                            >
                                                <Trophy className="w-3 h-3" />
                                                <span>লিডারবোর্ড</span>
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* Error Message */}
            {errorMsg && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    <span>{errorMsg}</span>
                </div>
            )}

            {/* Loading State */}
            {loading ? (
                <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
                    <Loader2 className="w-9 h-9 text-sky-600 animate-spin" />
                    <span className="text-xs font-bold text-slate-500">লিডারবোর্ড লোড হচ্ছে...</span>
                </div>
            ) : leaderboard.length === 0 ? (
                /* Empty State */
                <div className="bg-white rounded-3xl p-10 sm:p-14 border border-slate-200/80 text-center shadow-xs space-y-4">
                    <div className="w-16 h-16 rounded-3xl bg-amber-50 text-amber-500 flex items-center justify-center mx-auto border border-amber-100">
                        <Trophy className="w-8 h-8" />
                    </div>
                    <div className="max-w-md mx-auto space-y-1.5">
                        <h3 className="text-base sm:text-lg font-black text-slate-900">
                            এখনও কোনো ফলাফল নেই
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500">
                            নির্বাচিত কোর্স ও সময়ের মধ্যে কোনো শিক্ষার্থী লাইভ পরীক্ষায় অংশগ্রহণ করেনি। লাইভ পরীক্ষায় অংশ নিয়ে সবার শীর্ষে জায়গা করে নিন!
                        </p>
                    </div>
                    <div className="pt-2">
                        <Link
                            to="/student/exams"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-sky-600/25 hover:from-sky-700 hover:to-indigo-700 transition-all"
                        >
                            <FileText className="w-4 h-4" />
                            <span>পরীক্ষাসমূহ দেখুন</span>
                        </Link>
                    </div>
                </div>
            ) : (
                <>
                    {/* Active Exam Banner when viewing a specific Live Exam leaderboard */}
                    {selectedExam && (
                        <div className="bg-gradient-to-r from-indigo-600 via-sky-600 to-cyan-600 text-white rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-black uppercase tracking-wider">
                                        লাইভ এক্সাম লিডারবোর্ড
                                    </span>
                                    {selectedExam.course_title && (
                                        <span className="text-xs font-bold text-sky-100">
                                            {selectedExam.course_title}
                                        </span>
                                    )}
                                </div>
                                <h2 className="text-base sm:text-lg font-black">{selectedExam.title}</h2>
                                <p className="text-xs text-sky-100 font-medium">
                                    পূর্ণমান: {toBengaliNumber(selectedExam.total_marks)} নম্বর • লাইভ সময়ে অংশগ্রহণকারী: {toBengaliNumber(selectedExam.participants_count)} জন
                                </p>
                            </div>
                            {selectedExam.user_participated_live && selectedExam.user_rank !== null ? (
                                <div className="bg-white/15 border border-white/25 rounded-xl px-4 py-2 text-center shrink-0">
                                    <div className="text-[10px] text-sky-100 font-bold">তোমার অবস্থান</div>
                                    <div className="text-lg font-black">
                                        {formatBengaliOrdinal(selectedExam.user_rank)}
                                        <span className="text-xs font-bold text-sky-100 ml-1.5">
                                            ({toBengaliNumber(selectedExam.user_marks)}/{toBengaliNumber(selectedExam.total_marks)})
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-rose-500/30 border border-rose-200/40 rounded-xl px-4 py-2 text-center shrink-0">
                                    <div className="text-[10px] text-rose-100 font-bold">তোমার অবস্থা</div>
                                    <div className="text-sm sm:text-base font-black text-white">
                                        অনুপস্থিত (Absent)
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* PODIUM CARD (TOP 3) */}
                    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs">
                        <div className="flex items-end justify-center gap-3 sm:gap-6 pt-6 pb-2">
                            {/* RANK 2 (Left - Silver Podium) */}
                            {rank2 ? (
                                <div className="flex flex-col items-center flex-1 max-w-[140px] sm:max-w-[160px] animate-in fade-in slide-in-from-bottom-4 duration-300">
                                    {/* Avatar */}
                                    <div className="relative mb-2">
                                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1 ring-4 ring-slate-300 bg-white shadow-md">
                                            <div
                                                className={`w-full h-full rounded-full bg-gradient-to-tr ${getAvatarGradient(
                                                    rank2.name
                                                )} text-white flex items-center justify-center font-black text-lg sm:text-xl`}
                                            >
                                                {rank2.name.charAt(0).toUpperCase()}
                                            </div>
                                        </div>
                                        {/* Rank Badge */}
                                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-slate-500 text-white font-black text-xs flex items-center justify-center border-2 border-white shadow-xs">
                                            ২
                                        </span>
                                    </div>

                                    {/* Name & Points */}
                                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-800 text-center truncate max-w-full">
                                        {rank2.name}
                                    </h4>
                                    <p className="text-[11px] sm:text-xs font-bold text-amber-600 mt-0.5">
                                        {selectedExam
                                            ? `${toBengaliNumber(rank2.total_points)} / ${toBengaliNumber(selectedExam.total_marks)} নম্বর`
                                            : `${toBengaliNumber(rank2.total_points)} পয়েন্ট`}
                                    </p>

                                    {/* Silver Pedestal */}
                                    <div className="w-full h-28 sm:h-36 bg-gradient-to-b from-slate-200 to-slate-300/80 rounded-t-2xl mt-3 flex items-center justify-center border-t-2 border-slate-300 shadow-inner">
                                        <span className="text-3xl sm:text-4xl font-black text-slate-500/80">২</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 max-w-[140px] sm:max-w-[160px] opacity-0" />
                            )}

                            {/* RANK 1 (Middle - Gold Podium - Highest Elevation) */}
                            {rank1 && (
                                <div className="flex flex-col items-center flex-1 max-w-[150px] sm:max-w-[180px] -mt-6 sm:-mt-8 z-10 animate-in fade-in slide-in-from-bottom-6 duration-300">
                                    {/* Crown Icon */}
                                    <Crown className="w-7 h-7 sm:w-8 sm:h-8 text-amber-500 animate-bounce" />

                                    {/* Avatar */}
                                    <div className="relative mb-2">
                                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1.5 ring-4 ring-amber-400 bg-white shadow-xl shadow-amber-500/20">
                                            <div
                                                className={`w-full h-full rounded-full bg-gradient-to-tr ${getAvatarGradient(
                                                    rank1.name
                                                )} text-white flex items-center justify-center font-black text-xl sm:text-2xl`}
                                            >
                                                {rank1.name.charAt(0).toUpperCase()}
                                            </div>
                                        </div>
                                        {/* Rank 1 Badge */}
                                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-7 h-7 rounded-full bg-amber-500 text-white font-black text-xs sm:text-sm flex items-center justify-center border-2 border-white shadow-sm">
                                            ১
                                        </span>
                                    </div>

                                    {/* Name & Points */}
                                    <h4 className="text-xs sm:text-base font-black text-slate-900 text-center truncate max-w-full">
                                        {rank1.name}
                                    </h4>
                                    <p className="text-xs sm:text-sm font-black text-amber-600 mt-0.5">
                                        {selectedExam
                                            ? `${toBengaliNumber(rank1.total_points)} / ${toBengaliNumber(selectedExam.total_marks)} নম্বর`
                                            : `${toBengaliNumber(rank1.total_points)} পয়েন্ট`}
                                    </p>

                                    {/* Gold Pedestal */}
                                    <div className="w-full h-40 sm:h-48 bg-gradient-to-b from-amber-100 via-amber-200/90 to-amber-300/70 rounded-t-2xl mt-3 flex items-center justify-center border-t-2 border-amber-300 shadow-inner">
                                        <span className="text-4xl sm:text-5xl font-black text-amber-600/90">১</span>
                                    </div>
                                </div>
                            )}

                            {/* RANK 3 (Right - Bronze Podium) */}
                            {rank3 ? (
                                <div className="flex flex-col items-center flex-1 max-w-[140px] sm:max-w-[160px] animate-in fade-in slide-in-from-bottom-4 duration-300">
                                    {/* Avatar */}
                                    <div className="relative mb-2">
                                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1 ring-4 ring-amber-700/40 bg-white shadow-md">
                                            <div
                                                className={`w-full h-full rounded-full bg-gradient-to-tr ${getAvatarGradient(
                                                    rank3.name
                                                )} text-white flex items-center justify-center font-black text-lg sm:text-xl`}
                                            >
                                                {rank3.name.charAt(0).toUpperCase()}
                                            </div>
                                        </div>
                                        {/* Rank 3 Badge */}
                                        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-amber-700 text-white font-black text-xs flex items-center justify-center border-2 border-white shadow-xs">
                                            ৩
                                        </span>
                                    </div>

                                    {/* Name & Points */}
                                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-800 text-center truncate max-w-full">
                                        {rank3.name}
                                    </h4>
                                    <p className="text-[11px] sm:text-xs font-bold text-amber-600 mt-0.5">
                                        {selectedExam
                                            ? `${toBengaliNumber(rank3.total_points)} / ${toBengaliNumber(selectedExam.total_marks)} নম্বর`
                                            : `${toBengaliNumber(rank3.total_points)} পয়েন্ট`}
                                    </p>

                                    {/* Bronze Pedestal */}
                                    <div className="w-full h-24 sm:h-28 bg-gradient-to-b from-stone-200 to-stone-300/80 rounded-t-2xl mt-3 flex items-center justify-center border-t-2 border-stone-300 shadow-inner">
                                        <span className="text-3xl sm:text-4xl font-black text-stone-500/80">৩</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 max-w-[140px] sm:max-w-[160px] opacity-0" />
                            )}
                        </div>
                    </div>

                    {/* FULL RANKINGS LIST (When a specific exam is selected show 1st, 2nd, 3rd, 4th...; otherwise show 4th+) */}
                    {(selectedExam ? leaderboard : restList).length > 0 && (
                        <div className="bg-white rounded-3xl p-3 sm:p-5 border border-slate-200/80 shadow-xs space-y-2">
                            {selectedExam && (
                                <div className="px-2 pb-2 border-b border-slate-100 flex items-center justify-between text-xs font-extrabold text-slate-700">
                                    <span>পূর্ণাঙ্গ মেধাতালিকা (১ম, ২য়, ৩য়... ও প্রাপ্ত নম্বর)</span>
                                    <span className="text-slate-400 font-bold">মোট {toBengaliNumber(leaderboard.length)} জন</span>
                                </div>
                            )}
                            <div className="divide-y divide-slate-100">
                            {(selectedExam ? leaderboard : restList).map((item) => (
                                <div
                                    key={item.user_id}
                                    className={`flex items-center justify-between p-3 sm:p-4 rounded-2xl transition-colors ${
                                        item.is_current_user
                                            ? 'bg-sky-50/70 border border-sky-200'
                                            : 'hover:bg-slate-50'
                                    }`}
                                >
                                    <div className="flex items-center gap-3.5 sm:gap-4 truncate">
                                        {/* Rank Number */}
                                        <span className={`min-w-8 px-1.5 py-0.5 rounded-lg text-center font-black text-xs sm:text-sm ${
                                            item.rank === 1
                                                ? 'bg-amber-100 text-amber-800'
                                                : item.rank === 2
                                                ? 'bg-slate-200 text-slate-700'
                                                : item.rank === 3
                                                ? 'bg-orange-100 text-orange-800'
                                                : 'text-slate-400'
                                        }`}>
                                            {formatBengaliOrdinal(item.rank)}
                                        </span>

                                        {/* Avatar */}
                                        <div
                                            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr ${getAvatarGradient(
                                                item.name
                                            )} text-white flex items-center justify-center font-bold text-xs sm:text-sm shadow-xs shrink-0`}
                                        >
                                            {item.name.charAt(0).toUpperCase()}
                                        </div>

                                        {/* Name & Details */}
                                        <div className="truncate">
                                            <div className="flex items-center gap-2">
                                                <h5 className="text-xs sm:text-sm font-extrabold text-slate-800 truncate">
                                                    {item.name}
                                                </h5>
                                                {item.is_current_user && (
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-100 text-sky-700">
                                                        তুমি
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[11px] text-slate-400 mt-0.5">
                                                {selectedExam
                                                    ? `সঠিক উত্তর: ${toBengaliNumber(item.total_correct ?? 0)}টি`
                                                    : `${toBengaliNumber(item.exams_count)} টি লাইভ পরীক্ষা সম্পন্ন`}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Points */}
                                    <div className="text-right shrink-0">
                                        <span className="text-sm sm:text-base font-black text-amber-600">
                                            {toBengaliNumber(item.total_points)}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-400 ml-1">
                                            {selectedExam ? `/ ${toBengaliNumber(selectedExam.total_marks)} নম্বর` : 'পয়েন্ট'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* FLOATING / STICKY BOTTOM CARD FOR CURRENT USER ("তুমি") */}
            {currentUser && (
                <div className="fixed bottom-4 left-3 right-3 sm:left-auto sm:right-6 sm:w-[calc(100%-20rem)] max-w-4xl z-40">
                    <div className="bg-gradient-to-r from-emerald-800 via-emerald-900 to-teal-950 text-white rounded-2xl p-3 sm:p-4 shadow-2xl border border-emerald-600/40 flex items-center justify-between backdrop-blur-md">
                        <div className="flex items-center gap-3 sm:gap-4 truncate">
                            {/* User Rank / Absent Badge */}
                            <div className={`w-8 h-8 rounded-full border flex items-center justify-center text-xs font-black shrink-0 ${
                                (currentUser.is_absent || (selectedExam && !selectedExam.user_participated_live))
                                    ? 'bg-rose-500/25 border-rose-400/50 text-rose-200'
                                    : 'bg-white/10 border-white/20 text-emerald-300'
                            }`}>
                                {(currentUser.is_absent || (selectedExam && !selectedExam.user_participated_live))
                                    ? 'A'
                                    : toBengaliNumber(currentUser.rank)}
                            </div>

                            {/* User Avatar */}
                            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-gradient-to-tr from-sky-400 to-indigo-500 text-white flex items-center justify-center font-black text-xs sm:text-sm shadow-md shrink-0 ring-2 ring-emerald-400/50">
                                {currentUser.name?.charAt(0).toUpperCase() || 'U'}
                            </div>

                            {/* Info */}
                            <div className="truncate">
                                <div className="flex items-center gap-2">
                                    <span className="text-xs sm:text-sm font-black text-white">তুমি</span>
                                    {currentUser.rank ? (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                                            {formatBengaliOrdinal(currentUser.rank)} স্থান
                                        </span>
                                    ) : (currentUser.is_absent || (selectedExam && !selectedExam.user_participated_live)) ? (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/35 text-rose-100 border border-rose-400/40">
                                            অনুপস্থিত (Absent)
                                        </span>
                                    ) : null}
                                </div>
                                <p className="text-[11px] text-emerald-200/80 truncate mt-0.5 font-medium">
                                    {selectedExam
                                        ? currentUser.rank
                                            ? `${selectedExam.title} • লাইভ ফলাফল`
                                            : `${selectedExam.title} • লাইভ পরীক্ষায় অনুপস্থিত`
                                        : currentUser.total_points > 0
                                            ? `${toBengaliNumber(currentUser.exams_count)}টি লাইভ পরীক্ষা সম্পন্ন`
                                            : 'লাইভ পরীক্ষা দিয়ে পয়েন্ট জেতো'}
                                </p>
                            </div>
                        </div>

                        {/* Points / Absent */}
                        <div className="text-right shrink-0 pl-3">
                            {(currentUser.is_absent || (selectedExam && !selectedExam.user_participated_live)) ? (
                                <span className="inline-block px-3 py-1 rounded-xl bg-rose-500/30 border border-rose-400/40 text-xs sm:text-sm font-black text-rose-100">
                                    অনুপস্থিত
                                </span>
                            ) : (
                                <>
                                    <span className="text-lg sm:text-2xl font-black text-emerald-300">
                                        {toBengaliNumber(currentUser.total_points)}
                                    </span>
                                    <span className="text-[10px] font-bold text-emerald-200/70 ml-1">
                                        {selectedExam ? `/ ${toBengaliNumber(selectedExam.total_marks)} নম্বর` : 'পয়েন্ট'}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

