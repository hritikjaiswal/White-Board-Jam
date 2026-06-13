<?php

namespace App\Http\Controllers;

use App\Models\Board;
use App\Models\BoardMember;
use App\Services\BoardPermissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MyBoardsController extends Controller
{
    public function __construct(
        private BoardPermissionService $permissions,
    ) {}

    /**
     * List boards the user owns or has been invited to.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $boards = Board::query()
            ->whereHas('members', fn ($q) => $q->where('user_id', $user->id))
            ->withCount('members')
            ->latest()
            ->get()
            ->map(fn (Board $board) => [
                'id' => $board->id,
                'slug' => $board->slug,
                'name' => $board->name,
                'role' => $board->roleFor($user),
                'isOwner' => $board->userCanManage($user),
                'shareToken' => $board->userCanManage($user) ? $board->share_token : null,
                'memberCount' => $board->members_count,
                'updatedAt' => $board->updated_at?->toIso8601String(),
            ]);

        return response()->json(['boards' => $boards]);
    }

    /**
     * Create a new board. Creator becomes the owner (primary user).
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100'],
        ]);

        $board = $this->permissions->createBoard(
            $request->user(),
            $validated['name'],
        );

        return response()->json([
            'board' => $this->permissions->boardPayload($board, $request->user()),
        ], 201);
    }

    /**
     * Board details including members (for owners).
     */
    public function show(Request $request, string $slug): JsonResponse
    {
        $board = $this->permissions->findBySlug($slug);

        if (! $board) {
            return response()->json(['message' => 'Board not found.'], 404);
        }

        $this->permissions->requireAccess($board, $request->user());

        return response()->json([
            'board' => $this->permissions->boardPayload($board, $request->user()),
        ]);
    }

    /**
     * Join a board using a share invite link.
     */
    public function joinViaShare(Request $request, string $shareToken): JsonResponse
    {
        $board = $this->permissions->joinViaShareToken($request->user(), $shareToken);

        return response()->json([
            'message' => 'You now have access to this board.',
            'board' => $this->permissions->boardPayload($board, $request->user()),
        ]);
    }

    /**
     * Remove a member from the board (owner only).
     */
    public function removeMember(Request $request, string $slug, int $userId): JsonResponse
    {
        $board = $this->permissions->findBySlug($slug);

        if (! $board) {
            return response()->json(['message' => 'Board not found.'], 404);
        }

        $this->permissions->removeMember($board, $request->user(), $userId);

        broadcast(new \App\Events\MemberRemoved($board->slug, $userId));

        return response()->json([
            'success' => true,
            'board' => $this->permissions->boardPayload($board->fresh(), $request->user()),
        ]);
    }

    /**
     * Update a member's role — editor or viewer (owner only).
     */
    public function updateMemberRole(Request $request, string $slug, int $userId): JsonResponse
    {
        $validated = $request->validate([
            'role' => ['required', 'string', 'in:editor,viewer'],
        ]);

        $board = $this->permissions->findBySlug($slug);

        if (! $board) {
            return response()->json(['message' => 'Board not found.'], 404);
        }

        $this->permissions->updateMemberRole(
            $board,
            $request->user(),
            $userId,
            $validated['role'],
        );

        $role = $validated['role'];
        $canEdit = in_array($role, [BoardMember::ROLE_OWNER, BoardMember::ROLE_EDITOR], true);

        broadcast(new \App\Events\MemberRoleUpdated($board->slug, $userId, $role, $canEdit));

        return response()->json([
            'board' => $this->permissions->boardPayload($board->fresh(), $request->user()),
        ]);
    }

    /**
     * Regenerate share link (owner only). Old links stop working.
     */
    public function regenerateShare(Request $request, string $slug): JsonResponse
    {
        $board = $this->permissions->findBySlug($slug);

        if (! $board) {
            return response()->json(['message' => 'Board not found.'], 404);
        }

        $token = $this->permissions->regenerateShareToken($board, $request->user());

        return response()->json([
            'shareToken' => $token,
        ]);
    }

    /**
     * Delete a board permanently (owner only).
     */
    public function destroy(Request $request, string $slug): JsonResponse
    {
        $board = $this->permissions->findBySlug($slug);

        if (! $board) {
            return response()->json(['message' => 'Board not found.'], 404);
        }

        $roomId = $board->slug;
        $this->permissions->deleteBoard($board, $request->user());

        broadcast(new \App\Events\BoardDeleted($roomId));

        return response()->json(['success' => true]);
    }
}
