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

        $exam = Exam::create([
            'created_by' => $admin->id,
            'title' => 'Locked MCQ Test',
            'slug' => 'locked-mcq-test',
            'exam_type' => Exam::TYPE_PRACTICE,
            'duration_minutes' => 15,
            'status' => Exam::STATUS_PUBLISHED,
        ]);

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
}
