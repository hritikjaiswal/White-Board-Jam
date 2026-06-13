<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

/**
 * Generates one-time passwords and writes them to the Laravel log.
 *
 * In production you would email/SMS the OTP. For local learning,
 * check storage/logs/laravel.log after requesting a code.
 */
class OtpService
{
    private const CACHE_PREFIX = 'otp:';

    private const TTL_SECONDS = 600; // 10 minutes

    /**
     * Generate a 6-digit OTP, store it in cache, and log it.
     */
    public function send(string $email, ?string $name = null): void
    {
        $email = strtolower(trim($email));
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        Cache::store('file')->put(self::CACHE_PREFIX.$email, [
            'code' => $code,
            'name' => $name,
        ], self::TTL_SECONDS);

        // OTP is written to storage/logs/laravel.log (not emailed in this demo)
        Log::info('Whiteboard OTP generated', [
            'email' => $email,
            'otp' => $code,
            'expires_in_minutes' => self::TTL_SECONDS / 60,
        ]);
    }

    /**
     * Verify OTP and return whether it is valid plus cached name for registration.
     *
     * @return array{valid: bool, name: string|null}
     */
    public function verify(string $email, string $code): array
    {
        $email = strtolower(trim($email));
        $cached = Cache::store('file')->get(self::CACHE_PREFIX.$email);

        if (! is_array($cached) || ($cached['code'] ?? null) !== $code) {
            return ['valid' => false, 'name' => null];
        }

        Cache::store('file')->forget(self::CACHE_PREFIX.$email);

        return [
            'valid' => true,
            'name' => $cached['name'] ?? null,
        ];
    }
}
