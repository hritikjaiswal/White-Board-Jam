<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Board extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'created_by',
        'share_token',
    ];

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function drawings(): HasMany
    {
        return $this->hasMany(Drawing::class);
    }

    public function participants(): HasMany
    {
        return $this->hasMany(BoardParticipant::class);
    }

    public function members(): HasMany
    {
        return $this->hasMany(BoardMember::class);
    }

    public function memberFor(User $user): ?BoardMember
    {
        return $this->members()->where('user_id', $user->id)->first();
    }

    public function hasMember(User $user): bool
    {
        return $this->members()->where('user_id', $user->id)->exists();
    }

    public function roleFor(User $user): ?string
    {
        return $this->memberFor($user)?->role;
    }

    public function userCanAccess(User $user): bool
    {
        return $this->hasMember($user);
    }

    public function userCanEdit(User $user): bool
    {
        $role = $this->roleFor($user);

        return in_array($role, [BoardMember::ROLE_OWNER, BoardMember::ROLE_EDITOR], true);
    }

    public function userCanManage(User $user): bool
    {
        return $this->roleFor($user) === BoardMember::ROLE_OWNER;
    }

    public function isOwner(User $user): bool
    {
        return $this->created_by === $user->id
            || $this->roleFor($user) === BoardMember::ROLE_OWNER;
    }
}
