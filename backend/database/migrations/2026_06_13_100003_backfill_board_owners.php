<?php

use App\Models\Board;
use App\Models\BoardMember;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    public function up(): void
    {
        Board::query()->whereNotNull('created_by')->each(function (Board $board) {
            BoardMember::firstOrCreate(
                ['board_id' => $board->id, 'user_id' => $board->created_by],
                ['role' => BoardMember::ROLE_OWNER],
            );
        });
    }

    public function down(): void
    {
        // No rollback needed
    }
};
