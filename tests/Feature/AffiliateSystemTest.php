<?php

namespace Tests\Feature;

use App\Models\AffiliateCommission;
use App\Models\AffiliateProfile;
use App\Models\AffiliateSetting;
use App\Models\Course;
use App\Models\CourseAffiliateSetting;
use App\Models\Enrollment;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AffiliateSystemTest extends TestCase
{
    use RefreshDatabase;

    protected function createCourse(User $admin, string $title, string $slug, float $price = 1000): Course
    {
        return Course::create([
            'instructor_id' => $admin->id,
            'title' => $title,
            'slug' => $slug,
            'price' => $price,
            'status' => Course::STATUS_PUBLISHED,
        ]);
    }

    public function test_student_affiliate_lifecycle_admin_course_settings_and_idempotent_commission(): void
    {
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'phone' => '01700009001']);
        $referrer = User::factory()->create(['role' => User::ROLE_STUDENT, 'name' => 'Rafi Referrer', 'phone' => '01711119001']);
        $buyer = User::factory()->create(['role' => User::ROLE_STUDENT, 'name' => 'Nabil Buyer', 'phone' => '01722229001']);

        $course = $this->createCourse($admin, 'HSC Physics Master', 'hsc-physics-master', 1000);
        $disabledCourse = $this->createCourse($admin, 'No Affiliate Course', 'no-affiliate-course', 1000);

        // Configure general settings (10% commission, 10% buyer discount, min payout 50)
        AffiliateSetting::current()->update([
            'is_enabled' => true,
            'default_commission_type' => 'percentage',
            'default_commission_amount' => 10,
            'default_discount_type' => 'percentage',
            'default_discount_amount' => 10,
            'min_payout_amount' => 50,
            'require_course_purchase' => true,
        ]);

        // Referrer must have purchased/enrolled in a course to be eligible
        Sanctum::actingAs($referrer);
        $this->getJson('/api/student/affiliate/status')
            ->assertOk()
            ->assertJsonPath('is_eligible', false)
            ->assertJsonPath('is_affiliate', false);

        Enrollment::create([
            'user_id' => $referrer->id,
            'course_id' => $disabledCourse->id,
            'status' => Enrollment::STATUS_ACTIVE,
        ]);

        // Now eligible -> apply via /student/affiliate/apply
        $applyRes = $this->postJson('/api/student/affiliate/apply')->assertCreated();
        $code = $applyRes->json('profile.affiliate_code');
        $this->assertNotEmpty($code);

        // Update payout account
        $this->postJson('/api/student/affiliate/payout-account', [
            'payout_method' => 'bkash',
            'payout_account' => '01711119001',
        ])->assertOk();

        // Admin configures course-specific affiliate settings via /admin/affiliate/courses
        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/affiliate/courses')->assertOk();
        $this->putJson("/api/admin/affiliate/courses/{$course->id}", [
            'is_active' => true,
            'commission_type' => 'percentage',
            'commission_amount' => 20,
            'discount_type' => 'fixed',
            'discount_amount' => 100,
        ])->assertOk();

        // Explicitly disable affiliate for $disabledCourse
        $this->putJson("/api/admin/affiliate/courses/{$disabledCourse->id}", [
            'is_active' => false,
            'commission_type' => 'percentage',
            'commission_amount' => 10,
            'discount_type' => 'fixed',
            'discount_amount' => 50,
        ])->assertOk();

        // Case-insensitive referral check (UPPERCASE code matches lowercase affiliate_code)
        $upperCode = strtoupper($code);
        $this->getJson("/api/affiliate/check-code/{$upperCode}?course_id={$course->id}")
            ->assertOk()
            ->assertJsonPath('valid', true)
            ->assertJsonPath('discount_amount', 100);

        // Disabled course rejects referral code
        $this->getJson("/api/affiliate/check-code/{$upperCode}?course_id={$disabledCourse->id}")
            ->assertStatus(400)
            ->assertJsonPath('valid', false);

        // Buyer checks out with UPPERCASE referral code -> gets ৳100 discount (final ৳900)
        Sanctum::actingAs($buyer);
        $checkoutRes = $this->postJson('/api/orders/checkout', [
            'course_id' => $course->id,
            'payment_method' => 'manual_bkash',
            'transaction_ref' => 'TRX_AFF_1001',
            'sender_phone' => '01722229001',
            'affiliate_code' => $upperCode,
        ])->assertCreated();

        $orderId = $checkoutRes->json('order.id');
        $this->assertEquals(100, (float) $checkoutRes->json('order.affiliate_discount'));
        $this->assertEquals(900, (float) $checkoutRes->json('order.final_amount'));

        // Admin confirms payment -> 20% of 900 = ৳180 commission credited with buyer_id
        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/orders/{$orderId}/confirm-payment")->assertOk();

        $profile = AffiliateProfile::where('user_id', $referrer->id)->firstOrFail();
        $this->assertEquals(180.0, (float) $profile->balance);
        $this->assertEquals(180.0, (float) $profile->total_earned);

        $this->assertDatabaseHas('affiliate_commissions', [
            'order_id' => $orderId,
            'affiliate_id' => $profile->id,
            'buyer_id' => $buyer->id,
            'commission_amount' => 180.0,
            'status' => AffiliateCommission::STATUS_APPROVED,
        ]);

        // Idempotency: calling creditCommissionForOrder again MUST NOT double-credit balance
        $order = Order::findOrFail($orderId);
        AffiliateProfile::creditCommissionForOrder($order);
        $profile->refresh();
        $this->assertEquals(180.0, (float) $profile->balance);
        $this->assertEquals(180.0, (float) $profile->total_earned);

        // Referrer requests payout of ৳100 via /student/affiliate/request-payout
        Sanctum::actingAs($referrer);
        $payoutRes = $this->postJson('/api/student/affiliate/request-payout', [
            'amount' => 100,
            'payment_method' => 'bkash',
            'account_number' => '01711119001',
        ])->assertCreated();

        $payoutId = $payoutRes->json('payout.id');
        $profile->refresh();
        $this->assertEquals(80.0, (float) $profile->balance);

        // Admin rejects payout -> ৳100 refunded back to balance (180.0)
        Sanctum::actingAs($admin);
        $this->putJson("/api/admin/affiliate/payouts/{$payoutId}", [
            'status' => 'rejected',
            'admin_notes' => 'Wrong account number',
        ])->assertOk();

        $profile->refresh();
        $this->assertEquals(180.0, (float) $profile->balance);

        // When global affiliate program is disabled, checkout ignores referral code completely
        AffiliateSetting::current()->update(['is_enabled' => false]);
        $resolvedDisabled = AffiliateProfile::resolveDiscountForCourse($course, 1000, $upperCode, $buyer->id);
        $this->assertNull($resolvedDisabled['profile']);
        $this->assertEquals(0.0, $resolvedDisabled['discount']);
    }
}
