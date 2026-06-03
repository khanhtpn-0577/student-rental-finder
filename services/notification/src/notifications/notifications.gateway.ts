import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { RealtimePusher } from './realtime-pusher';

/**
 * Real-time in-app notification gateway (Socket.io).
 *
 * Clients connect after login and authenticate by passing their access token
 * via `handshake.auth.token` (or `?token=` query). Each authenticated socket
 * joins a private room `user:<userId>`; the consumer pushes events to that room.
 */
@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/notifications',
})
export class NotificationsGateway
  implements OnGatewayConnection, OnGatewayDisconnect, RealtimePusher
{
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private static room(userId: string): string {
    return `user:${userId}`;
  }

  handleConnection(client: Socket): void {
    const token =
      (client.handshake.auth && (client.handshake.auth as any).token) ||
      (client.handshake.query && (client.handshake.query as any).token);

    if (!token) {
      this.logger.warn(`Socket ${client.id} rejected: missing token`);
      client.disconnect(true);
      return;
    }

    try {
      const secret =
        this.configService.get<string>('JWT_ACCESS_SECRET') ||
        this.configService.get<string>('jwt.secret') ||
        'secret';
      const payload = this.jwtService.verify(token, { secret });
      const userId = payload.sub;
      client.data.userId = userId;
      client.join(NotificationsGateway.room(userId));
      this.logger.log(`Socket ${client.id} joined room for user ${userId}`);
    } catch (err) {
      this.logger.warn(`Socket ${client.id} rejected: invalid token`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Socket ${client.id} disconnected`);
  }

  /** Push an in-app notification to all of a user's connected sockets. */
  pushToUser(userId: string, event: Record<string, unknown>): void {
    if (!userId || !this.server) return;
    this.server.to(NotificationsGateway.room(userId)).emit('notification', event);
  }
}
