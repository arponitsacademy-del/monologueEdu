<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Exam;
use App\Models\ExamQuestion;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseExamAccessRestrictionTest extends TestCase
{
    use RefreshDatabase;

    protected function createCourse(User $instructor, string $title, string $slug): Course
    {
        return Course::create([
            'instructor_id' => $instructor->id,
            'title' => $title,
            'slug' => $slug,
            'price' => 1000,
            'status' => Course::STATUS_PUBLISHED,
        ]);
    }

    protected function createExamWithQuestion(User $admin, array $attributes = [], array $attachCourseIds = []): array
    {
        $exam = Exam::create(array_merge([
            'created_by' => $admin->id,
            'title' => 'Sample Exam',
            'slug' => 'sample-exam-' . rand(10000, 99999),
            'exam_type' => Exam::TYPE_PRACTICE,
            'duration_minutes' => 20,
            'status' => Exam::STATUS_PUBLISHED,
        ], $attributes));

        if (! empty($attachCourseIds)) {
            $exam->courses()->sync($attachCourseIds);
        }

        $question = ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_text' => 'What is 2 + 2?',
            'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
            'marks' => 2,
            'order' => 1,
            'options' => [
                ['id' => '1', 'text' => '4'],
                ['id' => '2', 'text' => '5'],
            ],
            'correct_answers' => ['1'],
        ]);

        $exam->recalculateTotalMarks();

        return [$exam->fresh(), $question];
    }

    public function test_student_only_sees_and_can_take_exams_of_actively_enrolled_courses(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700000001']);
        $studentA = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01711111111']);
        $studentUnenrolled = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01722222222']);
        $studentSuspended = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01733333333']);
        $studentExpired = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01744444444']);

        $courseA = $this->createCourse($admin, 'Physics Course A', 'physics-course-a');
        $courseB = $this->createCourse($admin, 'Chemistry Course B', 'chemistry-course-b');

        // Active enrollment in Course A only
        Enrollment::create([
            'user_id' => $studentA->id,
            'course_id' => $courseA->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        // Suspended enrollment in Course A
        Enrollment::create([
            'user_id' => $studentSuspended->id,
            'course_id' => $courseA->id,
            'status' => Enrollment::STATUS_SUSPENDED,
        ]);

        // Expired enrollment in Course A
        Enrollment::create([
            'user_id' => $studentExpired->id,
            'course_id' => $courseA->id,
            'status' => Enrollment::STATUS_ACTIVE,
            'expires_at' => now()->subDay(),
        ]);

        [$examA, $qA] = $this->createExamWithQuestion($admin, [
            'title' => 'Course A Live Exam',
            'course_id' => $courseA->id,
            'exam_type' => Exam::TYPE_LIVE,
            'start_time' => now()->subMinutes(5),
            'end_time' => now()->addHour(),
        ], [$courseA->id]);

        [$examB, $qB] = $this->createExamWithQuestion($admin, [
            'title' => 'Course B Live Exam',
            'course_id' => $courseB->id,
            'exam_type' => Exam::TYPE_LIVE,
            'start_time' => now()->subMinutes(5),
            'end_time' => now()->addHour(),
        ], [$courseB->id]);

        [$examShared] = $this->createExamWithQuestion($admin, [
            'title' => 'Shared Course A & B Exam',
            'course_id' => $courseB->id,
        ], [$courseA->id, $courseB->id]);

        [$examOpen, $qOpen] = $this->createExamWithQuestion($admin, [
            'title' => 'Unassigned Exam',
            'course_id' => null,
            'exam_type' => Exam::TYPE_LIVE,
            'start_time' => now()->subMinutes(5),
            'end_time' => now()->addHour(),
        ]);

        // 1) Student enrolled in Course A sees ONLY Course A exam & shared exam (scoped to Course A) — NEVER Course B or unassigned exam
        Sanctum::actingAs($studentA);
        $availA = $this->getJson('/api/student/exams/available')->assertOk();
        $examIdsA = collect($availA->json('exams'))->pluck('id')->all();

        $this->assertContains($examA->id, $examIdsA);
        $this->assertContains($examShared->id, $examIdsA);
        $this->assertNotContains($examOpen->id, $examIdsA);
        $this->assertNotContains($examB->id, $examIdsA);

        // Student A is also BLOCKED (403) from starting, submitting, or viewing leaderboard of unassigned exam
        $this->getJson("/api/student/exams/{$examOpen->id}/start")->assertForbidden();
        $this->postJson("/api/student/exams/{$examOpen->id}/submit", [
            'answers' => [['question_id' => $qOpen->id, 'student_answer' => ['1']]],
        ])->assertForbidden();
        $lbA = $this->getJson('/api/student/leaderboard?course_id=all&period=all')->assertOk();
        $this->assertNotContains($examOpen->id, collect($lbA->json('live_exams'))->pluck('id')->all());

        // Shared exam should only expose the student's enrolled course (Course A), not Course B
        $sharedPayload = collect($availA->json('exams'))->firstWhere('id', $examShared->id);
        $this->assertSame([$courseA->id], collect($sharedPayload['courses'])->pluck('id')->all());
        $this->assertSame($courseA->id, $sharedPayload['course']['id']);

        // Student A CAN start and submit Course A exam
        $this->getJson("/api/student/exams/{$examA->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$examA->id}/submit", [
            'answers' => [['question_id' => $qA->id, 'student_answer' => ['1']]],
        ])->assertOk();

        // Student A is BLOCKED (403) from starting, submitting, heartbeating, or logging activity on Course B exam
        $this->getJson("/api/student/exams/{$examB->id}/start")->assertForbidden();
        $this->postJson("/api/student/exams/{$examB->id}/submit", [
            'answers' => [['question_id' => $qB->id, 'student_answer' => ['1']]],
        ])->assertForbidden();
        $this->postJson("/api/student/exams/{$examB->id}/heartbeat", [])->assertForbidden();
        $this->postJson("/api/student/exams/{$examB->id}/activity", ['event_type' => 'tab_switch'])->assertForbidden();

        // Student A routine ONLY includes Course A live exam, NEVER Course B live exam
        $routineA = $this->getJson('/api/student/routine')->assertOk();
        $routineExamIdsA = collect($routineA->json('events'))
            ->where('type', 'live_exam')
            ->pluck('id')
            ->all();
        $this->assertContains($examA->id, $routineExamIdsA);
        $this->assertNotContains($examB->id, $routineExamIdsA);

        // 2) Student with NO enrollments sees NO exams at all (neither course-linked nor unassigned)
        Sanctum::actingAs($studentUnenrolled);
        $availNone = $this->getJson('/api/student/exams/available')->assertOk();
        $examIdsNone = collect($availNone->json('exams'))->pluck('id')->all();

        $this->assertNotContains($examA->id, $examIdsNone);
        $this->assertNotContains($examB->id, $examIdsNone);
        $this->assertNotContains($examShared->id, $examIdsNone);
        $this->assertNotContains($examOpen->id, $examIdsNone);
        $this->assertEmpty($examIdsNone);

        $this->getJson("/api/student/exams/{$examOpen->id}/start")->assertForbidden();

        $this->getJson("/api/student/exams/{$examA->id}/start")->assertForbidden();
        $this->postJson("/api/student/exams/{$examA->id}/submit", [
            'answers' => [['question_id' => $qA->id, 'student_answer' => ['1']]],
        ])->assertForbidden();

        $routineNone = $this->getJson('/api/student/routine')->assertOk();
        $this->assertEmpty($routineNone->json('events'));
        $this->assertEmpty($routineNone->json('enrolled_courses'));

        $lbNone = $this->getJson("/api/student/leaderboard?course_id={$courseA->id}&period=all")->assertOk();
        $this->assertSame(0, (int) $lbNone->json('total_participants'));
        $this->assertEmpty($lbNone->json('enrolled_courses'));

        // 3) Suspended and expired enrollments CANNOT see or take Course A's exam
        foreach ([$studentSuspended, $studentExpired] as $inactiveStudent) {
            Sanctum::actingAs($inactiveStudent);
            $availInactive = $this->getJson('/api/student/exams/available')->assertOk();
            $this->assertNotContains($examA->id, collect($availInactive->json('exams'))->pluck('id')->all());
            $this->getJson("/api/student/exams/{$examA->id}/start")->assertForbidden();
            $this->postJson("/api/student/exams/{$examA->id}/submit", [
                'answers' => [['question_id' => $qA->id, 'student_answer' => ['1']]],
            ])->assertForbidden();
        }
    }

    public function test_detaching_exam_from_course_revokes_access_for_that_course_students(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700000009']);
        $studentA = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01799999991']);

        $courseA = $this->createCourse($admin, 'Course Alpha', 'course-alpha');
        $courseB = $this->createCourse($admin, 'Course Beta', 'course-beta');

        Enrollment::create([
            'user_id' => $studentA->id,
            'course_id' => $courseA->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        // Exam initially created inside Course A (course_id = courseA->id) and also attached to Course B
        [$exam] = $this->createExamWithQuestion($admin, [
            'title' => 'Moved Exam',
            'course_id' => $courseA->id,
        ], [$courseA->id, $courseB->id]);

        // Admin detaches exam from Course A (leaving it attached ONLY to Course B)
        Sanctum::actingAs($admin);
        $this->deleteJson("/api/builder/{$courseA->id}/exams/{$exam->id}")->assertOk();

        $exam->refresh();
        $this->assertSame($courseB->id, (int) $exam->course_id);

        // Student A can NO LONGER see or take the exam
        Sanctum::actingAs($studentA);
        $avail = $this->getJson('/api/student/exams/available')->assertOk();
        $this->assertNotContains($exam->id, collect($avail->json('exams'))->pluck('id')->all());
        $this->getJson("/api/student/exams/{$exam->id}/start")->assertForbidden();
    }

    public function test_my_courses_returns_most_recently_uploaded_published_lesson_for_enrolled_course(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700000010']);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01799999992']);

        $courseA = $this->createCourse($admin, 'Biology Batch', 'biology-batch');
        $courseB = $this->createCourse($admin, 'Other Course', 'other-course');

        Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $courseA->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        $sectionA = \App\Models\CourseSection::create([
            'course_id' => $courseA->id,
            'title' => 'Chapter 1',
            'sort_order' => 1,
        ]);

        // Older lesson
        $oldLesson = \App\Models\Lesson::create([
            'course_id' => $courseA->id,
            'section_id' => $sectionA->id,
            'title' => 'Lecture 01 - Old Class',
            'slug' => 'lecture-01-old',
            'status' => 'published',
            'sort_order' => 1,
        ]);
        $oldLesson->timestamps = false;
        $oldLesson->created_at = now()->subDays(3);
        $oldLesson->save();

        // Latest uploaded published lesson
        $latestLesson = \App\Models\Lesson::create([
            'course_id' => $courseA->id,
            'section_id' => $sectionA->id,
            'title' => 'Lecture 02 - Latest Uploaded Class',
            'slug' => 'lecture-02-latest',
            'status' => 'published',
            'sort_order' => 2,
        ]);
        $latestLesson->timestamps = false;
        $latestLesson->created_at = now()->subHour();
        $latestLesson->save();

        // Newer draft lesson (must be ignored)
        $draftLesson = \App\Models\Lesson::create([
            'course_id' => $courseA->id,
            'section_id' => $sectionA->id,
            'title' => 'Lecture 03 - Unpublished Draft',
            'slug' => 'lecture-03-draft',
            'status' => 'draft',
            'sort_order' => 3,
        ]);
        $draftLesson->timestamps = false;
        $draftLesson->created_at = now();
        $draftLesson->save();

        // Lesson in another course (student not enrolled)
        \App\Models\Lesson::create([
            'course_id' => $courseB->id,
            'title' => 'Other Course Class',
            'slug' => 'other-course-class',
            'status' => 'published',
            'sort_order' => 1,
        ]);

        Sanctum::actingAs($student);
        $res = $this->getJson('/api/student/my-courses')->assertOk();

        $this->assertCount(1, $res->json());
        $res->assertJsonPath('0.course.id', $courseA->id)
            ->assertJsonPath('0.latest_lesson_id', $latestLesson->id)
            ->assertJsonPath('0.latest_lesson.title', 'Lecture 02 - Latest Uploaded Class');
    }
}
