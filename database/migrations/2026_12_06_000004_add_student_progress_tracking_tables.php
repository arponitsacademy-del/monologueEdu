<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('lesson_progress') && ! Schema::hasColumn('lesson_progress', 'watch_seconds')) {
            Schema::table('lesson_progress', function (Blueprint $table) {
                $table->unsignedInteger('watch_seconds')->default(0)->after('is_completed');
            });
        }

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
    }

    public function down(): void
    {
        Schema::dropIfExists('live_class_attendances');

        if (Schema::hasTable('lesson_progress') && Schema::hasColumn('lesson_progress', 'watch_seconds')) {
            Schema::table('lesson_progress', function (Blueprint $table) {
                $table->dropColumn('watch_seconds');
            });
        }
    }
};
