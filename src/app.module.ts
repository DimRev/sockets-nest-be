import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ChatCronService } from './chat/chat-cron.service';
import { ChatGateway } from './chat/chat.gateway';
import { SocketRegistry } from './chat/socket-registry';

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [AppController],
  providers: [AppService, ChatGateway, SocketRegistry, ChatCronService],
})
export class AppModule {}
