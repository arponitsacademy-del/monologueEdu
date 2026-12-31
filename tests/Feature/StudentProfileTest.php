<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class StudentProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_can_complete_profile_and_parent_phones_lock_permanently_once_set(): void
    {
        $student = User::factory()->create([
            'name' => 'Arpon Student',
            'email' => 'student@example.com',
            'phone' => '+8801711111111',
            'role' => User::ROLE_STUDENT,
            'status' => User::STATUS_ACTIVE,
        ]);

        Sanctum::actingAs($student);

        // 1. Initial profile completion with DOB, parents info, parent phones, and secondary phone
        $res = $this->putJson('/api/user/profile', [
            'name' => 'Arpon Hasan',
            'email' => 'student@example.com',
            'date_of_birth' => '2008-05-14',
            'father_name' => 'Kamrul Hasan',
            'mother_name' => 'Fatema Begum',
            'father_phone' => '01722222222',
            'mother_phone' => '01833333333',
            'secondary_phone' => '01944444444',
        ])->assertOk();

        $res->assertJsonPath('user.date_of_birth', '2008-05-14')
            ->assertJsonPath('user.father_name', 'Kamrul Hasan')
            ->assertJsonPath('user.mother_name', 'Fatema Begum')
            ->assertJsonPath('user.father_phone', '+8801722222222')
            ->assertJsonPath('user.mother_phone', '+8801833333333')
            ->assertJsonPath('user.secondary_phone', '+8801944444444');

        // Verify /auth/me returns all saved profile fields
        $this->getJson('/api/auth/me')->assertOk()
            ->assertJsonPath('user.date_of_birth', '2008-05-14')
            ->assertJsonPath('user.father_phone', '+8801722222222')
            ->assertJsonPath('user.mother_phone', '+8801833333333')
            ->assertJsonPath('user.secondary_phone', '+8801944444444');

        // 2. Attempting to change father_phone MUST fail with 422 and keep original value
        $this->putJson('/api/user/profile', [
            'name' => 'Arpon Hasan',
            'email' => 'student@example.com',
            'father_phone' => '01799999999',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['father_phone']);

        // Attempting to clear father_phone MUST also fail with 422
        $this->putJson('/api/user/profile', [
            'name' => 'Arpon Hasan',
            'email' => 'student@example.com',
            'father_phone' => null,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['father_phone']);

        // 3. Attempting to change mother_phone MUST fail with 422 and keep original value
        $this->putJson('/api/user/profile', [
            'name' => 'Arpon Hasan',
            'email' => 'student@example.com',
            'mother_phone' => '01899999999',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['mother_phone']);

        // 4. Student CAN update other fields and secondary_phone freely while parent phones remain locked
        $updateRes = $this->putJson('/api/user/profile', [
            'name' => 'Arpon Hasan Updated',
            'email' => 'student@example.com',
            'date_of_birth' => '2008-06-20',
            'father_name' => 'Md. Kamrul Hasan',
            'mother_name' => 'Mrs. Fatema Begum',
            'secondary_phone' => '01655555555',
        ])->assertOk();

        $updateRes->assertJsonPath('user.name', 'Arpon Hasan Updated')
            ->assertJsonPath('user.date_of_birth', '2008-06-20')
            ->assertJsonPath('user.father_name', 'Md. Kamrul Hasan')
            ->assertJsonPath('user.mother_name', 'Mrs. Fatema Begum')
            ->assertJsonPath('user.father_phone', '+8801722222222')
            ->assertJsonPath('user.mother_phone', '+8801833333333')
            ->assertJsonPath('user.secondary_phone', '+8801655555555');

        // 5. Invalid secondary phone is rejected cleanly with 422
        $this->putJson('/api/user/profile', [
            'name' => 'Arpon Hasan Updated',
            'email' => 'student@example.com',
            'secondary_phone' => '12345',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['secondary_phone']);
    }
}
