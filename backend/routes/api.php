<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\BoardController;
use App\Http\Controllers\MyBoardsController;
use Illuminate\Support\Facades\Route;

Route::post('/otp/send', [AuthController::class, 'sendOtp']);
Route::post('/otp/verify', [AuthController::class, 'verifyOtp']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/me', [AuthController::class, 'me']);

    // Board management — create, list, share, permissions
    Route::get('/boards', [MyBoardsController::class, 'index']);
    Route::post('/boards', [MyBoardsController::class, 'store']);
    Route::post('/boards/join/{shareToken}', [MyBoardsController::class, 'joinViaShare']);
    Route::get('/boards/{slug}', [MyBoardsController::class, 'show']);
    Route::delete('/boards/{slug}/members/{userId}', [MyBoardsController::class, 'removeMember']);
    Route::patch('/boards/{slug}/members/{userId}', [MyBoardsController::class, 'updateMemberRole']);
    Route::post('/boards/{slug}/share/regenerate', [MyBoardsController::class, 'regenerateShare']);
    Route::delete('/boards/{slug}', [MyBoardsController::class, 'destroy']);

    // Live whiteboard session
    Route::prefix('board')->group(function () {
        Route::get('/{roomId}', [BoardController::class, 'show']);
        Route::post('/join', [BoardController::class, 'join']);
        Route::post('/leave', [BoardController::class, 'leave']);
        Route::post('/draw', [BoardController::class, 'draw']);
        Route::post('/clear', [BoardController::class, 'clear']);
    });
});
