<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class ExamSubmission extends Model
{
    public const STATUS_IN_PROGRESS = 'in_progress';
    public const STATUS_SUBMITTED = 'submitted';
    public const STATUS_EVALUATED = 'evaluated';

    protected $fillable = [
        'exam_id',
        'user_id',
        'started_at',
        'submitted_at',
        'completion_time_seconds',
        'total_marks',
        'obtained_marks',
        'total_questions',
        'total_answered',
        'total_skipped',
        'total_correct',
        'advanced_correct_count',
        'total_wrong',
        'negative_marks_deducted',
        'status',
        'evaluated_by',
        'evaluation_notes',
        'evaluated_at',
    ];

    protected $casts = [
        'started_at' => 'datetime',
        'submitted_at' => 'datetime',
        'evaluated_at' => 'datetime',
        'completion_time_seconds' => 'integer',
        'total_marks' => 'float',
        'obtained_marks' => 'float',
        'total_questions' => 'integer',
        'total_answered' => 'integer',
        'total_skipped' => 'integer',
        'total_correct' => 'integer',
        'advanced_correct_count' => 'integer',
        'total_wrong' => 'integer',
        'negative_marks_deducted' => 'float',
    ];

    public function exam(): BelongsTo
    {
        return $this->belongsTo(Exam::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function evaluator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'evaluated_by');
    }

    public function answers(): HasMany
    {
        return $this->hasMany(ExamSubmissionAnswer::class, 'submission_id');
    }

    /**
     * Scope applying the 4-step Merit Ranking Policy:
     * 01. Highest Net Score (obtained_marks DESC, after negative marking)
     * 02. Highest Number of Correct Answers (total_correct DESC)
     * 03. Highest Number of Correct Answers in Advanced Questions (advanced_correct_count DESC)
     * 04. Shortest Exam Completion Time (completion_time_seconds ASC)
     * Final deterministic tie-breaker: submitted_at ASC, id ASC
     */
    public function scopeOrderByMerit(Builder $query): Builder
    {
        ExamQuestion::ensureMeritSchema();

        return $query
            ->orderByDesc('obtained_marks')
            ->orderByDesc('total_correct')
            ->orderByDesc('advanced_correct_count')
            ->orderByRaw('COALESCE(completion_time_seconds, 2147483647) ASC')
            ->orderBy('submitted_at', 'asc')
            ->orderBy('id', 'asc');
    }

    /**
     * Effective completion time in seconds (falls back to started_at -> submitted_at difference).
     */
    public function getEffectiveCompletionTimeSeconds(): ?int
    {
        if ($this->completion_time_seconds !== null) {
            return max(0, (int) $this->completion_time_seconds);
        }

        if ($this->started_at && $this->submitted_at) {
            return max(0, (int) $this->started_at->diffInSeconds($this->submitted_at, false));
        }

        return null;
    }

    /**
     * Build a complete [submission_id => rank] map for an exam following the 4-step Merit Ranking Policy.
     * Ensures accurate global merit positions even when search/status filters are applied in admin view.
     */
    public static function getMeritRankMap(int $examId): array
    {
        ExamQuestion::ensureMeritSchema();

        $orderedIds = static::where('exam_id', $examId)
            ->whereIn('status', [self::STATUS_SUBMITTED, self::STATUS_EVALUATED])
            ->orderByMerit()
            ->pluck('id');

        $rankMap = [];
        foreach ($orderedIds as $index => $submissionId) {
            $rankMap[(int) $submissionId] = $index + 1;
        }

        return $rankMap;
    }

    /**
     * Calculate student's merit position among all submitted/evaluated submissions for this exam
     * strictly using the 4-step Merit Ranking Policy.
     */
    public function getMeritPosition(): int
    {
        ExamQuestion::ensureMeritSchema();

        $rankMap = static::getMeritRankMap((int) $this->exam_id);
        if (isset($rankMap[(int) $this->id])) {
            return $rankMap[(int) $this->id];
        }

        return count($rankMap) + 1;
    }

    /**
     * Recalculate advanced_correct_count for all submissions of an exam
     * (used whenever advanced question flags are updated in Exam Builder).
     */
    public static function recalculateAdvancedCountsForExam(int $examId): void
    {
        ExamQuestion::ensureMeritSchema();

        $advancedQuestionIds = ExamQuestion::where('exam_id', $examId)
            ->where('is_advanced', true)
            ->pluck('id')
            ->toArray();

        if (empty($advancedQuestionIds)) {
            static::where('exam_id', $examId)->update(['advanced_correct_count' => 0]);
            return;
        }

        $countsBySubmission = ExamSubmissionAnswer::query()
            ->join('exam_submissions', 'exam_submissions.id', '=', 'exam_submission_answers.submission_id')
            ->where('exam_submissions.exam_id', $examId)
            ->whereIn('exam_submission_answers.question_id', $advancedQuestionIds)
            ->where('exam_submission_answers.is_correct', true)
            ->groupBy('exam_submission_answers.submission_id')
            ->select('exam_submission_answers.submission_id', DB::raw('COUNT(*) as adv_count'))
            ->pluck('adv_count', 'submission_id');

        $submissionIds = static::where('exam_id', $examId)->pluck('id');
        foreach ($submissionIds as $subId) {
            $advCount = (int) ($countsBySubmission[$subId] ?? 0);
            static::where('id', $subId)->update(['advanced_correct_count' => $advCount]);
        }
    }
}
