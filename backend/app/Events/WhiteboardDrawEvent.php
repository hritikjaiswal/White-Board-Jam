<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Broadcast when a user draws on the whiteboard.
 *
 * Uses a private channel so only authenticated users can listen.
 */
class WhiteboardDrawEvent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    /**
     * @param  array<string, mixed>  $drawing
     */
    public function __construct(
        public string $roomId,
        public array $drawing,
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('board.'.$this->roomId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'WhiteboardDrawEvent';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'roomId' => $this->roomId,
            'drawing' => $this->drawing,
        ];
    }
}
