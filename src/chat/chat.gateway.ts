import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import {
  ForbiddenException,
  Logger,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Server } from 'socket.io';
import { ChatBroadcastDto, ChatPingDto, ChatRoomDto } from './chat.dto';
import { ChatSocket } from './types';
import { validateHandshakeAuth } from './auth';
import { SocketRegistry } from './socket-registry';
import { ChatCronService } from './chat-cron.service';

const wsValidationPipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

@WebSocketGateway({ namespace: '/chat', cors: { origin: '*' } })
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly registry: SocketRegistry,
    private readonly cron: ChatCronService,
  ) {}

  afterInit(server: Server): void {
    this.logger.debug('afterInit start');
    this.cron.setServer(server);
    server.use((client: ChatSocket, next) => {
      this.logger.debug(`auth middleware start socketId=${client.id}`);

      try {
        const identity = validateHandshakeAuth(client.handshake.auth);
        client.data.identity = identity;
        this.logger.debug(
          `auth middleware success socketId=${client.id} userId=${identity.userId} username=${identity.username}`,
        );
        next();
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Socket auth failed';
        this.logger.debug(
          `auth middleware failed socketId=${client.id} reason=${message}`,
        );
        next(new ForbiddenException(`Forbidden: ${message}`));
      }
    });

    this.logger.debug('afterInit success');
  }

  handleConnection(client: ChatSocket): void {
    this.logger.debug(`handleConnection start socketId=${client.id}`);
    const identity = client.data.identity;
    if (!identity) {
      this.logger.debug(
        `handleConnection missing identity socketId=${client.id}`,
      );
      client.disconnect(true);
      return;
    }

    this.registry.registerSocket(client.id);
    this.registry.setIdentity(client.id, identity);
    this.logger.debug(
      `handleConnection identity socketId=${client.id} userId=${identity.userId} username=${identity.username}`,
    );
    this.logger.debug(`handleConnection success socketId=${client.id}`);
  }

  handleDisconnect(client: ChatSocket): void {
    this.logger.debug(`handleDisconnect start socketId=${client.id}`);
    this.registry.removeSocket(client.id);
    this.logger.debug(`handleDisconnect success socketId=${client.id}`);
  }

  @SubscribeMessage('join')
  @UsePipes(wsValidationPipe)
  async join(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: ChatRoomDto,
  ): Promise<{ ok: boolean; roomId: string }> {
    this.logger.debug(`join start socketId=${client.id}`);
    const identity = this.registry.getIdentity(client.id);
    if (!identity) {
      throw new ForbiddenException(
        'Socket must identify before using room events',
      );
    }

    const { roomId } = payload;
    await client.join(roomId);
    this.registry.joinRoom(client.id, roomId);

    this.logger.debug(
      `join success socketId=${client.id} userId=${identity.userId} roomId=${roomId} roomSize=${this.registry.getRoomSize(roomId)}`,
    );

    return { ok: true, roomId };
  }

  @SubscribeMessage('leave')
  @UsePipes(wsValidationPipe)
  async leave(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: ChatRoomDto,
  ): Promise<{ ok: boolean; roomId: string }> {
    this.logger.debug(`leave start socketId=${client.id}`);
    const identity = this.registry.getIdentity(client.id);
    if (!identity) {
      throw new ForbiddenException(
        'Socket must identify before using room events',
      );
    }

    const { roomId } = payload;
    await client.leave(roomId);
    this.registry.leaveRoom(client.id, roomId);

    this.logger.debug(`leave success socketId=${client.id} roomId=${roomId}`);

    return { ok: true, roomId };
  }

  @SubscribeMessage('broadcast')
  @UsePipes(wsValidationPipe)
  broadcast(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: ChatBroadcastDto,
  ): { ok: boolean; roomId: string } {
    this.logger.debug(`broadcast start socketId=${client.id}`);
    const identity = this.registry.getIdentity(client.id);
    if (!identity) {
      throw new ForbiddenException(
        'Socket must identify before using room events',
      );
    }

    const { roomId, msg } = payload;

    if (!this.registry.isMember(client.id, roomId)) {
      this.logger.debug(
        `broadcast failed socketId=${client.id} userId=${identity.userId} roomId=${roomId} reason=not-a-member`,
      );
      throw new ForbiddenException(
        'Socket must join the room before broadcasting',
      );
    }

    client.to(roomId).emit('broadcast', {
      roomId,
      msg,
      userId: identity.userId,
      username: identity.username,
    });

    this.logger.debug(
      `broadcast success socketId=${client.id} userId=${identity.userId} roomId=${roomId}`,
    );

    return { ok: true, roomId };
  }

  @SubscribeMessage('ping')
  @UsePipes(wsValidationPipe)
  ping(
    @ConnectedSocket() client: ChatSocket,
    @MessageBody() payload: ChatPingDto,
  ): {
    timestamp: number;
    serverTime: number;
    userId: string;
    username: string;
  } {
    this.logger.debug(`ping start socketId=${client.id}`);
    const identity = this.registry.getIdentity(client.id);
    if (!identity) {
      throw new ForbiddenException(
        'Socket must identify before using room events',
      );
    }

    this.registry.updateLastPing(client.id);
    const { timestamp } = payload;
    const response = {
      timestamp,
      serverTime: Date.now(),
      userId: identity.userId,
      username: identity.username,
    };

    client.emit('pong', response);

    this.logger.debug(
      `ping success socketId=${client.id} userId=${identity.userId} timestamp=${timestamp}`,
    );

    return response;
  }
}
