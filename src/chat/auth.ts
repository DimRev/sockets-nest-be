import { ForbiddenException, Logger } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ChatIdentity } from './types';
import { ChatIdentityDto } from './chat.dto';

export function validateHandshakeAuth(auth: unknown): ChatIdentity {
  const logger = new Logger('chat:auth');

  logger.debug(`validateHandshakeAuth start inputType=${typeof auth}`);

  const dto = plainToInstance(ChatIdentityDto, auth);
  const errors = validateSync(dto as object, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  if (errors.length > 0) {
    const messages = errors
      .map((e) => Object.values(e.constraints ?? {}).join(', '))
      .join('; ');
    logger.debug(`validateHandshakeAuth failed messages=${messages}`);
    throw new ForbiddenException(`Forbidden: ${messages}`);
  }

  const identity: ChatIdentity = { userId: dto.userId, username: dto.username };
  logger.debug(
    `validateHandshakeAuth success userId=${identity.userId} username=${identity.username}`,
  );

  return identity;
}
