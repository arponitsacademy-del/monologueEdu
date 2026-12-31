import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Users, Video } from 'lucide-react';
import { Course } from '../../types';
import { formatBDT, getImageUrl } from '../../api/client';

interface PublicCourseCardProps {
    course: Course;
}

export const PublicCourseCard: React.FC<PublicCourseCardProps> = ({ course }) => {
    const thumbUrl = getImageUrl(course.thumbnail || (course as any).thumbnail_url);

    const regularPrice = Number(course.price || 0);
    const hasSale =
        course.sale_price !== null &&
        course.sale_price !== undefined &&
        Number(course.sale_price) < regularPrice;
    const displayPrice = hasSale
        ? Number(course.sale_price)
        : Number(course.effective_price ?? regularPrice);
    const saveAmount = hasSale ? Math.max(0, Math.round(regularPrice - displayPrice)) : 0;
    const discountPercent =
        course.discount_percent && course.discount_percent > 0
            ? course.discount_percent
            : hasSale && regularPrice > 0
            ? Math.round(((regularPrice - displayPrice) / regularPrice) * 100)
            : 0;

    const categoryLabel =
        course.categories && course.categories.length > 0
            ? course.categories[0].name
            : 'অনলাইন ব্যাচ';

    const primaryInstructor: any =
        course.instructors && course.instructors.length > 0
            ? course.instructors[0]
            : course.instructor || null;
    const instructorName =
        course.instructors && course.instructors.length > 0
            ? course.instructors.map((i) => i.name).join(', ')
            : course.instructor?.name || 'অভিজ্ঞ মেন্টর';
    const rawMentorPhoto =
        primaryInstructor?.photo_url ||
        primaryInstructor?.teacher_profile?.photo_url ||
        primaryInstructor?.teacherProfile?.photo_url ||
        null;
    const mentorPhoto = rawMentorPhoto ? getImageUrl(rawMentorPhoto) : '';
    const totalStudents =
        Number(course.fake_enrollment_count || 0) + Number(course.enrollments_count || 0);

    return (
        <article className="group flex flex-col h-full rounded-[22px] bg-[var(--surface)] border border-[var(--border)] overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1.5 hover:border-[var(--brand-blue-border)] transition-all duration-300">
            <Link
                to={`/courses/${course.slug}`}
                className="block relative aspect-video w-full overflow-hidden bg-[var(--bg-subtle)]"
            >
                {thumbUrl ? (
                    <img
                        src={thumbUrl}
                        alt={course.title}
                        loading="lazy"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                            const fallback = e.currentTarget.parentElement?.querySelector('.fallback-thumb') as HTMLElement;
                            if (fallback) fallback.style.display = 'flex';
                        }}
                    />
                ) : null}
                <div
                    className={`fallback-thumb w-full h-full ${thumbUrl ? 'hidden' : 'flex'} flex-col justify-end p-5 text-white bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#EA580C]`}
                >
                    <BookOpen className="w-8 h-8 text-white/80 mb-2" />
                    <div className="text-lg font-extrabold line-clamp-2">{course.title}</div>
                </div>
            </Link>

            <div className="flex flex-col flex-1 p-4 sm:p-5 gap-3">
                {/* Category & Discount / Free Pills */}
                <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] dark:text-blue-300 text-[11px] font-bold border border-[var(--brand-blue-border)] truncate max-w-[60%]">
                        {categoryLabel}
                    </span>

                    {displayPrice === 0 ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-[var(--success-soft)] text-emerald-600 dark:text-emerald-300 border-[var(--success-border)] shrink-0">
                            ফ্রি কোর্স
                        </span>
                    ) : discountPercent > 0 ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-[var(--brand-orange-soft)] text-[var(--brand-orange)] border-[var(--brand-orange-border)] shrink-0 font-en-num">
                            -{discountPercent}% ছাড়
                        </span>
                    ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold border bg-[var(--brand-orange-soft)] text-[var(--brand-orange)] border-[var(--brand-orange-border)] shrink-0">
                            ভর্তি চলছে
                        </span>
                    )}
                </div>

                {/* Title */}
                <h3 className="text-[16px] font-bold text-[var(--text-primary)] leading-snug line-clamp-2 min-h-[2.7em]">
                    <Link
                        to={`/courses/${course.slug}`}
                        className="hover:text-[var(--brand-blue)] transition-colors"
                    >
                        {course.title}
                    </Link>
                </h3>

                {/* Mentor Row */}
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)]">
                    <div className="w-6 h-6 rounded-full overflow-hidden shrink-0 grid place-items-center text-[10px] font-bold text-white bg-gradient-to-br from-[#1E3A8A] to-[#FD731C]">
                        {mentorPhoto ? (
                            <img
                                src={mentorPhoto}
                                alt={instructorName}
                                className="w-full h-full object-cover object-top"
                                onError={(e) => {
                                    (e.currentTarget as HTMLElement).style.display = 'none';
                                }}
                            />
                        ) : (
                            instructorName.charAt(0).toUpperCase()
                        )}
                    </div>
                    <span className="truncate">{instructorName}</span>
                </div>

                {/* Stats Row */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                        <Video className="w-3.5 h-3.5 text-[var(--brand-blue)] shrink-0" />
                        <span className="truncate">{course.lessons_count || 0} টি ক্লাস</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 truncate">
                        <Users className="w-3.5 h-3.5 text-[var(--brand-orange)] shrink-0" />
                        <span className="truncate">{totalStudents.toLocaleString('en-US')} শিক্ষার্থী</span>
                    </span>
                </div>

                {/* Price & Action */}
                <div className="mt-auto pt-3 border-t border-dashed border-[var(--border)] space-y-2.5">
                    <div className="flex items-baseline gap-2 flex-wrap">
                        {displayPrice === 0 ? (
                            <span className="font-en-num text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                                ফ্রি
                            </span>
                        ) : (
                            <>
                                <span className="font-en-num text-xl font-extrabold text-[var(--brand-blue)] dark:text-blue-300">
                                    {formatBDT(displayPrice)}
                                </span>
                                {hasSale && (
                                    <span className="font-en-num text-sm line-through text-[var(--text-muted)]">
                                        {formatBDT(regularPrice)}
                                    </span>
                                )}
                                {saveAmount > 0 && (
                                    <span className="ml-auto text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--success-soft)] text-emerald-600 dark:text-emerald-300 border border-[var(--success-border)] font-en-num">
                                        সাশ্রয় {formatBDT(saveAmount)}
                                    </span>
                                )}
                            </>
                        )}
                    </div>

                    <Link
                        to={`/courses/${course.slug}`}
                        className="w-full h-10 rounded-full bg-[var(--brand-blue)] hover:bg-[var(--brand-blue-hover)] text-white text-sm font-bold inline-flex items-center justify-center shadow-sm hover:shadow-glow-blue transition-all"
                    >
                        {displayPrice === 0 ? 'ফ্রি দেখো →' : 'বিস্তারিত দেখো →'}
                    </Link>
                </div>
            </div>
        </article>
    );
};
