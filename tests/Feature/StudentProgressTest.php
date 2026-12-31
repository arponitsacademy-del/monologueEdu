<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\CourseSection;
use App\Models\Enrollment;
use App\Models\Exam;
use App\Models\ExamQuestion;
use App\Models\ExamSubmission;
use App\Models\Lesson;
use App\Models\LessonProgress;
use App\Models\LiveClass;
use App\Models\LiveClassAttendance;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentProgressTest extends TestCase
{
    use RefreshDatabase;

    protected function createCourse(User $instructor, string $title, string $slug): Course
    {
        return Course::create([
            'instructor_id' => $instructor->id,
            'title' => $title,
            'slug' => $slug,
            'price' => 1500,
            'status' => Course::STATUS_PUBLISHED,
        ]);
    }

    protected function createLesson(Course $course, CourseSection $section, string $title, int $durationMinutes = 30): Lesson
    {
        return Lesson::create([
            'course_id' => $course->id,
            'section_id' => $section->id,
            'title' => $title,
            'duration_minutes' => $durationMinutes,
            'status' => 'published',
            'sort_order' => 1,
        ]);
    }

    protected function createExam(User $admin, Course $course, array $attributes = []): Exam
    {
        $exam = Exam::create(array_merge([
            'created_by' => $admin->id,
            'course_id' => $course->id,
            'title' => 'Course Exam',
            'slug' => 'course-exam-' . rand(10000, 99999),
            'exam_type' => Exam::TYPE_PRACTICE,
            'duration_minutes' => 20,
            'status' => Exam::STATUS_PUBLISHED,
        ], $attributes));

        $exam->courses()->sync([$course->id]);

        ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_text' => 'Sample Question',
            'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
            'marks' => 10,
            'order' => 1,
            'options' => [
                ['id' => '1', 'text' => 'A'],
                ['id' => '2', 'text' => 'B'],
            ],
            'correct_answers' => ['1'],
        ]);

        $exam->recalculateTotalMarks();

        return $exam->fresh();
    }

    public function test_student_can_record_lesson_and_live_class_watch_time(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700001001']);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01711111001']);

        $course = $this->createCourse($admin, 'HSC Physics', 'hsc-physics');
        $section = CourseSection::create([
            'course_id' => $course->id,
            'title' => 'Chapter 1',
            'sort_order' => 1,
        ]);
        $lesson = $this->createLesson($course, $section, 'Vector Basics', 25);

        $liveClass = LiveClass::create([
            'course_id' => $course->id,
            'created_by' => $admin->id,
            'title' => 'Live Q&A Session',
            'live_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'start_time' => now()->subMinutes(15),
            'end_time' => now()->addMinutes(45),
            'status' => LiveClass::STATUS_LIVE,
        ]);

        Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        Sanctum::actingAs($student);

        // Record lesson watch time twice (30s + 60s = 90s)
        $this->postJson("/api/learning/lessons/{$lesson->id}/watch-time", ['seconds' => 30])
            ->assertOk()
            ->assertJsonPath('watch_seconds', 30);

        $this->postJson("/api/learning/lessons/{$lesson->id}/watch-time", ['seconds' => 60])
            ->assertOk()
            ->assertJsonPath('watch_seconds', 90);

        $this->assertDatabaseHas('lesson_progress', [
            'user_id' => $student->id,
            'lesson_id' => $lesson->id,
            'watch_seconds' => 90,
        ]);

        // Visiting live class records attendance automatically
        $this->getJson("/api/student/live-classes/{$liveClass->id}")->assertOk();

        $this->assertDatabaseHas('live_class_attendances', [
            'user_id' => $student->id,
            'live_class_id' => $liveClass->id,
        ]);

        // Recording live class watch time increments watch_seconds
        $this->postJson("/api/student/live-classes/{$liveClass->id}/watch-time", ['seconds' => 120])
            ->assertOk()
            ->assertJsonPath('watch_seconds', 120);

        $this->assertDatabaseHas('live_class_attendances', [
            'user_id' => $student->id,
            'live_class_id' => $liveClass->id,
            'watch_seconds' => 120,
        ]);
    }

    public function test_student_progress_endpoint_tracks_course_classes_watch_time_exams_and_performance_curve(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700002001']);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01711112001']);

        $enrolledCourse = $this->createCourse($admin, 'HSC Higher Math', 'hsc-higher-math');
        $otherCourse = $this->createCourse($admin, 'Unenrolled Biology', 'unenrolled-biology');

        Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $enrolledCourse->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        $sectionA = CourseSection::create(['course_id' => $enrolledCourse->id, 'title' => 'Algebra', 'sort_order' => 1]);
        $lessonCompleted = $this->createLesson($enrolledCourse, $sectionA, 'Matrices', 30);
        $lessonMissed = $this->createLesson($enrolledCourse, $sectionA, 'Determinants', 25);

        $sectionB = CourseSection::create(['course_id' => $otherCourse->id, 'title' => 'Cells', 'sort_order' => 1]);
        $this->createLesson($otherCourse, $sectionB, 'Cell Division', 20);

        // Complete 1 recorded lesson with 900 seconds (15 minutes) watched
        LessonProgress::create([
            'user_id' => $student->id,
            'course_id' => $enrolledCourse->id,
            'lesson_id' => $lessonCompleted->id,
            'is_completed' => true,
            'completed_at' => now()->subHours(3),
            'last_accessed_at' => now()->subHours(3),
            'watch_seconds' => 900,
        ]);

        // 2 held live classes in enrolled course: 1 attended (600s = 10 min), 1 missed
        $liveAttended = LiveClass::create([
            'course_id' => $enrolledCourse->id,
            'created_by' => $admin->id,
            'title' => 'Live Calculus Part 1',
            'live_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'start_time' => now()->subDays(2),
            'end_time' => now()->subDays(2)->addHour(),
            'status' => LiveClass::STATUS_COMPLETED,
        ]);
        LiveClass::create([
            'course_id' => $enrolledCourse->id,
            'created_by' => $admin->id,
            'title' => 'Live Calculus Part 2',
            'live_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'start_time' => now()->subDay(),
            'end_time' => now()->subDay()->addHour(),
            'status' => LiveClass::STATUS_COMPLETED,
        ]);
        LiveClassAttendance::create([
            'user_id' => $student->id,
            'course_id' => $enrolledCourse->id,
            'live_class_id' => $liveAttended->id,
            'joined_at' => now()->subDays(2),
            'last_seen_at' => now()->subDays(2)->addMinutes(10),
            'watch_seconds' => 600,
        ]);

        // 3 exams in enrolled course: 2 taken (60% then 90% -> upward trend), 1 expired live exam missed
        $exam1 = $this->createExam($admin, $enrolledCourse, [
            'title' => 'Quiz 1',
            'exam_type' => Exam::TYPE_PRACTICE,
        ]);
        $exam2 = $this->createExam($admin, $enrolledCourse, [
            'title' => 'Live Test 1',
            'exam_type' => Exam::TYPE_LIVE,
            'start_time' => now()->subDays(2),
            'end_time' => now()->subDays(2)->addHour(),
        ]);
        $examMissed = $this->createExam($admin, $enrolledCourse, [
            'title' => 'Missed Live Test 2',
            'exam_type' => Exam::TYPE_LIVE,
            'start_time' => now()->subDay()->subHours(2),
            'end_time' => now()->subDay(),
        ]);

        // Unenrolled course exam should NEVER appear
        $this->createExam($admin, $otherCourse, ['title' => 'Secret Biology Exam']);

        ExamSubmission::create([
            'exam_id' => $exam1->id,
            'user_id' => $student->id,
            'attempt_type' => ExamSubmission::ATTEMPT_PRACTICE,
            'status' => ExamSubmission::STATUS_EVALUATED,
            'started_at' => now()->subDays(3),
            'submitted_at' => now()->subDays(3)->addMinutes(10),
            'completion_time_seconds' => 600,
            'total_marks' => 10,
            'obtained_marks' => 6,
            'total_answered' => 10,
            'total_correct' => 6,
            'total_wrong' => 4,
        ]);

        ExamSubmission::create([
            'exam_id' => $exam2->id,
            'user_id' => $student->id,
            'attempt_type' => ExamSubmission::ATTEMPT_LIVE,
            'status' => ExamSubmission::STATUS_EVALUATED,
            'started_at' => now()->subDays(1),
            'submitted_at' => now()->subDays(1)->addMinutes(8),
            'completion_time_seconds' => 480,
            'total_marks' => 10,
            'obtained_marks' => 9,
            'total_answered' => 10,
            'total_correct' => 9,
            'total_wrong' => 1,
        ]);

        Sanctum::actingAs($student);

        $res = $this->getJson('/api/student/progress?period=7d')->assertOk();

        // Only enrolled course listed
        $this->assertCount(1, $res->json('enrolled_courses'));
        $this->assertSame($enrolledCourse->id, $res->json('enrolled_courses.0.id'));

        // Class counts & watch minutes (15m recorded + 10m live = 25m)
        $res->assertJsonPath('summary.total_classes_count', 4);
        $res->assertJsonPath('summary.completed_classes_count', 2);
        $res->assertJsonPath('summary.missed_classes_count', 2);
        $res->assertJsonPath('summary.recorded_classes_completed', 1);
        $res->assertJsonPath('summary.recorded_classes_missed', 1);
        $res->assertJsonPath('summary.live_classes_attended', 1);
        $res->assertJsonPath('summary.live_classes_missed', 1);
        $res->assertJsonPath('summary.total_class_minutes', 25);

        // Exam counts & accuracy: 15 correct / 20 answered = 75%
        $res->assertJsonPath('summary.exams_total', 3);
        $res->assertJsonPath('summary.exams_taken', 2);
        $res->assertJsonPath('summary.exams_missed', 1);
        $res->assertJsonPath('summary.live_exams_missed', 1);
        $res->assertJsonPath('summary.exam_accuracy_rate', 75);

        // Performance curve: 2 points (60% -> 90%, upward trend) with highest & lowest details
        $this->assertCount(2, $res->json('performance_curve'));
        $res->assertJsonPath('performance_curve.0.percentage', 60);
        $res->assertJsonPath('performance_curve.1.percentage', 90);
        $res->assertJsonPath('performance_summary.highest_percentage', 90);
        $res->assertJsonPath('performance_summary.highest_marks', 9);
        $res->assertJsonPath('performance_summary.highest_total_marks', 10);
        $res->assertJsonPath('performance_summary.highest_exam_title', 'Live Test 1');
        $res->assertJsonPath('performance_summary.lowest_percentage', 60);
        $res->assertJsonPath('performance_summary.lowest_marks', 6);
        $res->assertJsonPath('performance_summary.lowest_total_marks', 10);
        $res->assertJsonPath('performance_summary.lowest_exam_title', 'Quiz 1');
        $res->assertJsonPath('performance_summary.average_percentage', 75);
        $res->assertJsonPath('performance_summary.latest_percentage', 90);
        $res->assertJsonPath('performance_summary.trend', 'up');

        // Course breakdown has 1 course with highest/lowest, 2 missed classes and 3 exam items
        $this->assertCount(1, $res->json('course_breakdown'));
        $res->assertJsonPath('course_breakdown.0.highest_score_percentage', 90);
        $res->assertJsonPath('course_breakdown.0.lowest_score_percentage', 60);
        $this->assertCount(2, $res->json('course_breakdown.0.missed_class_items'));
        $this->assertCount(3, $res->json('course_breakdown.0.exam_items'));

        $missedExamItem = collect($res->json('course_breakdown.0.exam_items'))
            ->firstWhere('id', $examMissed->id);
        $this->assertSame('missed', $missedExamItem['status_label']);

        // Add an older exam submission 12 days ago and test flexible curve_days (7, 10, 15, custom) and 10d period
        $olderExam = $this->createExam($admin, $enrolledCourse, [
            'title' => 'Older Diagnostic Quiz',
            'exam_type' => Exam::TYPE_PRACTICE,
        ]);
        ExamSubmission::create([
            'exam_id' => $olderExam->id,
            'user_id' => $student->id,
            'attempt_type' => ExamSubmission::ATTEMPT_PRACTICE,
            'status' => ExamSubmission::STATUS_EVALUATED,
            'started_at' => now()->subDays(12),
            'submitted_at' => now()->subDays(12)->addMinutes(5),
            'completion_time_seconds' => 300,
            'total_marks' => 10,
            'obtained_marks' => 4,
            'total_answered' => 10,
            'total_correct' => 4,
            'total_wrong' => 6,
        ]);

        // curve_days=7 and curve_days=10 should exclude the 12-day-old exam (lowest stays 60%)
        $curve7 = $this->getJson('/api/student/progress?period=10d&curve_days=7')->assertOk();
        $this->assertCount(10, $curve7->json('daily_learning_time'));
        $this->assertCount(2, $curve7->json('performance_curve'));
        $curve7->assertJsonPath('curve_range.days', 7);
        $curve7->assertJsonPath('performance_summary.lowest_percentage', 60);

        $curve10 = $this->getJson('/api/student/progress?curve_days=10')->assertOk();
        $this->assertCount(2, $curve10->json('performance_curve'));
        $curve10->assertJsonPath('curve_range.days', 10);

        // Custom curve_days=14 should include the 12-day-old exam (lowest becomes 40%, highest stays 90%)
        $curve14 = $this->getJson('/api/student/progress?curve_days=14')->assertOk();
        $this->assertCount(3, $curve14->json('performance_curve'));
        $curve14->assertJsonPath('curve_range.days', 14);
        $curve14->assertJsonPath('performance_summary.highest_percentage', 90);
        $curve14->assertJsonPath('performance_summary.lowest_percentage', 40);
        $curve14->assertJsonPath('performance_summary.lowest_marks', 4);
        $curve14->assertJsonPath('performance_summary.lowest_exam_title', 'Older Diagnostic Quiz');

        // Filtering by an unenrolled course returns empty counts
        $isolated = $this->getJson("/api/student/progress?course_id={$otherCourse->id}")->assertOk();
        $isolated->assertJsonPath('summary.total_classes_count', 0);
        $isolated->assertJsonPath('summary.exams_total', 0);
    }
}
