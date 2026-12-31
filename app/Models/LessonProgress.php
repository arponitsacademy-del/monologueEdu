<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class LessonProgress extends Model
{
    protected $table = 'lesson_progress';

    protected static bool $watchColumnChecked = false;

    protected $fillable = [
        'user_id',
        'course_id',
        'lesson_id',
        'is_completed',
        'watch_seconds',
        'completed_at',
        'last_accessed_at',
    ];

    protected $casts = [
        'is_completed' => 'boolean',
        'watch_seconds' => 'integer',
        'completed_at' => 'datetime',
        'last_accessed_at' => 'datetime',
    ];

    public static function ensureTrackingSchema(): void
    {
        if (static::$watchColumnChecked) {
            return;
        }

        try {
            if (Schema::hasTable('lesson_progress') && ! Schema::hasColumn('lesson_progress', 'watch_seconds')) {
                Schema::table('lesson_progress', function (Blueprint $table) {
                    $table->unsignedInteger('watch_seconds')->default(0)->after('is_completed');
                });
            }
            static::$watchColumnChecked = true;
        } catch (\Throwable $e) {
            // Ignore in read-only contexts
        }
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function course(): BelongsTo
    {
        return $this->belongsTo(Course::class);
    }

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(Lesson::class);
    }
}
