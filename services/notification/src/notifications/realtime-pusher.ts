/**
 * Abstraction over the real-time transport so the routing logic does not depend
 * on Socket.io directly. The WebSocket gateway implements this interface and is
 * bound to the {@link REALTIME_PUSHER} token in the module.
 */
export interface RealtimePusher {
  pushToUser(userId: string, event: Record<string, unknown>): void;
}

export const REALTIME_PUSHER = 'REALTIME_PUSHER';
