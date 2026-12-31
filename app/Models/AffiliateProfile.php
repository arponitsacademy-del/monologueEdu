<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class AffiliateProfile extends Model
{
    public const STATUS_ACTIVE = 'active';
    public const STATUS_SUSPENDED = 'suspended';

    protected $fillable = [
        'user_id',
        'affiliate_code',
        'status',
        'balance',
        'total_earned',
        'total_withdrawn',
        'clicks_count',
        'payout_method',
        'payout_account',
    ];

    protected $casts = [
        'balance' => 'float',
        'total_earned' => 'float',
        'total_withdrawn' => 'float',
        'clicks_count' => 'integer',
    ];

    public static function generateCodeForUser(User $user): string
    {
        $base = Str::slug($user->name);
        if (empty($base)) {
            $base = 'aff';
        }
        $code = Str::lower(substr($base, 0, 10)) . rand(100, 999);

        while (static::where('affiliate_code', $code)->exists()) {
            $code = Str::lower(substr($base, 0, 8)) . rand(1000, 9999);
        }

        return $code;
    }

    public static function findActiveByCode(?string $code): ?self
    {
        $clean = trim((string) $code);
        if ($clean === '') {
            return null;
        }

        return static::whereRaw('LOWER(affiliate_code) = ?', [Str::lower($clean)])
            ->where('status', self::STATUS_ACTIVE)
            ->first();
    }

    /**
     * Resolve affiliate attribution and buyer discount for a course checkout.
     * Respects global `is_enabled`, per-course `is_active`, and self-referral protection.
     *
     * @return array{profile: ?self, discount: float, discount_type: string, discount_rate: float, course_disabled: bool}
     */
    public static function resolveDiscountForCourse(
        Course $course,
        float $basePrice,
        ?string $code,
        ?int $buyerUserId = null
    ): array {
        $genSetting = AffiliateSetting::current();

        if (! $genSetting->is_enabled) {
            return [
                'profile' => null,
                'discount' => 0.0,
                'discount_type' => $genSetting->default_discount_type,
                'discount_rate' => 0.0,
                'course_disabled' => false,
            ];
        }

        $profile = static::findActiveByCode($code);
        if (! $profile || ($buyerUserId !== null && (int) $profile->user_id === (int) $buyerUserId)) {
            return [
                'profile' => null,
                'discount' => 0.0,
                'discount_type' => $genSetting->default_discount_type,
                'discount_rate' => 0.0,
                'course_disabled' => false,
            ];
        }

        $courseSetting = CourseAffiliateSetting::where('course_id', $course->id)->first();
        if ($courseSetting && ! $courseSetting->is_active) {
            return [
                'profile' => null,
                'discount' => 0.0,
                'discount_type' => $courseSetting->discount_type,
                'discount_rate' => 0.0,
                'course_disabled' => true,
            ];
        }

        $discountType = $courseSetting ? $courseSetting->discount_type : $genSetting->default_discount_type;
        $discountRate = $courseSetting
            ? (float) $courseSetting->discount_amount
            : (float) $genSetting->default_discount_amount;

        if ($discountType === 'percentage') {
            $discount = round(($basePrice * $discountRate) / 100, 2);
        } else {
            $discount = min($basePrice, $discountRate);
        }

        return [
            'profile' => $profile,
            'discount' => max(0.0, (float) $discount),
            'discount_type' => $discountType,
            'discount_rate' => $discountRate,
            'course_disabled' => false,
        ];
    }

    /**
     * Idempotently credit approved affiliate commission & balance for a confirmed paid order.
     */
    public static function creditCommissionForOrder(Order $order): ?AffiliateCommission
    {
        if (! $order->affiliate_id || (float) $order->final_amount <= 0) {
            return null;
        }

        $genSetting = AffiliateSetting::current();
        if (! $genSetting->is_enabled) {
            return null;
        }

        $affiliate = $order->relationLoaded('affiliateProfile') && $order->affiliateProfile
            ? $order->affiliateProfile
            : static::find($order->affiliate_id);

        if (! $affiliate || $affiliate->status !== self::STATUS_ACTIVE || (int) $affiliate->user_id === (int) $order->user_id) {
            return null;
        }

        $courseSetting = CourseAffiliateSetting::where('course_id', $order->course_id)->first();
        if ($courseSetting && ! $courseSetting->is_active) {
            return null;
        }

        $commType = $courseSetting ? $courseSetting->commission_type : $genSetting->default_commission_type;
        $commRate = $courseSetting
            ? (float) $courseSetting->commission_amount
            : (float) $genSetting->default_commission_amount;

        $commAmount = $commType === 'percentage'
            ? round(((float) $order->final_amount * $commRate) / 100, 2)
            : min((float) $order->final_amount, $commRate);

        if ($commAmount <= 0) {
            return null;
        }

        $commission = AffiliateCommission::firstOrCreate(
            [
                'order_id' => $order->id,
                'affiliate_id' => $affiliate->id,
            ],
            [
                'course_id' => $order->course_id,
                'buyer_id' => $order->user_id,
                'order_amount' => (float) $order->final_amount,
                'discount_given' => (float) ($order->affiliate_discount ?? 0),
                'commission_type' => $commType,
                'commission_rate' => $commRate,
                'commission_amount' => $commAmount,
                'status' => AffiliateCommission::STATUS_APPROVED,
            ]
        );

        // Only credit affiliate wallet balance once (prevents double-credit on duplicate payment callbacks)
        if ($commission->wasRecentlyCreated) {
            $affiliate->increment('balance', $commAmount);
            $affiliate->increment('total_earned', $commAmount);
        }

        return $commission;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function commissions(): HasMany
    {
        return $this->hasMany(AffiliateCommission::class, 'affiliate_id');
    }

    public function payouts(): HasMany
    {
        return $this->hasMany(AffiliatePayout::class, 'affiliate_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class, 'affiliate_id');
    }
}

