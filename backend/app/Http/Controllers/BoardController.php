<?php

namespace App\Http\Controllers;

use App\Events\BoardCleared;
use App\Events\UserJoined;
use App\Events\UserLeft;
use App\Events\WhiteboardDrawEvent;
use App\Services\BoardPermissionService;
use App\Services\BoardStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BoardController extends Controller
{
    public function __construct(
        private BoardStorage $storage,
        private BoardPermissionService $permissions,
    ) {}

    /**
     * Load existing drawings when a permitted user opens a board.
     */
    public function show(Request $request, string $roomId): JsonResponse
    {
        $board = $this->storage->getBoardBySlug($roomId);
        $user = $request->user();
        $this->permissions->requireAccess($board, $user);

        return response()->json([
            'roomId' => $roomId,
            'board' => $this->permissions->boardPayload($board, $user),
            'drawings' => $this->storage->getDrawings($board),
            'userCount' => $this->storage->getUserCount($board),
            'participants' => $this->storage->getParticipants($board),
        ]);
    }

    /**
     * Register an authenticated user joining the live session.
     */
    public function join(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'roomId' => ['required', 'string', 'max:100'],
        ]);

        $user = $request->user();
        $board = $this->storage->getBoardBySlug($validated['roomId']);
        $this->permissions->requireAccess($board, $user);

        $this->storage->addParticipant($board, $user);
        $userCount = $this->storage->getUserCount($board);

        broadcast(new UserJoined(
            $board->slug,
            (string) $user->id,
            $user->name,
            $userCount,
        ));

        return response()->json([
            'roomId' => $board->slug,
            'userId' => (string) $user->id,
            'userName' => $user->name,
            'userCount' => $userCount,
            'board' => $this->permissions->boardPayload($board, $user),
            'drawings' => $this->storage->getDrawings($board),
            'participants' => $this->storage->getParticipants($board),
        ]);
    }

    public function leave(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'roomId' => ['required', 'string', 'max:100'],
        ]);

        $user = $request->user();
        $board = $this->storage->getBoardBySlug($validated['roomId']);
        $this->permissions->requireAccess($board, $user);

        $this->storage->removeParticipant($board, $user);
        $userCount = $this->storage->getUserCount($board);

        broadcast(new UserLeft(
            $board->slug,
            (string) $user->id,
            $user->name,
            $userCount,
        ));

        return response()->json([
            'success' => true,
            'userCount' => $userCount,
        ]);
    }

    public function draw(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'roomId' => ['required', 'string', 'max:100'],
            'type' => ['required', 'string', 'in:line,straightLine,rectangle,circle,eraser,text'],
            'points' => ['required', 'array', 'min:2'],
            'points.*' => ['numeric'],
            'text' => ['required_if:type,text', 'prohibited_unless:type,text', 'nullable', 'string', 'max:500'],
            'stroke' => ['nullable', 'string', 'max:20'],
            'strokeWidth' => ['nullable', 'numeric', 'min:1', 'max:72'],
            'id' => ['nullable', 'string', 'max:100'],
        ]);

        $user = $request->user();
        $board = $this->storage->getBoardBySlug($validated['roomId']);
        $this->permissions->requireEdit($board, $user);

        $drawing = $this->storage->addDrawing(
            $board,
            [
                'id' => $validated['id'] ?? null,
                'type' => $validated['type'],
                'points' => array_map('floatval', $validated['points']),
                'text' => $validated['text'] ?? null,
                'stroke' => $validated['stroke'] ?? '#000000',
                'strokeWidth' => $validated['strokeWidth'] ?? 2,
            ],
            $user,
        );

        broadcast(new WhiteboardDrawEvent($board->slug, $drawing));

        return response()->json([
            'success' => true,
            'drawing' => $drawing,
        ]);
    }

    public function clear(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'roomId' => ['required', 'string', 'max:100'],
        ]);

        $user = $request->user();
        $board = $this->storage->getBoardBySlug($validated['roomId']);
        $this->permissions->requireManage($board, $user);

        $this->storage->clearDrawings($board);

        broadcast(new BoardCleared($board->slug));

        return response()->json([
            'success' => true,
        ]);
    }
}
