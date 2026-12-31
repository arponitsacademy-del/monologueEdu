<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Exam;
use App\Models\ExamActivityLog;
use App\Models\ExamQuestion;
use App\Models\ExamSubmission;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\LiveClass;
use App\Models\LiveClassAttendance;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class StudentProgressController extends Controller
{
    /**
     * Comprehensive course-wise progress tracker for the authenticated student:
     * - Recorded & Live classes attended, watched minutes, and missed classes
     * - Exams taken, missed exams, accuracy rate, and score averages
     * - Daily learning time breakdown (7d / 30d / all)
     * - Chronological Performance Curve for exam score & accuracy trends
     */
    public function index(Request $request): JsonResponse
    {
        LessonProgress::ensureTrackingSchema();
        LiveClassAttendance::ensureTableExists();
        ExamActivityLog::ensureAntiCheatingSchema();
        ExamQuestion::ensureMeritSchema();

        $user = $request->user();

        // 1. Fetch active, non-expired enrolled courses
        $enrollments = Enrollment::where('user_id', $user->id)
            ->where('status', Enrollment::STATUS_ACTIVE)
            ->where(function ($q) {
                $q->whereNull('expires_at')
                  ->orWhere('expires_at', '>', now());
            })
            ->with(['course:id,title,slug,thumbnail,status'])
            ->latest('enrolled_at')
            ->get()
            ->filter(fn ($enr) => $enr->course !== null)
            ->values();

        $enrolledCoursesCollection = $enrollments->map(fn ($enr) => $enr->course);

        // Allow admin/teacher preview if they have no student enrollments
        if ($enrolledCoursesCollection->isEmpty() && $user->role !== User::ROLE_STUDENT) {
            $enrolledCoursesCollection = Course::where('status', Course::STATUS_PUBLISHED)
                ->select('id', 'title', 'slug', 'thumbnail', 'status')
                ->latest()
                ->take(10)
                ->get();
        }

        $enrolledCourseIds = $enrolledCoursesCollection->pluck('id')->map(fn ($id) => (int) $id)->values()->all();

        // 2. Determine selected course filter
        $rawCourseId = $request->input('course_id', 'all');
        $selectedCourseId = ($rawCourseId && $rawCourseId !== 'all') ? (int) $rawCourseId : 'all';

        if ($selectedCourseId !== 'all') {
            if ($user->role === User::ROLE_STUDENT && ! in_array($selectedCourseId, $enrolledCourseIds, true)) {
                $targetCourseIds = [];
            } else {
                $targetCourseIds = [$selectedCourseId];
            }
        } else {
            $targetCourseIds = $enrolledCourseIds;
        }

        // 3. Determine date window for daily learning time & learning activity period ('7d' | '10d' | '15d' | '30d' | 'all')
        $period = in_array($request->input('period'), ['7d', '10d', '15d', '30d', 'all'], true)
            ? $request->input('period')
            : '7d';
        $offset = max(0, min(52, (int) $request->input('offset', 0)));

        $now = now();
        $windowDaysMap = [
            '7d' => 7,
            '10d' => 10,
            '15d' => 15,
            '30d' => 30,
        ];
        $windowDays = $windowDaysMap[$period] ?? 7;

        if ($period === 'all') {
            $rangeEnd = $now->copy()->endOfDay();
            $rangeStart = $now->copy()->subDays(29)->startOfDay();
            $dateRangeLabel = 'সব সময় (All Time)';
        } else {
            $rangeEnd = $now->copy()->subDays($offset * $windowDays)->endOfDay();
            $rangeStart = $rangeEnd->copy()->subDays($windowDays - 1)->startOfDay();
            $dateRangeLabel = $rangeStart->format('M j') . ' - ' . $rangeEnd->format('M j, Y');
        }

        // Determine flexible day range for Performance Curve ('all' or custom integer 1..365 days)
        $rawCurveDays = $request->input('curve_days', 'all');
        $curveDays = 'all';
        if ($rawCurveDays !== null && $rawCurveDays !== '' && $rawCurveDays !== 'all') {
            $parsedCurveDays = (int) $rawCurveDays;
            if ($parsedCurveDays > 0) {
                $curveDays = max(1, min(365, $parsedCurveDays));
            }
        }
        $curveStart = is_int($curveDays)
            ? $now->copy()->subDays($curveDays - 1)->startOfDay()
            : null;
        $curveRangeLabel = is_int($curveDays)
            ? "গত {$curveDays} দিন (" . $curveStart->format('M j') . ' - ' . $now->format('M j, Y') . ')'
            : 'সব সময় (All Time)';

        // 4. Load lessons, lesson progress, live classes, live attendances, exams, and exam submissions for target courses
        $lessons = empty($targetCourseIds)
            ? collect()
            : Lesson::whereIn('course_id', $targetCourseIds)
                ->where(function ($q) {
                    $q->whereNull('status')->orWhere('status', 'published');
                })
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['id', 'course_id', 'title', 'duration_minutes', 'created_at']);

        $lessonProgressRows = empty($targetCourseIds)
            ? collect()
            : LessonProgress::where('user_id', $user->id)
                ->whereIn('course_id', $targetCourseIds)
                ->get();
        $progressByLessonId = $lessonProgressRows->keyBy('lesson_id');

        $liveClasses = (empty($targetCourseIds) || ! Schema::hasTable('live_classes'))
            ? collect()
            : LiveClass::whereIn('course_id', $targetCourseIds)
                ->where('status', '!=', LiveClass::STATUS_CANCELLED)
                ->orderByDesc('start_time')
                ->get(['id', 'course_id', 'title', 'start_time', 'end_time', 'status']);

        $liveAttendances = (empty($targetCourseIds) || ! Schema::hasTable('live_class_attendances'))
            ? collect()
            : LiveClassAttendance::where('user_id', $user->id)
                ->whereIn('course_id', $targetCourseIds)
                ->get();
        $attendanceByLiveClassId = $liveAttendances->keyBy('live_class_id');

        // Published exams belonging to target courses
        $exams = empty($targetCourseIds)
            ? collect()
            : Exam::where('status', Exam::STATUS_PUBLISHED)
                ->where(function ($q) use ($targetCourseIds) {
                    $q->whereIn('course_id', $targetCourseIds)
                      ->orWhereHas('courses', fn ($cq) => $cq->whereIn('courses.id', $targetCourseIds));
                })
                ->with(['course:id,title', 'courses:id,title'])
                ->orderBy('created_at')
                ->orderBy('id')
                ->get();

        $examIds = $exams->pluck('id')->all();

        $completedSubmissions = empty($examIds)
            ? collect()
            : ExamSubmission::where('user_id', $user->id)
                ->whereIn('exam_id', $examIds)
                ->whereIn('status', [ExamSubmission::STATUS_SUBMITTED, ExamSubmission::STATUS_EVALUATED])
                ->orderBy('submitted_at')
                ->orderBy('id')
                ->get();

        $submissionsByExamId = $completedSubmissions->groupBy('exam_id');
        $examsById = $exams->keyBy('id');

        // 5. Compute overall summary metrics across target courses
        $recordedTotal = $lessons->count();
        $recordedCompleted = 0;
        $recordedWatchSeconds = 0;

        foreach ($lessons as $lesson) {
            $prog = $progressByLessonId->get($lesson->id);
            $isCompleted = $prog && $prog->is_completed;
            if ($isCompleted) {
                $recordedCompleted++;
            }

            if ($prog) {
                $sec = (int) ($prog->watch_seconds ?? 0);
                // Fallback to lesson duration if completed before watch-time tracking existed
                if ($sec <= 0 && $isCompleted && $lesson->duration_minutes > 0) {
                    $sec = (int) $lesson->duration_minutes * 60;
                }
                $recordedWatchSeconds += $sec;
            }
        }
        $recordedMissed = max(0, $recordedTotal - $recordedCompleted);

        // Live classes held (live, completed, or start_time already passed)
        $heldLiveClasses = $liveClasses->filter(function (LiveClass $lc) use ($now) {
            return in_array($lc->status, [LiveClass::STATUS_LIVE, LiveClass::STATUS_COMPLETED], true)
                || ($lc->start_time && $lc->start_time->lte($now));
        })->values();

        $liveTotal = $heldLiveClasses->count();
        $liveAttended = 0;
        $liveWatchSeconds = 0;

        foreach ($heldLiveClasses as $lc) {
            $att = $attendanceByLiveClassId->get($lc->id);
            if ($att) {
                $liveAttended++;
                $sec = (int) ($att->watch_seconds ?? 0);
                if ($sec <= 0 && $lc->start_time && $lc->end_time && $lc->end_time->gt($lc->start_time)) {
                    $sec = min(7200, (int) $lc->start_time->diffInSeconds($lc->end_time));
                } elseif ($sec <= 0) {
                    $sec = 1800; // default 30m estimate for attended live class with no heartbeat yet
                }
                $liveWatchSeconds += $sec;
            }
        }
        $liveMissed = max(0, $liveTotal - $liveAttended);

        $totalClassesCount = $recordedTotal + $liveTotal;
        $completedClassesCount = $recordedCompleted + $liveAttended;
        $missedClassesCount = $recordedMissed + $liveMissed;
        $classCompletionRate = $totalClassesCount > 0
            ? (int) round(($completedClassesCount / $totalClassesCount) * 100)
            : 0;
        $liveAttendanceRate = $liveTotal > 0
            ? (int) round(($liveAttended / $liveTotal) * 100)
            : ($recordedTotal > 0 ? (int) round(($recordedCompleted / $recordedTotal) * 100) : 0);

        // Exam stats
        $availableExams = $exams->filter(fn (Exam $e) => ! $e->isLiveUpcoming())->values();
        $examsTotal = $availableExams->count();
        $examsTaken = 0;
        $examsMissed = 0;
        $liveExamsTotal = 0;
        $liveExamsTaken = 0;
        $liveExamsMissed = 0;
        $practiceExamsTaken = 0;

        foreach ($availableExams as $exam) {
            $subs = $submissionsByExamId->get($exam->id, collect());
            $hasAnyAttempt = $subs->isNotEmpty();

            if ($exam->isLiveExam()) {
                $liveExamsTotal++;
                $hasLiveAttempt = $subs->contains(fn ($s) => ($s->attempt_type ?? ExamSubmission::ATTEMPT_PRACTICE) === ExamSubmission::ATTEMPT_LIVE);
                if ($hasLiveAttempt) {
                    $liveExamsTaken++;
                    $examsTaken++;
                } elseif ($exam->isLiveExpired()) {
                    $liveExamsMissed++;
                    $examsMissed++;
                } elseif ($hasAnyAttempt) {
                    $examsTaken++;
                } else {
                    $examsMissed++;
                }
            } else {
                if ($hasAnyAttempt) {
                    $practiceExamsTaken++;
                    $examsTaken++;
                } else {
                    $examsMissed++;
                }
            }
        }

        // Accuracy & exam time
        $totalAnswered = (int) $completedSubmissions->sum('total_answered');
        $totalCorrect = (int) $completedSubmissions->sum('total_correct');
        $examAccuracyRate = $totalAnswered > 0 ? round(($totalCorrect / $totalAnswered) * 100, 1) : 0;

        $liveExamSeconds = 0;
        $practiceExamSeconds = 0;
        foreach ($completedSubmissions as $sub) {
            $sec = $sub->completion_time_seconds !== null
                ? max(0, (int) $sub->completion_time_seconds)
                : max(0, (int) $sub->getEffectiveCompletionTimeSeconds());
            $parentExam = $examsById->get($sub->exam_id);
            if ($parentExam && $parentExam->isLiveExam() && ($sub->attempt_type ?? '') === ExamSubmission::ATTEMPT_LIVE) {
                $liveExamSeconds += $sec;
            } else {
                $practiceExamSeconds += $sec;
            }
        }

        // 6. Build Daily Learning Time Series for the selected window
        $dailyBuckets = [];
        $cursor = $rangeStart->copy();
        while ($cursor->lte($rangeEnd)) {
            $key = $cursor->format('Y-m-d');
            $dailyBuckets[$key] = [
                'date' => $key,
                'day_label' => $windowDays <= 7 ? $cursor->format('D') : $cursor->format('d M'),
                'live_class_seconds' => 0,
                'video_seconds' => 0,
                'live_exam_seconds' => 0,
                'practice_exam_seconds' => 0,
            ];
            $cursor->addDay();
        }

        $windowLiveClassSec = 0;
        $windowVideoSec = 0;
        $windowLiveExamSec = 0;
        $windowPracticeExamSec = 0;

        foreach ($lessonProgressRows as $prog) {
            $ts = $prog->last_accessed_at ?? $prog->completed_at ?? $prog->updated_at;
            if (! $ts) {
                continue;
            }
            $lesson = $lessons->firstWhere('id', $prog->lesson_id);
            $sec = (int) ($prog->watch_seconds ?? 0);
            if ($sec <= 0 && $prog->is_completed && $lesson && $lesson->duration_minutes > 0) {
                $sec = (int) $lesson->duration_minutes * 60;
            }
            if ($period === 'all' || ($ts->gte($rangeStart) && $ts->lte($rangeEnd))) {
                $windowVideoSec += $sec;
            }
            $dayKey = $ts->format('Y-m-d');
            if (isset($dailyBuckets[$dayKey])) {
                $dailyBuckets[$dayKey]['video_seconds'] += $sec;
            }
        }

        foreach ($liveAttendances as $att) {
            $ts = $att->last_seen_at ?? $att->joined_at ?? $att->updated_at;
            if (! $ts) {
                continue;
            }
            $lc = $liveClasses->firstWhere('id', $att->live_class_id);
            $sec = (int) ($att->watch_seconds ?? 0);
            if ($sec <= 0 && $lc && $lc->start_time && $lc->end_time && $lc->end_time->gt($lc->start_time)) {
                $sec = min(7200, (int) $lc->start_time->diffInSeconds($lc->end_time));
            } elseif ($sec <= 0) {
                $sec = 1800;
            }
            if ($period === 'all' || ($ts->gte($rangeStart) && $ts->lte($rangeEnd))) {
                $windowLiveClassSec += $sec;
            }
            $dayKey = $ts->format('Y-m-d');
            if (isset($dailyBuckets[$dayKey])) {
                $dailyBuckets[$dayKey]['live_class_seconds'] += $sec;
            }
        }

        foreach ($completedSubmissions as $sub) {
            $ts = $sub->submitted_at ?? $sub->updated_at;
            if (! $ts) {
                continue;
            }
            $sec = $sub->completion_time_seconds !== null
                ? max(0, (int) $sub->completion_time_seconds)
                : max(0, (int) $sub->getEffectiveCompletionTimeSeconds());
            $parentExam = $examsById->get($sub->exam_id);
            $isLiveAttempt = $parentExam && $parentExam->isLiveExam() && ($sub->attempt_type ?? '') === ExamSubmission::ATTEMPT_LIVE;

            if ($period === 'all' || ($ts->gte($rangeStart) && $ts->lte($rangeEnd))) {
                if ($isLiveAttempt) {
                    $windowLiveExamSec += $sec;
                } else {
                    $windowPracticeExamSec += $sec;
                }
            }

            $dayKey = $ts->format('Y-m-d');
            if (isset($dailyBuckets[$dayKey])) {
                if ($isLiveAttempt) {
                    $dailyBuckets[$dayKey]['live_exam_seconds'] += $sec;
                } else {
                    $dailyBuckets[$dayKey]['practice_exam_seconds'] += $sec;
                }
            }
        }

        $dailyLearningTime = collect($dailyBuckets)->values()->map(function ($b) {
            $liveMin = round($b['live_class_seconds'] / 60, 1);
            $vidMin = round($b['video_seconds'] / 60, 1);
            $liveExMin = round($b['live_exam_seconds'] / 60, 1);
            $pracExMin = round($b['practice_exam_seconds'] / 60, 1);

            return [
                'date' => $b['date'],
                'day_label' => $b['day_label'],
                'live_class_minutes' => $liveMin,
                'video_minutes' => $vidMin,
                'live_exam_minutes' => $liveExMin,
                'practice_exam_minutes' => $pracExMin,
                'total_minutes' => round($liveMin + $vidMin + $liveExMin + $pracExMin, 1),
            ];
        })->all();

        $windowTotalSeconds = $windowLiveClassSec + $windowVideoSec + $windowLiveExamSec + $windowPracticeExamSec;
        $daysCount = max(1, count($dailyLearningTime));
        $avgDailyMinutes = round(($windowTotalSeconds / 60) / $daysCount, 1);

        // 7. Build Performance Curve (chronological exam scores & accuracy, filtered by curve_days)
        $curveSubmissions = $completedSubmissions;
        if ($curveStart !== null) {
            $curveEnd = $now->copy()->endOfDay();
            $curveSubmissions = $completedSubmissions->filter(function (ExamSubmission $sub) use ($curveStart, $curveEnd) {
                $ts = $sub->submitted_at ?? $sub->updated_at;
                return $ts && $ts->gte($curveStart) && $ts->lte($curveEnd);
            })->values();
        }

        $performanceCurve = $curveSubmissions->map(function (ExamSubmission $sub) use ($examsById) {
            $exam = $examsById->get($sub->exam_id);
            $totalMarks = (float) ($sub->total_marks ?: ($exam?->total_marks ?? 0));
            $obtained = (float) $sub->obtained_marks;
            $percentage = $totalMarks > 0 ? max(0, min(100, round(($obtained / $totalMarks) * 100, 1))) : 0;
            $answered = (int) $sub->total_answered;
            $accuracy = $answered > 0 ? round(((int) $sub->total_correct / $answered) * 100, 1) : 0;

            $courseTitle = $exam?->course?->title ?? $exam?->courses?->first()?->title ?? 'কোর্স';

            return [
                'submission_id' => $sub->id,
                'exam_id' => $sub->exam_id,
                'exam_title' => $exam?->title ?? 'পরীক্ষা',
                'short_label' => mb_strimwidth($exam?->title ?? 'পরীক্ষা', 0, 18, '…'),
                'exam_type' => $exam?->exam_type ?? Exam::TYPE_PRACTICE,
                'attempt_type' => $sub->attempt_type ?? ExamSubmission::ATTEMPT_PRACTICE,
                'course_title' => $courseTitle,
                'date_label' => $sub->submitted_at ? $sub->submitted_at->format('d M') : '',
                'submitted_at' => $sub->submitted_at ? $sub->submitted_at->toISOString() : null,
                'obtained_marks' => $obtained,
                'total_marks' => $totalMarks,
                'percentage' => $percentage,
                'accuracy' => $accuracy,
                'total_correct' => (int) $sub->total_correct,
                'total_wrong' => (int) $sub->total_wrong,
                'completion_minutes' => round(max(0, (int) ($sub->completion_time_seconds ?? 0)) / 60, 1),
            ];
        })->values();

        $percentages = $performanceCurve->pluck('percentage');
        $highestPoint = $performanceCurve->sortByDesc('percentage')->first();
        $lowestPoint = $performanceCurve->sortBy('percentage')->first();
        $highestPct = $highestPoint ? round((float) $highestPoint['percentage'], 1) : 0;
        $lowestPct = $lowestPoint ? round((float) $lowestPoint['percentage'], 1) : 0;
        $averagePct = $percentages->isNotEmpty() ? round((float) $percentages->avg(), 1) : 0;
        $latestPct = $percentages->isNotEmpty() ? round((float) $percentages->last(), 1) : 0;

        // Overall highest/lowest/average across all completed submissions (independent of curve_days filter)
        $allScoreEntries = $completedSubmissions->map(function (ExamSubmission $sub) use ($examsById) {
            $exam = $examsById->get($sub->exam_id);
            $tMarks = (float) ($sub->total_marks ?: ($exam?->total_marks ?? 0));
            $obt = (float) $sub->obtained_marks;
            $pct = $tMarks > 0 ? max(0, min(100, round(($obt / $tMarks) * 100, 1))) : 0;
            return [
                'percentage' => $pct,
                'obtained_marks' => $obt,
                'total_marks' => $tMarks,
            ];
        });
        $overallHighest = $allScoreEntries->sortByDesc('percentage')->first();
        $overallLowest = $allScoreEntries->sortBy('percentage')->first();
        $overallAveragePct = $allScoreEntries->isNotEmpty()
            ? round((float) $allScoreEntries->pluck('percentage')->avg(), 1)
            : 0;

        $trend = 'stable';
        if ($performanceCurve->count() >= 2) {
            $prevPct = (float) $performanceCurve->get($performanceCurve->count() - 2)['percentage'];
            if ($latestPct > $prevPct + 2) {
                $trend = 'up';
            } elseif ($latestPct < $prevPct - 2) {
                $trend = 'down';
            }
        }

        // 8. Build Course-by-Course Breakdown
        $courseBreakdown = $enrolledCoursesCollection
            ->filter(fn (Course $c) => $selectedCourseId === 'all' || (int) $c->id === $selectedCourseId)
            ->map(function (Course $course) use (
                $lessons,
                $progressByLessonId,
                $heldLiveClasses,
                $attendanceByLiveClassId,
                $availableExams,
                $submissionsByExamId
            ) {
                $cLessons = $lessons->where('course_id', $course->id)->values();
                $cCompletedLessons = 0;
                $cWatchSeconds = 0;
                $missedClasses = [];

                foreach ($cLessons as $l) {
                    $prog = $progressByLessonId->get($l->id);
                    $done = $prog && $prog->is_completed;
                    if ($done) {
                        $cCompletedLessons++;
                    } else {
                        $missedClasses[] = [
                            'id' => $l->id,
                            'type' => 'recorded',
                            'title' => $l->title,
                            'duration_minutes' => (int) ($l->duration_minutes ?? 0),
                            'url' => "/learning/{$course->id}/lessons/{$l->id}",
                        ];
                    }

                    if ($prog) {
                        $sec = (int) ($prog->watch_seconds ?? 0);
                        if ($sec <= 0 && $done && $l->duration_minutes > 0) {
                            $sec = (int) $l->duration_minutes * 60;
                        }
                        $cWatchSeconds += $sec;
                    }
                }

                $cLiveClasses = $heldLiveClasses->where('course_id', $course->id)->values();
                $cLiveAttended = 0;
                foreach ($cLiveClasses as $lc) {
                    $att = $attendanceByLiveClassId->get($lc->id);
                    if ($att) {
                        $cLiveAttended++;
                        $sec = (int) ($att->watch_seconds ?? 0);
                        $cWatchSeconds += $sec > 0 ? $sec : 1800;
                    } else {
                        $missedClasses[] = [
                            'id' => $lc->id,
                            'type' => 'live',
                            'title' => $lc->title,
                            'duration_minutes' => 0,
                            'url' => "/student/live-classes/{$lc->id}",
                        ];
                    }
                }

                $cExams = $availableExams->filter(function (Exam $e) use ($course) {
                    if ((int) $e->course_id === (int) $course->id) {
                        return true;
                    }
                    return $e->courses->contains('id', $course->id);
                })->values();

                $cExamsTaken = 0;
                $cExamsMissed = 0;
                $cScorePcts = [];
                $cScoreRecords = [];
                $cAnswered = 0;
                $cCorrect = 0;
                $examItems = [];

                foreach ($cExams as $e) {
                    $subs = $submissionsByExamId->get($e->id, collect());
                    $latestSub = $subs->last();

                    if ($e->isLiveExam()) {
                        $liveSub = $subs->first(fn ($s) => ($s->attempt_type ?? '') === ExamSubmission::ATTEMPT_LIVE);
                        if ($liveSub) {
                            $cExamsTaken++;
                            $statusLabel = 'taken';
                            $refSub = $liveSub;
                        } elseif ($e->isLiveExpired()) {
                            $cExamsMissed++;
                            $statusLabel = 'missed';
                            $refSub = $latestSub;
                        } else {
                            $cExamsMissed++;
                            $statusLabel = 'pending';
                            $refSub = null;
                        }
                    } else {
                        if ($latestSub) {
                            $cExamsTaken++;
                            $statusLabel = 'taken';
                            $refSub = $latestSub;
                        } else {
                            $cExamsMissed++;
                            $statusLabel = 'pending';
                            $refSub = null;
                        }
                    }

                    $pct = null;
                    if ($refSub) {
                        $tMarks = (float) ($refSub->total_marks ?: $e->total_marks);
                        $pct = $tMarks > 0 ? max(0, min(100, round(((float) $refSub->obtained_marks / $tMarks) * 100, 1))) : 0;
                        $cScorePcts[] = $pct;
                        $cScoreRecords[] = [
                            'percentage' => $pct,
                            'obtained_marks' => (float) $refSub->obtained_marks,
                            'total_marks' => $tMarks,
                        ];
                        $cAnswered += (int) $refSub->total_answered;
                        $cCorrect += (int) $refSub->total_correct;
                    }

                    $examItems[] = [
                        'id' => $e->id,
                        'title' => $e->title,
                        'exam_type' => $e->exam_type ?? Exam::TYPE_PRACTICE,
                        'status_label' => $statusLabel,
                        'obtained_marks' => $refSub ? (float) $refSub->obtained_marks : null,
                        'total_marks' => (float) $e->total_marks,
                        'percentage' => $pct,
                        'submission_id' => $refSub?->id,
                    ];
                }

                $cHighestRec = collect($cScoreRecords)->sortByDesc('percentage')->first();
                $cLowestRec = collect($cScoreRecords)->sortBy('percentage')->first();

                $cTotalClasses = $cLessons->count() + $cLiveClasses->count();
                $cDoneClasses = $cCompletedLessons + $cLiveAttended;
                $cMissedClasses = max(0, $cTotalClasses - $cDoneClasses);

                return [
                    'course_id' => $course->id,
                    'title' => $course->title,
                    'slug' => $course->slug,
                    'thumbnail' => $course->thumbnail,
                    'total_classes' => $cTotalClasses,
                    'completed_classes' => $cDoneClasses,
                    'missed_classes' => $cMissedClasses,
                    'recorded_total' => $cLessons->count(),
                    'recorded_completed' => $cCompletedLessons,
                    'recorded_missed' => max(0, $cLessons->count() - $cCompletedLessons),
                    'live_total' => $cLiveClasses->count(),
                    'live_attended' => $cLiveAttended,
                    'live_missed' => max(0, $cLiveClasses->count() - $cLiveAttended),
                    'watch_minutes' => round($cWatchSeconds / 60, 1),
                    'completion_percentage' => $cTotalClasses > 0 ? (int) round(($cDoneClasses / $cTotalClasses) * 100) : 0,
                    'total_exams' => $cExams->count(),
                    'exams_taken' => $cExamsTaken,
                    'exams_missed' => $cExamsMissed,
                    'average_score_percentage' => ! empty($cScorePcts) ? round(array_sum($cScorePcts) / count($cScorePcts), 1) : 0,
                    'highest_score_percentage' => $cHighestRec ? $cHighestRec['percentage'] : null,
                    'highest_marks' => $cHighestRec ? $cHighestRec['obtained_marks'] : null,
                    'highest_total_marks' => $cHighestRec ? $cHighestRec['total_marks'] : null,
                    'lowest_score_percentage' => $cLowestRec ? $cLowestRec['percentage'] : null,
                    'lowest_marks' => $cLowestRec ? $cLowestRec['obtained_marks'] : null,
                    'lowest_total_marks' => $cLowestRec ? $cLowestRec['total_marks'] : null,
                    'accuracy_rate' => $cAnswered > 0 ? round(($cCorrect / $cAnswered) * 100, 1) : 0,
                    'missed_class_items' => array_slice($missedClasses, 0, 8),
                    'exam_items' => $examItems,
                ];
            })
            ->values();

        $enrolledCoursesList = $enrolledCoursesCollection->map(fn (Course $c) => [
            'id' => $c->id,
            'title' => $c->title,
            'slug' => $c->slug,
            'thumbnail' => $c->thumbnail,
        ])->values();

        return response()->json([
            'enrolled_courses' => $enrolledCoursesList,
            'selected_course_id' => $selectedCourseId,
            'period' => $period,
            'offset' => $offset,
            'date_range' => [
                'start' => $rangeStart->format('Y-m-d'),
                'end' => $rangeEnd->format('Y-m-d'),
                'label' => $dateRangeLabel,
            ],
            'curve_range' => [
                'days' => $curveDays,
                'label' => $curveRangeLabel,
            ],
            'summary' => [
                'has_recent_activity' => $windowTotalSeconds > 0,
                'total_classes_count' => $totalClassesCount,
                'completed_classes_count' => $completedClassesCount,
                'missed_classes_count' => $missedClassesCount,
                'class_completion_rate' => $classCompletionRate,
                'recorded_classes_total' => $recordedTotal,
                'recorded_classes_completed' => $recordedCompleted,
                'recorded_classes_missed' => $recordedMissed,
                'live_classes_total' => $liveTotal,
                'live_classes_attended' => $liveAttended,
                'live_classes_missed' => $liveMissed,
                'live_class_attendance_rate' => $liveAttendanceRate,
                'total_class_minutes' => round(($recordedWatchSeconds + $liveWatchSeconds) / 60, 1),
                'recorded_watch_minutes' => round($recordedWatchSeconds / 60, 1),
                'live_watch_minutes' => round($liveWatchSeconds / 60, 1),
                'live_exam_minutes' => round($liveExamSeconds / 60, 1),
                'practice_exam_minutes' => round($practiceExamSeconds / 60, 1),
                'total_learning_minutes' => round(($recordedWatchSeconds + $liveWatchSeconds + $liveExamSeconds + $practiceExamSeconds) / 60, 1),
                'window_learning_minutes' => round($windowTotalSeconds / 60, 1),
                'avg_daily_minutes' => $avgDailyMinutes,
                'exams_total' => $examsTotal,
                'exams_taken' => $examsTaken,
                'exams_missed' => $examsMissed,
                'live_exams_total' => $liveExamsTotal,
                'live_exams_taken' => $liveExamsTaken,
                'live_exams_missed' => $liveExamsMissed,
                'practice_exams_taken' => $practiceExamsTaken,
                'exam_accuracy_rate' => $examAccuracyRate,
                'average_exam_percentage' => $overallAveragePct,
                'highest_exam_percentage' => $overallHighest ? $overallHighest['percentage'] : null,
                'highest_exam_marks' => $overallHighest ? $overallHighest['obtained_marks'] : null,
                'highest_exam_total_marks' => $overallHighest ? $overallHighest['total_marks'] : null,
                'lowest_exam_percentage' => $overallLowest ? $overallLowest['percentage'] : null,
                'lowest_exam_marks' => $overallLowest ? $overallLowest['obtained_marks'] : null,
                'lowest_exam_total_marks' => $overallLowest ? $overallLowest['total_marks'] : null,
            ],
            'category_totals' => [
                'live_class_minutes' => round($windowLiveClassSec / 60, 1),
                'video_minutes' => round($windowVideoSec / 60, 1),
                'live_exam_minutes' => round($windowLiveExamSec / 60, 1),
                'practice_exam_minutes' => round($windowPracticeExamSec / 60, 1),
            ],
            'daily_learning_time' => $dailyLearningTime,
            'performance_curve' => $performanceCurve,
            'performance_summary' => [
                'highest_percentage' => $highestPct,
                'highest_marks' => $highestPoint ? $highestPoint['obtained_marks'] : null,
                'highest_total_marks' => $highestPoint ? $highestPoint['total_marks'] : null,
                'highest_exam_title' => $highestPoint ? $highestPoint['exam_title'] : null,
                'lowest_percentage' => $lowestPct,
                'lowest_marks' => $lowestPoint ? $lowestPoint['obtained_marks'] : null,
                'lowest_total_marks' => $lowestPoint ? $lowestPoint['total_marks'] : null,
                'lowest_exam_title' => $lowestPoint ? $lowestPoint['exam_title'] : null,
                'average_percentage' => $averagePct,
                'latest_percentage' => $latestPct,
                'trend' => $trend,
                'total_attempts' => $performanceCurve->count(),
            ],
            'course_breakdown' => $courseBreakdown,
        ]);
    }
}
