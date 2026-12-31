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

class ExamReviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_submission_review_returns_correct_wrong_marked_mcq_answers_and_explanations(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700000001']);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01711111111']);

        $course = Course::create([
            'instructor_id' => $admin->id,
            'title' => 'HSC Physics',
            'slug' => 'hsc-physics',
            'price' => 0,
            'status' => Course::STATUS_PUBLISHED,
        ]);

        Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        $exam = Exam::create([
            'created_by' => $admin->id,
            'course_id' => $course->id,
            'title' => 'Physics Chapter 1 MCQ',
            'slug' => 'physics-ch1-mcq',
            'exam_type' => Exam::TYPE_PRACTICE,
            'duration_minutes' => 15,
            'has_negative_marking' => true,
            'negative_marks' => 0.25,
            'status' => Exam::STATUS_PUBLISHED,
        ]);
        $exam->courses()->sync([$course->id]);

        // Q1: student answers correctly
        $q1 = ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_text' => 'SI unit of force?',
            'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
            'marks' => 1,
            'negative_marks' => 0.25,
            'order' => 1,
            'options' => [
                ['id' => '1', 'text' => 'Newton'],
                ['id' => '2', 'text' => 'Joule'],
            ],
            'correct_answers' => ['1'],
            'explanation' => 'Force = mass x acceleration, measured in Newton (N).',
        ]);

        // Q2: student answers wrongly
        $q2 = ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_text' => 'SI unit of energy?',
            'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
            'marks' => 1,
            'negative_marks' => 0.25,
            'order' => 2,
            'options' => [
                ['id' => '1', 'text' => 'Watt'],
                ['id' => '2', 'text' => 'Joule'],
            ],
            'correct_answers' => ['2'],
            'explanation' => 'Energy and work are measured in Joule (J).',
        ]);

        // Q3: student skips
        $q3 = ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_text' => 'SI unit of power?',
            'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
            'marks' => 1,
            'negative_marks' => 0.25,
            'order' => 3,
            'options' => [
                ['id' => '1', 'text' => 'Watt'],
                ['id' => '2', 'text' => 'Pascal'],
            ],
            'correct_answers' => ['1'],
            'explanation' => 'Power = Work / Time, measured in Watt (W).',
        ]);

        $exam->recalculateTotalMarks();

        Sanctum::actingAs($student);

        $startRes = $this->getJson("/api/student/exams/{$exam->id}/start")->assertOk();
        $submissionId = $startRes->json('submission.id');

        $this->postJson("/api/student/exams/{$exam->id}/submit", [
            'submission_id' => $submissionId,
            'answers' => [
                ['question_id' => $q1->id, 'student_answer' => ['1']],
                ['question_id' => $q2->id, 'student_answer' => ['1']],
                ['question_id' => $q3->id, 'student_answer' => []],
            ],
        ])->assertOk();

        $reviewRes = $this->getJson("/api/student/exams/submissions/{$submissionId}")->assertOk();
        $questions = collect($reviewRes->json('questions'))->keyBy('id');

        // Q1: Correct answer marked
        $r1 = $questions->get($q1->id);
        $this->assertTrue($r1['is_answered']);
        $this->assertTrue($r1['is_correct']);
        $this->assertSame(['1'], $r1['student_answer']);
        $this->assertSame(['1'], $r1['correct_answers']);
        $this->assertSame('1', $r1['options'][0]['id']);
        $this->assertSame('1', $r1['options'][0]['key']);
        $this->assertSame('Newton', $r1['options'][0]['text']);
        $this->assertSame('Force = mass x acceleration, measured in Newton (N).', $r1['explanation']);
        $this->assertEquals(0.25, $r1['negative_marks']);

        // Q2: Wrong answer marked -> both student's marked choice ('1') and correct choice ('2') + explanation returned
        $r2 = $questions->get($q2->id);
        $this->assertTrue($r2['is_answered']);
        $this->assertFalse($r2['is_correct']);
        $this->assertSame(['1'], $r2['student_answer']);
        $this->assertSame(['2'], $r2['correct_answers']);
        $this->assertSame('Energy and work are measured in Joule (J).', $r2['explanation']);

        // Q3: Skipped -> empty student_answer, correct answer ('1') and explanation still visible
        $r3 = $questions->get($q3->id);
        $this->assertFalse($r3['is_answered']);
        $this->assertFalse($r3['is_correct']);
        $this->assertSame([], $r3['student_answer']);
        $this->assertSame(['1'], $r3['correct_answers']);
        $this->assertSame('Power = Work / Time, measured in Watt (W).', $r3['explanation']);
    }

    public function test_locked_mcq_answer_cannot_be_changed_or_removed_via_heartbeat_or_submit(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700000002']);
        $student = User::factory()->create(['role' => User::ROLE_STUDENT, 'phone' => '01722222222']);

        $course = Course::create([
            'instructor_id' => $admin->id,
            'title' => 'Locked MCQ Course',
            'slug' => 'locked-mcq-course',
            'price' => 1000,
            'status' => Course::STATUS_PUBLISHED,
        ]);

        Enrollment::create([
            'user_id' => $student->id,
            'course_id' => $course->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        $exam = Exam::create([
            'created_by' => $admin->id,
            'course_id' => $course->id,
            'title' => 'Locked MCQ Test',
            'slug' => 'locked-mcq-test',
            'exam_type' => Exam::TYPE_PRACTICE,
            'duration_minutes' => 15,
            'status' => Exam::STATUS_PUBLISHED,
        ]);
        $exam->courses()->sync([$course->id]);

        $singleQ = ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_text' => 'Single choice locked question',
            'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
            'marks' => 1,
            'order' => 1,
            'options' => [
                ['id' => '1', 'text' => 'Right'],
                ['id' => '2', 'text' => 'Wrong'],
            ],
            'correct_answers' => ['1'],
        ]);

        $multiQ = ExamQuestion::create([
            'exam_id' => $exam->id,
            'question_text' => 'Multiple choice locked question',
            'question_type' => ExamQuestion::TYPE_MULTIPLE_CHOICE,
            'marks' => 2,
            'order' => 2,
            'options' => [
                ['id' => '1', 'text' => 'A'],
                ['id' => '2', 'text' => 'B'],
                ['id' => '3', 'text' => 'C'],
            ],
            'correct_answers' => ['1', '2'],
        ]);

        $exam->recalculateTotalMarks();
        Sanctum::actingAs($student);

        $startRes = $this->getJson("/api/student/exams/{$exam->id}/start")->assertOk();
        $submissionId = $startRes->json('submission.id');

        // Student locks option '2' (wrong) on single choice and option '1' on multiple choice
        $this->postJson("/api/student/exams/{$exam->id}/heartbeat", [
            'draft_answers' => [
                $singleQ->id => ['student_answer' => ['2'], 'attachments' => []],
                $multiQ->id => ['student_answer' => ['1'], 'attachments' => []],
            ],
        ])->assertOk();

        // Student attempts to change singleQ to '1' and remove '1' from multiQ via heartbeat
        $this->postJson("/api/student/exams/{$exam->id}/heartbeat", [
            'draft_answers' => [
                $singleQ->id => ['student_answer' => ['1'], 'attachments' => []],
                $multiQ->id => ['student_answer' => ['2'], 'attachments' => []],
            ],
        ])->assertOk();

        // Resuming /start returns the server-locked answers ('2' still locked on singleQ; '1' and '2' on multiQ)
        $resumeRes = $this->getJson("/api/student/exams/{$exam->id}/start")->assertOk();
        $this->assertSame(['2'], $resumeRes->json("draft_answers.{$singleQ->id}.student_answer"));
        $this->assertSame(['1', '2'], $resumeRes->json("draft_answers.{$multiQ->id}.student_answer"));

        // Even if student submits tampered answers trying to switch singleQ to '1' or clear multiQ, server enforces locked answers
        $submitRes = $this->postJson("/api/student/exams/{$exam->id}/submit", [
            'submission_id' => $submissionId,
            'answers' => [
                ['question_id' => $singleQ->id, 'student_answer' => ['1']],
                ['question_id' => $multiQ->id, 'student_answer' => []],
            ],
        ])->assertOk();

        // singleQ must be graded as WRONG ('2' was locked) -> 0 marks; multiQ graded as CORRECT ('1' & '2' locked) -> 2 marks
        $submitRes->assertJsonPath('summary.obtained_marks', 2)
            ->assertJsonPath('summary.total_correct', 1)
            ->assertJsonPath('summary.total_wrong', 1);

        $review = $this->getJson("/api/student/exams/submissions/{$submissionId}")->assertOk();
        $qMap = collect($review->json('questions'))->keyBy('id');
        $this->assertSame(['2'], $qMap->get($singleQ->id)['student_answer']);
        $this->assertSame(['1', '2'], $qMap->get($multiQ->id)['student_answer']);
    }

    public function test_leaderboard_lists_live_exams_taken_during_live_time_and_supports_exam_wise_rankings(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700000003']);
        $student1 = User::factory()->create(['name' => 'Student One', 'role' => User::ROLE_STUDENT, 'phone' => '01731111111']);
        $student2 = User::factory()->create(['name' => 'Student Two', 'role' => User::ROLE_STUDENT, 'phone' => '01732222222']);
        $studentOther = User::factory()->create(['name' => 'Other Course Student', 'role' => User::ROLE_STUDENT, 'phone' => '01733333333']);

        $courseA = Course::create([
            'instructor_id' => $admin->id,
            'title' => 'Course A Live',
            'slug' => 'course-a-live',
            'price' => 0,
            'status' => Course::STATUS_PUBLISHED,
        ]);
        $courseB = Course::create([
            'instructor_id' => $admin->id,
            'title' => 'Course B Live',
            'slug' => 'course-b-live',
            'price' => 0,
            'status' => Course::STATUS_PUBLISHED,
        ]);

        Enrollment::create(['user_id' => $student1->id, 'course_id' => $courseA->id, 'status' => Enrollment::STATUS_ACTIVE]);
        Enrollment::create(['user_id' => $student2->id, 'course_id' => $courseA->id, 'status' => Enrollment::STATUS_ACTIVE]);
        Enrollment::create(['user_id' => $studentOther->id, 'course_id' => $courseB->id, 'status' => Enrollment::STATUS_ACTIVE]);

        $makeExam = function (Course $course, string $title, string $type, $start, $end) use ($admin) {
            $exam = Exam::create([
                'created_by' => $admin->id,
                'course_id' => $course->id,
                'title' => $title,
                'slug' => \Illuminate\Support\Str::slug($title) . '-' . rand(1000, 9999),
                'exam_type' => $type,
                'duration_minutes' => 20,
                'start_time' => $start,
                'end_time' => $end,
                'status' => Exam::STATUS_PUBLISHED,
            ]);
            $exam->courses()->sync([$course->id]);

            $q1 = ExamQuestion::create([
                'exam_id' => $exam->id,
                'question_text' => 'Q1',
                'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
                'marks' => 5,
                'order' => 1,
                'options' => [['id' => '1', 'text' => 'A'], ['id' => '2', 'text' => 'B']],
                'correct_answers' => ['1'],
            ]);
            $q2 = ExamQuestion::create([
                'exam_id' => $exam->id,
                'question_text' => 'Q2',
                'question_type' => ExamQuestion::TYPE_SINGLE_CHOICE,
                'marks' => 5,
                'order' => 2,
                'options' => [['id' => '1', 'text' => 'A'], ['id' => '2', 'text' => 'B']],
                'correct_answers' => ['1'],
            ]);
            $exam->recalculateTotalMarks();

            return [$exam->fresh(), $q1, $q2];
        };

        [$live1, $l1q1, $l1q2] = $makeExam($courseA, 'Physics Live Exam 1', Exam::TYPE_LIVE, now()->subMinutes(10), now()->addMinutes(30));
        [$live2, $l2q1, $l2q2] = $makeExam($courseA, 'Physics Live Exam 2', Exam::TYPE_LIVE, now()->subMinutes(5), now()->addMinutes(30));
        [$missedLiveByStudent1, $mlq1, $mlq2] = $makeExam($courseA, 'Physics Live Exam 3 (Missed)', Exam::TYPE_LIVE, now()->subMinutes(10), now()->addMinutes(30));
        [$upcomingLive] = $makeExam($courseA, 'Upcoming Future Live Exam', Exam::TYPE_LIVE, now()->addHours(2), now()->addHours(3));
        [$expiredOnlyPractice, $epq1, $epq2] = $makeExam($courseA, 'Expired Practice Only Live Exam', Exam::TYPE_LIVE, now()->subHours(3), now()->subHour());
        [$practiceExam, $pq1, $pq2] = $makeExam($courseA, 'Normal Practice Exam', Exam::TYPE_PRACTICE, null, null);
        [$otherCourseLive, $oq1, $oq2] = $makeExam($courseB, 'Chemistry Live Exam B', Exam::TYPE_LIVE, now()->subMinutes(10), now()->addMinutes(30));

        // Student 1: Live 1 -> 10/10, Live 2 -> 5/10, Practice -> 10/10 (MISSES Live Exam 3!)
        Sanctum::actingAs($student1);
        $this->getJson("/api/student/exams/{$live1->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$live1->id}/submit", [
            'answers' => [
                ['question_id' => $l1q1->id, 'student_answer' => ['1']],
                ['question_id' => $l1q2->id, 'student_answer' => ['1']],
            ],
        ])->assertOk();

        $this->getJson("/api/student/exams/{$live2->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$live2->id}/submit", [
            'answers' => [
                ['question_id' => $l2q1->id, 'student_answer' => ['1']],
                ['question_id' => $l2q2->id, 'student_answer' => ['2']],
            ],
        ])->assertOk();

        $this->getJson("/api/student/exams/{$practiceExam->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$practiceExam->id}/submit", [
            'answers' => [
                ['question_id' => $pq1->id, 'student_answer' => ['1']],
                ['question_id' => $pq2->id, 'student_answer' => ['1']],
            ],
        ])->assertOk();

        // Student 2: Live 1 -> 5/10, Live 2 -> 10/10, Live 3 -> 10/10, Expired Live (taken in practice mode) -> 10/10
        Sanctum::actingAs($student2);
        $this->getJson("/api/student/exams/{$live1->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$live1->id}/submit", [
            'answers' => [
                ['question_id' => $l1q1->id, 'student_answer' => ['1']],
                ['question_id' => $l1q2->id, 'student_answer' => ['2']],
            ],
        ])->assertOk();

        $this->getJson("/api/student/exams/{$live2->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$live2->id}/submit", [
            'answers' => [
                ['question_id' => $l2q1->id, 'student_answer' => ['1']],
                ['question_id' => $l2q2->id, 'student_answer' => ['1']],
            ],
        ])->assertOk();

        $this->getJson("/api/student/exams/{$missedLiveByStudent1->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$missedLiveByStudent1->id}/submit", [
            'answers' => [
                ['question_id' => $mlq1->id, 'student_answer' => ['1']],
                ['question_id' => $mlq2->id, 'student_answer' => ['1']],
            ],
        ])->assertOk();

        $this->getJson("/api/student/exams/{$expiredOnlyPractice->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$expiredOnlyPractice->id}/submit", [
            'answers' => [
                ['question_id' => $epq1->id, 'student_answer' => ['1']],
                ['question_id' => $epq2->id, 'student_answer' => ['1']],
            ],
        ])->assertOk();

        // Other course student takes Course B live exam
        Sanctum::actingAs($studentOther);
        $this->getJson("/api/student/exams/{$otherCourseLive->id}/start")->assertOk();
        $this->postJson("/api/student/exams/{$otherCourseLive->id}/submit", [
            'answers' => [
                ['question_id' => $oq1->id, 'student_answer' => ['1']],
                ['question_id' => $oq2->id, 'student_answer' => ['1']],
            ],
        ])->assertOk();

        // Verify Student 1's Leaderboard lists Live 1, Live 2, Missed Live 3, and Expired Live (as Absent),
        // while EXCLUDING Practice Exam, Upcoming Future Live Exam, and Other Course Live Exam
        Sanctum::actingAs($student1);
        $overallRes = $this->getJson('/api/student/leaderboard?course_id=all&period=all')->assertOk();
        $listedLiveExams = collect($overallRes->json('live_exams'))->keyBy('id');
        $listedIds = $listedLiveExams->keys()->all();

        $this->assertContains($live1->id, $listedIds);
        $this->assertContains($live2->id, $listedIds);
        $this->assertContains($missedLiveByStudent1->id, $listedIds);
        $this->assertContains($expiredOnlyPractice->id, $listedIds);
        $this->assertNotContains($practiceExam->id, $listedIds);
        $this->assertNotContains($upcomingLive->id, $listedIds);
        $this->assertNotContains($otherCourseLive->id, $listedIds);

        // Verify participated vs absent flags on the exam list
        $this->assertSame('participated', $listedLiveExams->get($live1->id)['user_status']);
        $this->assertSame(1, $listedLiveExams->get($live1->id)['user_rank']);
        $this->assertSame('absent', $listedLiveExams->get($missedLiveByStudent1->id)['user_status']);
        $this->assertNull($listedLiveExams->get($missedLiveByStudent1->id)['user_rank']);
        $this->assertSame(0, $listedLiveExams->get($expiredOnlyPractice->id)['participants_count']);
        $this->assertSame('absent', $listedLiveExams->get($expiredOnlyPractice->id)['user_status']);

        // Verify Live Exam 1 exam-wise leaderboard: Student 1 (#1 with 10), Student 2 (#2 with 5)
        $lbExam1 = $this->getJson("/api/student/leaderboard?course_id=all&exam_id={$live1->id}")->assertOk();
        $lbExam1->assertJsonPath('selected_exam.title', 'Physics Live Exam 1')
            ->assertJsonPath('selected_exam.user_status', 'participated')
            ->assertJsonPath('current_user.is_absent', false)
            ->assertJsonPath('total_participants', 2)
            ->assertJsonPath('leaderboard.0.user_id', $student1->id)
            ->assertJsonPath('leaderboard.0.total_points', 10)
            ->assertJsonPath('leaderboard.1.user_id', $student2->id)
            ->assertJsonPath('leaderboard.1.total_points', 5);

        // Verify Live Exam 2 exam-wise leaderboard: Student 2 (#1 with 10), Student 1 (#2 with 5)
        $lbExam2 = $this->getJson("/api/student/leaderboard?course_id=all&exam_id={$live2->id}")->assertOk();
        $lbExam2->assertJsonPath('selected_exam.title', 'Physics Live Exam 2')
            ->assertJsonPath('total_participants', 2)
            ->assertJsonPath('leaderboard.0.user_id', $student2->id)
            ->assertJsonPath('leaderboard.0.total_points', 10)
            ->assertJsonPath('leaderboard.1.user_id', $student1->id)
            ->assertJsonPath('leaderboard.1.total_points', 5);

        // Verify Missed Live Exam 3: Student 1 is shown as ABSENT, yet CAN view Student 2 as #1 with 10 marks!
        $lbMissed = $this->getJson("/api/student/leaderboard?course_id=all&exam_id={$missedLiveByStudent1->id}")->assertOk();
        $lbMissed->assertJsonPath('selected_exam.title', 'Physics Live Exam 3 (Missed)')
            ->assertJsonPath('selected_exam.user_status', 'absent')
            ->assertJsonPath('current_user.is_absent', true)
            ->assertJsonPath('current_user.rank', null)
            ->assertJsonPath('total_participants', 1)
            ->assertJsonPath('leaderboard.0.user_id', $student2->id)
            ->assertJsonPath('leaderboard.0.total_points', 10);

        // Verify Student 1 cannot view Course B's live exam leaderboard directly
        $lbOther = $this->getJson("/api/student/leaderboard?course_id=all&exam_id={$otherCourseLive->id}")->assertOk();
        $lbOther->assertJsonPath('total_participants', 0)
            ->assertJsonPath('selected_exam', null);
    }
}
