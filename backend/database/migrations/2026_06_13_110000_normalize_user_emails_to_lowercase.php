<?php

use App\Models\User;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        User::query()->each(function (User $user) {
            $normalized = strtolower(trim($user->email));
            if ($user->email !== $normalized) {
                $user->update(['email' => $normalized]);
            }
        });
    }

    public function down(): void
    {
        // Irreversible normalization
    }
};
