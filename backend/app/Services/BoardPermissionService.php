<?php

namespace App\Services;

use App\Models\Board;
use App\Models\BoardMember;
use App\Models\User;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Handles board ownership, membership, and share-link access.
 */
class BoardPermissionService
{
    public function createBoard(User $owner, string $name): Board
    {
        $slug = $this->uniqueSlug($name);

        $board = Board::create([
            'slug' => $slug,
            'name' => $name,
            'created_by' => $owner->id,
            'share_token' => Str::random(40),
        ]);

        BoardMember::create([
            'board_id' => $board->id,
            'user_id' => $owner->id,
            'role' => BoardMember::ROLE_OWNER,
        ]);

        return $board;
    }

    public function findBySlug(string $slug): ?Board
    {
        return Board::where('slug', $slug)->first();
    }

    public function findByShareToken(string $token): ?Board
    {
        return Board::where('share_token', $token)->first();
    }

    /**
     * Join a board via share URL. Adds user as editor if not already a member.
     */
    public function joinViaShareToken(User $user, string $shareToken): Board
    {
        $board = $this->findByShareToken($shareToken);

        if (! $board) {
            throw ValidationException::withMessages([
                'shareToken' => ['Invalid or expired invite link.'],
            ]);
        }

        if ($board->hasMember($user)) {
            return $board;
        }

        BoardMember::create([
            'board_id' => $board->id,
            'user_id' => $user->id,
            'role' => BoardMember::ROLE_EDITOR,
            'invited_by' => $board->created_by,
        ]);

        return $board->fresh();
    }

    public function requireAccess(Board $board, User $user): void
    {
        if (! $board->userCanAccess($user)) {
            throw ValidationException::withMessages([
                'roomId' => ['You do not have permission to access this board.'],
            ]);
        }
    }

    public function requireEdit(Board $board, User $user): void
    {
        $this->requireAccess($board, $user);

        if (! $board->userCanEdit($user)) {
            throw ValidationException::withMessages([
                'roomId' => ['You have view-only access to this board.'],
            ]);
        }
    }

    public function requireManage(Board $board, User $user): void
    {
        if (! $board->userCanManage($user)) {
            throw ValidationException::withMessages([
                'roomId' => ['Only the board owner can perform this action.'],
            ]);
        }
    }

    public function removeMember(Board $board, User $owner, int $memberUserId): void
    {
        $this->requireManage($board, $owner);

        if ($memberUserId === $owner->id) {
            throw ValidationException::withMessages([
                'userId' => ['The owner cannot be removed from the board.'],
            ]);
        }

        $board->members()->where('user_id', $memberUserId)->delete();
    }

    public function updateMemberRole(Board $board, User $owner, int $memberUserId, string $role): void
    {
        $this->requireManage($board, $owner);

        if (! in_array($role, [BoardMember::ROLE_EDITOR, BoardMember::ROLE_VIEWER], true)) {
            throw ValidationException::withMessages([
                'role' => ['Invalid role. Use editor or viewer.'],
            ]);
        }

        if ($memberUserId === $owner->id) {
            throw ValidationException::withMessages([
                'userId' => ['Cannot change the owner role.'],
            ]);
        }

        $member = $board->members()->where('user_id', $memberUserId)->firstOrFail();
        $member->update(['role' => $role]);
    }

    public function regenerateShareToken(Board $board, User $owner): string
    {
        $this->requireManage($board, $owner);

        $token = Str::random(40);
        $board->update(['share_token' => $token]);

        return $token;
    }

    public function deleteBoard(Board $board, User $owner): void
    {
        $this->requireManage($board, $owner);
        $board->delete();
    }

    /**
     * @return array<string, mixed>
     */
    public function boardPayload(Board $board, User $user): array
    {
        $role = $board->roleFor($user);

        return [
            'id' => $board->id,
            'slug' => $board->slug,
            'name' => $board->name,
            'role' => $role,
            'isOwner' => $board->userCanManage($user),
            'canEdit' => $board->userCanEdit($user),
            'shareToken' => $board->userCanManage($user) ? $board->share_token : null,
            'memberCount' => $board->members()->count(),
            'members' => $board->members()
                ->with('user:id,name,email')
                ->orderByRaw("CASE WHEN role = 'owner' THEN 0 WHEN role = 'editor' THEN 1 ELSE 2 END")
                ->orderBy('created_at')
                ->get()
                ->map(fn (BoardMember $member) => [
                    'userId' => $member->user_id,
                    'name' => $member->user?->name,
                    'email' => strtolower($member->user?->email ?? ''),
                    'role' => $member->role,
                    'joinedAt' => $member->created_at?->toIso8601String(),
                ])
                ->values()
                ->all(),
        ];
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'board';
        $slug = $base;
        $counter = 1;

        while (Board::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }
}
