<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Drawing extends Model
{
    use HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'id',
        'board_id',
        'user_id',
        'type',
        'points',
        'text',
        'stroke',
        'stroke_width',
    ];

    protected function casts(): array
    {
        return [
            'points' => 'array',
        ];
    }

    public function board(): BelongsTo
    {
        return $this->belongsTo(Board::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function toWhiteboardArray(): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type,
            'points' => $this->points,
            'text' => $this->text,
            'stroke' => $this->stroke,
            'strokeWidth' => $this->stroke_width,
            'userId' => $this->user_id,
            'userName' => $this->user?->name,
        ];
    }
}
