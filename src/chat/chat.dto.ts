import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class ChatIdentityDto {
  @IsString()
  @MinLength(1)
  userId!: string;

  @IsString()
  @MinLength(1)
  username!: string;
}

export class ChatRoomDto {
  @IsString()
  @MinLength(1)
  roomId!: string;
}

export class ChatBroadcastDto extends ChatRoomDto {
  @IsString()
  @IsNotEmpty()
  msg!: string;
}

export class ChatPingDto {
  @Type(() => Number)
  @IsInt()
  timestamp!: number;
}
