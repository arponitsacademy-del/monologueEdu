import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiClient, getImageUrl } from '../../api/client';
import { Course } from '../../types';
import { PublicCourseCard } from '../../components/shared/PublicCourseCard';
import {
    GraduationCap,
    BookOpen,
    CheckCircle2,
    Loader2,
    Sparkles,
    MessageSquare,
} from 'lucide-react';

interface TeacherData {
    id: number;
    name: string;
    designation: string;
    institution: string;
    photo_url?: string | null;
    bio?: string | null;
    expertise?: string | null;
    experience?: string | null;
    social_links?: any;
    courses_count: number;
    total_students: number;
}

export const TeacherProfilePage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const [teacher, setTeacher] = useState<TeacherData | null>(null);
    const [courses, setCourses] = useState<Course[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchTeacherProfile();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, [id]);

    const fetchTeacherProfile = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await apiClient.get(`/teachers/${id}`);
            if (res.data?.teacher) {
                setTeacher(res.data.teacher);
                setCourses(res.data.courses || []);
            } else {
                setError('ইন্সট্রাক্টর প্রোফাইল খুঁজে পাওয়া যায়নি।');
            }
        } catch (err: any) {
            console.error('Failed to load teacher profile', err);
            setError('ইন্সট্রাক্টর প্রোফাইল লোড করতে সমস্যা হয়েছে বা খুঁজে পাওয়া যায়নি।');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-[60vh] flex flex-col items-center justify-center text-[var(--text-muted)]">
                <Loader2 className="w-10 h-10 animate-spin text-[var(--brand-blue)] mb-3" />
                <p className="text-sm font-semibold">শিক্ষকের প্রোফাইল লোড হচ্ছে...</p>
            </div>
        );
    }

    if (error || !teacher) {
        return (
            <div className="max-w-2xl mx-auto px-5 py-20 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[var(--danger-soft)] text-rose-600 grid place-items-center mx-auto">
                    <GraduationCap className="w-8 h-8" />
                </div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">
                    {error || 'শিক্ষকের প্রোফাইল পাওয়া যায়নি'}
                </h2>
                <p className="text-sm text-[var(--text-muted)]">অনুগ্রহ করে ইউআরএল চেক করুন অথবা হোমপেজে ফিরে যান।</p>
                <Link
                    to="/"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--brand-blue)] text-white font-bold text-xs shadow-glow-blue"
                >
                    হোমপেজে ফিরে যান
                </Link>
            </div>
        );
    }

    const photoSrc = teacher.photo_url ? getImageUrl(teacher.photo_url) : '';
    const skills = teacher.expertise
        ? teacher.expertise.split(',').map((s) => s.trim()).filter(Boolean)
        : ['Academic Mentorship', 'Concept Mastery'];

    return (
        <div className="py-10 max-w-[1240px] mx-auto px-5 space-y-10">
            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                <Link to="/" className="hover:text-[var(--brand-blue)]">হোম</Link>
                <span>/</span>
                <Link to="/#mentors" className="hover:text-[var(--brand-blue)]">মেন্টর প্যানেল</Link>
                <span>/</span>
                <span className="text-[var(--brand-blue)]">{teacher.name}</span>
            </nav>

            {/* Hero Profile Card */}
            <section className="rounded-[28px] p-7 sm:p-9 bg-[var(--surface)] border border-[var(--border)] shadow-md grid md:grid-cols-[220px_minmax(0,1fr)] gap-8 items-center">
                <div
                    className="relative w-48 h-48 md:w-[220px] md:h-[220px] mx-auto rounded-3xl overflow-hidden grid place-items-center text-white font-en-num text-5xl font-extrabold shadow-xl"
                    style={{ background: 'linear-gradient(135deg, #1E3A8A, #FD731C)' }}
                >
                    {photoSrc ? (
                        <img src={photoSrc} alt={teacher.name} className="w-full h-full object-cover object-top" />
                    ) : (
                        (teacher.name || 'T').charAt(0).toUpperCase()
                    )}
                    <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-[11px] font-bold shadow">
                        ✓ ভেরিফায়েড
                    </span>
                </div>

                <div className="space-y-4 text-center md:text-left">
                    <div className="flex flex-wrap justify-center md:justify-start gap-2">
                        <span className="px-3 py-1 rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] dark:text-blue-300 text-xs font-bold border border-[var(--brand-blue-border)]">
                            {teacher.institution || 'Monologue Edu Faculty'}
                        </span>
                    </div>

                    <div>
                        <h1 className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">{teacher.name}</h1>
                        <p className="text-base font-semibold text-[var(--brand-blue)] dark:text-blue-300 mt-1">
                            {teacher.designation || 'শিক্ষক মেন্টর'}
                        </p>
                    </div>

                    <div className="grid grid-cols-3 gap-3 max-w-md mx-auto md:mx-0">
                        <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
                            <strong className="block font-en-num text-xl text-[var(--text-primary)]">
                                {courses.length || teacher.courses_count || 0}
                            </strong>
                            <span className="text-xs text-[var(--text-muted)]">চলমান কোর্স</span>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
                            <strong className="block font-en-num text-xl text-[var(--text-primary)]">
                                {teacher.total_students ? `${teacher.total_students.toLocaleString('en-US')}+` : '10,000+'}
                            </strong>
                            <span className="text-xs text-[var(--text-muted)]">শিক্ষার্থী</span>
                        </div>
                        <div className="p-3 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
                            <strong className="block font-en-num text-xl text-[var(--text-primary)]">5.0★</strong>
                            <span className="text-xs text-[var(--text-muted)]">রেটিং</span>
                        </div>
                    </div>

                    <div className="flex flex-wrap justify-center md:justify-start gap-3">
                        <a
                            href="#teacher-courses"
                            className="px-5 py-2.5 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-sm font-bold shadow-glow-blue transition-all"
                        >
                            কোর্সগুলো দেখো ↓
                        </a>
                        <Link
                            to="/courses"
                            className="px-5 py-2.5 rounded-full border border-[var(--border-strong)] text-sm font-bold text-[var(--text-primary)] hover:border-[var(--brand-blue)] transition-colors"
                        >
                            সকল কোর্স →
                        </Link>
                    </div>
                </div>
            </section>

            {/* Bio + Highlights */}
            <div className="grid lg:grid-cols-[1.45fr_1fr] gap-6">
                <div className="rounded-3xl p-6 bg-[var(--surface)] border border-[var(--border)] space-y-4">
                    <h2 className="text-xl font-bold text-[var(--text-primary)]">শিক্ষক পরিচিতি ও অভিজ্ঞতা</h2>
                    <p className="text-[15px] leading-[1.88] text-[var(--text-secondary)]">
                        {teacher.bio ||
                            'মনোলগ এডুর অভিজ্ঞ ও নিবেদিতপ্রাণ শিক্ষক। শিক্ষার্থীদের জন্য জটিল বিষয়গুলো সহজ ও সাবলীলভাবে উপস্থাপন করে কনসেপচুয়াল মাস্টারি তৈরি করাই তাঁর প্রধান লক্ষ্য।'}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-2">
                        {skills.map((s) => (
                            <span
                                key={s}
                                className="px-3 py-1 rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] dark:text-blue-300 border border-[var(--brand-blue-border)] text-xs font-bold"
                            >
                                {s}
                            </span>
                        ))}
                    </div>
                </div>

                <div className="rounded-3xl p-6 bg-[var(--surface)] border border-[var(--border)] space-y-3">
                    <h2 className="text-xl font-bold flex items-center gap-2 text-[var(--text-primary)]">
                        <Sparkles className="w-5 h-5 text-[var(--brand-orange)]" /> প্রধান বৈশিষ্ট্য
                    </h2>
                    {[
                        { icon: GraduationCap, t: 'শিক্ষাপ্রতিষ্ঠান', d: teacher.institution || 'Monologue Edu' },
                        { icon: CheckCircle2, t: 'পড়ানোর পদ্ধতি', d: 'বেসিক থেকে অ্যাডভান্সড, পরীক্ষাভিত্তিক ও সহজ উপস্থাপন' },
                        { icon: MessageSquare, t: 'অভিজ্ঞতা ও সাপোর্ট', d: teacher.experience || 'সরাসরি ডাউট সলভিং ও নিয়মিত গাইডলাইন' },
                    ].map((h) => {
                        const Icon = h.icon;
                        return (
                            <div key={h.t} className="flex gap-3 p-3.5 rounded-2xl bg-[var(--bg)] border border-[var(--border)]">
                                <span className="w-8 h-8 rounded-xl bg-[var(--brand-orange-soft)] text-[var(--brand-orange)] grid place-items-center shrink-0">
                                    <Icon className="w-4 h-4" />
                                </span>
                                <div>
                                    <strong className="block text-sm text-[var(--text-primary)]">{h.t}</strong>
                                    <span className="text-xs text-[var(--text-secondary)]">{h.d}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Courses Taught */}
            <section id="teacher-courses" className="scroll-mt-24">
                <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
                    <h2 className="text-2xl font-bold text-[var(--text-primary)]">{teacher.name}-এর কোর্সসমূহ</h2>
                    <span className="px-3 py-1 rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] dark:text-blue-300 border border-[var(--brand-blue-border)] text-xs font-bold">
                        {courses.length} টি সক্রিয় কোর্স
                    </span>
                </div>

                {courses.length > 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {courses.map((c) => (
                            <PublicCourseCard key={c.id} course={c} />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-3xl p-10 bg-[var(--surface)] border border-[var(--border)] text-center space-y-3">
                        <BookOpen className="w-10 h-10 text-[var(--text-muted)] opacity-50 mx-auto" />
                        <p className="font-bold text-[var(--text-primary)]">মূল একাডেমিক ফ্যাকাল্টি ও মেন্টর</p>
                        <p className="text-sm text-[var(--text-secondary)]">আসন্ন ব্যাচগুলোতে ক্লাস ও একাডেমিক গাইডলাইন পরিচালনা করছেন।</p>
                        <Link
                            to="/courses"
                            className="inline-block px-5 py-2.5 rounded-full bg-[var(--brand-blue)] text-white text-sm font-bold"
                        >
                            সবগুলো কোর্স দেখো →
                        </Link>
                    </div>
                )}
            </section>
        </div>
    );
};
