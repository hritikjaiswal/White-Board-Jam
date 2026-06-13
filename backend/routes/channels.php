<?php

use App\Models\Board;
use Illuminate\Support\Facades\Broadcast;

/*
|--------------------------------------------------------------------------
| Broadcast Channels (authenticated + membership required)
|--------------------------------------------------------------------------
*/

Broadcast::routes(['middleware' => ['auth:sanctum']]);

Broadcast::channel('board.{roomId}', function ($user, string $roomId) {
    $board = Board::where('slug', $roomId)->first();

    if (! $board || ! $board->userCanAccess($user)) {
        return false;
    }

    return [
        'id' => $user->id,
        'name' => $user->name,
    ];
});
