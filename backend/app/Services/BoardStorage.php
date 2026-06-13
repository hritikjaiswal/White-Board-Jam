<?php

namespace App\Services;

use App\Models\Board;
use App\Models\BoardParticipant;
use App\Models\Drawing;
use App\Models\User;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Persists whiteboard session data in PostgreSQL.
 */
class BoardStorage
{
    public function getBoardBySlug(string $slug): Board
    {
        $board = Board::where('slug', $slug)->first();

        if (! $board) {
            throw ValidationException::withMessages([
                'roomId' => ['Board not found.'],
            ]);
        }

        return $board;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getDrawings(Board $board): array
    {
        return $board->drawings()
            ->with('user:id,name')
            ->orderBy('created_at')
            ->get()
            ->map(fn (Drawing $drawing) => $drawing->toWhiteboardArray())
            ->all();
    }

    /**
     * @param  array<string, mixed>  $drawing
     */
    public function addDrawing(Board $board, array $drawing, User $user): array
    {
        $record = Drawing::create([
            'id' => $drawing['id'] ?? Str::uuid()->toString(),
            'board_id' => $board->id,
            'user_id' => $user->id,
            'type' => $drawing['type'],
            'points' => $drawing['points'],
            'text' => $drawing['text'] ?? null,
            'stroke' => $drawing['stroke'] ?? '#000000',
            'stroke_width' => $drawing['strokeWidth'] ?? 2,
        ]);

        $record->load('user:id,name');

        return $record->toWhiteboardArray();
    }

    public function clearDrawings(Board $board): void
    {
        $board->drawings()->delete();
    }

    public function addParticipant(Board $board, User $user): void
    {
        BoardParticipant::firstOrCreate([
            'board_id' => $board->id,
            'user_id' => $user->id,
        ], [
            'joined_at' => now(),
        ]);
    }

    public function removeParticipant(Board $board, User $user): void
    {
        BoardParticipant::where('board_id', $board->id)
            ->where('user_id', $user->id)
            ->delete();
    }

    public function getUserCount(Board $board): int
    {
        return $board->participants()->count();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getParticipants(Board $board): array
    {
        return $board->participants()
            ->with('user:id,name')
            ->get()
            ->map(fn (BoardParticipant $participant) => [
                'userId' => $participant->user_id,
                'userName' => $participant->user?->name,
            ])
            ->all();
    }
}
