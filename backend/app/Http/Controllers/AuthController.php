<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        private OtpService $otp,
    ) {}

    /**
     * Request a one-time password. The OTP is written to storage/logs/laravel.log.
     */
    public function sendOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'name' => ['nullable', 'string', 'max:255'],
        ]);

        $email = $this->normalizeEmail($validated['email']);
        $userExists = User::where('email', $email)->exists();

        if (! $userExists && empty($validated['name'])) {
            throw ValidationException::withMessages([
                'name' => ['Name is required for new accounts.'],
            ]);
        }

        $this->otp->send($email, $validated['name'] ?? null);

        return response()->json([
            'success' => true,
            'message' => 'OTP sent. Check storage/logs/laravel.log for the code.',
            'userExists' => $userExists,
        ]);
    }

    /**
     * Verify OTP and return a Sanctum API token.
     */
    public function verifyOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'otp' => ['required', 'string', 'size:6'],
        ]);

        $email = $this->normalizeEmail($validated['email']);
        $result = $this->otp->verify($email, $validated['otp']);

        if (! $result['valid']) {
            throw ValidationException::withMessages([
                'otp' => ['Invalid or expired OTP.'],
            ]);
        }

        $user = User::where('email', $email)->first();

        if (! $user) {
            $name = $result['name'] ?? Str::before($email, '@');

            $user = User::create([
                'name' => $name,
                'email' => $email,
                'password' => Str::random(32),
                'email_verified_at' => now(),
            ]);
        }

        $token = $user->createToken('whiteboard')->plainTextToken;

        return response()->json([
            'user' => $this->userPayload($user),
            'token' => $token,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $user->currentAccessToken()?->delete();

        return response()->json(['success' => true]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->userPayload($request->user()),
        ]);
    }

    private function normalizeEmail(string $email): string
    {
        return strtolower(trim($email));
    }

    /**
     * @return array<string, mixed>
     */
    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
        ];
    }
}
