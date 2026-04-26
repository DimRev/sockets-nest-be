import { Injectable, Logger } from '@nestjs/common';
import { ChatIdentity } from './types';

type SocketState = {
  identity?: ChatIdentity;
  rooms: Set<string>;
  lastPing?: number;
};

@Injectable()
export class SocketRegistry {
  private readonly logger = new Logger(SocketRegistry.name);
  private readonly sockets = new Map<string, SocketState>();
  private readonly roomMembers = new Map<string, Set<string>>();

  registerSocket(socketId: string): void {
    this.logger.debug(`registerSocket start socketId=${socketId}`);
    if (this.sockets.has(socketId)) {
      return;
    }
    this.sockets.set(socketId, { rooms: new Set() });
    this.logger.debug(`registerSocket created socketId=${socketId}`);
  }

  setIdentity(socketId: string, identity: ChatIdentity): void {
    this.logger.debug(
      `setIdentity start socketId=${socketId} userId=${identity.userId} username=${identity.username}`,
    );
    const state =
      this.sockets.get(socketId) ?? this.createSocketState(socketId);
    state.identity = identity;
    this.logger.debug(
      `setIdentity stored socketId=${socketId} userId=${identity.userId} username=${identity.username}`,
    );
  }

  getIdentity(socketId: string): ChatIdentity | undefined {
    return this.sockets.get(socketId)?.identity;
  }

  joinRoom(socketId: string, roomId: string): void {
    this.logger.debug(`joinRoom start socketId=${socketId} roomId=${roomId}`);
    const state =
      this.sockets.get(socketId) ?? this.createSocketState(socketId);
    state.rooms.add(roomId);

    const members = this.roomMembers.get(roomId) ?? new Set<string>();
    members.add(socketId);
    this.roomMembers.set(roomId, members);

    this.logger.debug(
      `joinRoom success socketId=${socketId} roomId=${roomId} members=${members.size}`,
    );
  }

  leaveRoom(socketId: string, roomId: string): void {
    this.logger.debug(`leaveRoom start socketId=${socketId} roomId=${roomId}`);
    const state = this.sockets.get(socketId);
    if (!state) {
      this.logger.debug(
        `leaveRoom ignored socketId=${socketId} roomId=${roomId} reason=not-found`,
      );
      return;
    }

    state.rooms.delete(roomId);
    this.roomMembers.get(roomId)?.delete(socketId);

    if (this.roomMembers.get(roomId)?.size === 0) {
      this.roomMembers.delete(roomId);
      this.logger.debug(`leaveRoom removed empty roomId=${roomId}`);
    }

    this.logger.debug(
      `leaveRoom success socketId=${socketId} roomId=${roomId}`,
    );
  }

  removeSocket(socketId: string): void {
    this.logger.debug(`removeSocket start socketId=${socketId}`);
    const state = this.sockets.get(socketId);
    if (!state) {
      this.logger.debug(`removeSocket ignored socketId=${socketId}`);
      return;
    }

    for (const roomId of state.rooms) {
      this.roomMembers.get(roomId)?.delete(socketId);
      if (this.roomMembers.get(roomId)?.size === 0) {
        this.roomMembers.delete(roomId);
        this.logger.debug(`removeSocket deleted empty roomId=${roomId}`);
      }
    }

    this.sockets.delete(socketId);
    this.logger.debug(`removeSocket success socketId=${socketId}`);
  }

  isMember(socketId: string, roomId: string): boolean {
    return this.roomMembers.get(roomId)?.has(socketId) ?? false;
  }

  getRoomSize(roomId: string): number {
    return this.roomMembers.get(roomId)?.size ?? 0;
  }

  updateLastPing(socketId: string): void {
    this.logger.debug(`updateLastPing start socketId=${socketId}`);
    const state = this.sockets.get(socketId);
    if (!state) {
      this.logger.debug(
        `updateLastPing ignored socketId=${socketId} reason=not-found`,
      );
      return;
    }
    state.lastPing = Date.now();
    this.logger.debug(`updateLastPing success socketId=${socketId}`);
  }

  getStaleSockets(timeoutMs: number): string[] {
    this.logger.debug(`getStaleSockets start timeoutMs=${timeoutMs}`);
    const now = Date.now();
    const stale: string[] = [];

    for (const [socketId, state] of this.sockets) {
      if (!state.lastPing) continue;
      const age = now - state.lastPing;
      if (age > timeoutMs) {
        this.logger.debug(
          `getStaleSockets found socketId=${socketId} lastPingAge=${age}`,
        );
        stale.push(socketId);
      }
    }

    this.logger.debug(`getStaleSockets success staleCount=${stale.length}`);
    return stale;
  }

  private createSocketState(socketId: string): SocketState {
    const state: SocketState = { rooms: new Set() };
    this.sockets.set(socketId, state);
    return state;
  }
}
