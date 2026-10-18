import { Module } from '@nestjs/common';
import { CallsCoreModule } from '../calls/calls-core.module.js';
import { ConversationsModule } from '../conversations/conversations.module.js';
import { FilesModule } from '../files/files.module.js';
import { InvitationsController } from './invitations.controller.js';
import { MeController } from './me.controller.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';

@Module({
  imports: [ConversationsModule, FilesModule, CallsCoreModule],
  controllers: [MeController, MembersController, InvitationsController],
  providers: [MembersService],
  exports: [MembersService],
})
export class OrgsModule {}
