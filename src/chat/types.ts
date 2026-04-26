import { DefaultEventsMap, Socket } from 'socket.io';
import { ChatBroadcastDto, ChatPingDto, ChatRoomDto } from './chat.dto';

export interface ChatIdentity {
  userId: string;
  username: string;
}

export interface ChatBroadcastPayload {
  roomId: string;
  msg: string;
}

export interface ChatPingPayload {
  timestamp: number;
}

export interface ChatPongPayload {
  timestamp: number;
  serverTime: number;
  userId: string;
  username: string;
}

export interface ChatBroadcastOutPayload
  extends ChatBroadcastPayload, Pick<ChatIdentity, 'userId' | 'username'> {}

export type ChatSocketData = {
  identity?: ChatIdentity;
  lastPing?: number;
};

export type ClientToServerEvents = {
  join: (payload: ChatRoomDto) => void;
  leave: (payload: ChatRoomDto) => void;
  broadcast: (payload: ChatBroadcastDto) => void;
  ping: (payload: ChatPingDto) => void;
};

export type ServerToClientEvents = {
  broadcast: (payload: ChatBroadcastOutPayload) => void;
  pong: (payload: ChatPongPayload) => void;
};

export type ChatSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  ChatSocketData
>;
