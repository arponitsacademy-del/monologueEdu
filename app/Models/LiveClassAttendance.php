<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class LiveClassAttendance extends Model
{
    protected static bool $tableChecked = false;

    protected $fillable = [
        'user_id',
        'course_id',
        'live_class_id',
        'watch_seconds',
        'joined_at',
        'last_seen_at',
    ];

    protected $casts = [
        'watch_seconds' => 'integer',
        'joined_at' => 'datetime',
        'last_seen_at' => 'datetime',
    ];

    public static function ensureTableExists(): void
    {
        if (static::$tableChecked) {
            return;
        }

        try {
            if (! Schema::hasTable('live_class_attendances')) {
                Schema::create('live_class_attendances', function (Blueprint $table) {
                    $table->id();
                    $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                    $table->foreignId('course_id')->constrained('courses')->cascadeOnDelete();
                    $table->foreignId('live_class_id')->constrained('live_classes')->cascadeOnDelete();
                    $table->unsignedInteger('watch_seconds')->default(0);
                    $table->timestamp('joined_at')->nullable();
                    $table->timestamp('last_seen_at')->nullable();
                    $table->timestamps();

                    $table->unique(['user_id', 'live_class_id']);
                    $table->index(['user_id', 'course_id']);
                });
            }
            static::$tableChecked = true;
        } catch (\Throwable $e) {
            // Ignore in read-only or early bootstrap contexts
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

    public function liveClass(): BelongsTo
    {
        return $this->belongsTo(LiveClass::class);
    }
}
