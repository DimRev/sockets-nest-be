import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { Server } from 'socket.io';
import { SocketRegistry } from './socket-registry';

@Injectable()
export class ChatCronService {
  private readonly logger = new Logger(ChatCronService.name);
  private server: Server | null = null;

  constructor(private readonly registry: SocketRegistry) {}

  setServer(server: Server): void {
    this.server = server;
  }

  @Interval(60000)
  handleHeartbeat(): void {
    this.logger.debug(`checkHeartbeat start`);

    if (!this.server) {
      this.logger.debug(`checkHeartbeat ignored reason=no-server`);
      return;
    }

    const staleSocketIds = this.registry.getStaleSockets(30000);
    this.logger.debug(
      `checkHeartbeat found staleCount=${staleSocketIds.length}`,
    );

    for (const socketId of staleSocketIds) {
      this.disconnectStale(socketId);
    }

    this.logger.debug(
      `checkHeartbeat success staleCount=${staleSocketIds.length}`,
    );
  }

  private disconnectStale(socketId: string): void {
    this.logger.debug(`disconnectStale start socketId=${socketId}`);

    if (!this.server) {
      this.logger.debug(
        `disconnectStale ignored socketId=${socketId} reason=no-server`,
      );
      return;
    }

    this.server
      .in(socketId)
      .fetchSockets()
      .then((sockets) => {
        if (sockets.length === 0) {
          this.logger.debug(
            `disconnectStale ignored socketId=${socketId} reason=not-found`,
          );
          this.registry.removeSocket(socketId);
          return;
        }

        for (const socket of sockets) {
          socket.disconnect(true);
        }
        this.registry.removeSocket(socketId);
        this.logger.debug(`disconnectStale success socketId=${socketId}`);
      })
      .catch((error) => {
        this.logger.debug(
          `disconnectStale failed socketId=${socketId} reason=${(error as Error).message}`,
        );
      });
  }
}
