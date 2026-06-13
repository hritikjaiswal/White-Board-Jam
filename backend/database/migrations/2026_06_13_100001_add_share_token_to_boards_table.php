<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('boards', function (Blueprint $table) {
            $table->string('share_token', 64)->nullable()->unique()->after('created_by');
        });

        \App\Models\Board::query()->whereNull('share_token')->each(function ($board) {
            $board->update(['share_token' => \Illuminate\Support\Str::random(40)]);
        });
    }

    public function down(): void
    {
        Schema::table('boards', function (Blueprint $table) {
            $table->dropColumn('share_token');
        });
    }
};
