import { Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  AddMembersBody,
  ConversationDto,
  CreateDirectBody,
  CreateGroupBody,
  MessageDto,
  MessagesQuery,
  SetMemberRoleBody,
  UpdateConversationBody,
} from '@messenger/shared';
import { z } from 'zod';
import { Org, type OrgContext, UseOrg } from '../auth/org-context.js';
import { ApiZodBody, ApiZodOk, ApiZodQuery, ZBody, ZQuery } from '../common/zod.js';
import { ConversationsService } from './conversations.service.js';
import { MessagesService } from './messages.service.js';

@ApiTags('conversations')
@Controller('conversations')
@UseOrg()
export class ConversationsController {
  constructor(
    private readonly convs: ConversationsService,
    private readonly messages: MessagesService,
  ) {}

  @Get()
  @ApiZodOk(z.array(ConversationDto))
  list(@Org() org: OrgContext) {
    return this.convs.listForUser(org);
  }

  @Get(':id')
  @ApiZodOk(ConversationDto)
  get(@Org() org: OrgContext, @Param('id') id: string) {
    return this.convs.getDto(org, id);
  }

  /** Opens (or returns the existing) 1:1 conversation with another org member. */
  @Post('direct')
  @ApiZodBody(CreateDirectBody)
  @ApiZodOk(ConversationDto)
  createDirect(@Org() org: OrgContext, @ZBody(CreateDirectBody) body: z.infer<typeof CreateDirectBody>) {
    return this.convs.createDirect(org, body.userId);
  }

  @Post('groups')
  @ApiZodBody(CreateGroupBody)
  @ApiZodOk(ConversationDto)
  createGroup(@Org() org: OrgContext, @ZBody(CreateGroupBody) body: z.infer<typeof CreateGroupBody>) {
    return this.convs.createGroup(org, body);
  }

  @Patch(':id')
  @ApiZodBody(UpdateConversationBody)
  @ApiZodOk(ConversationDto)
  update(
    @Org() org: OrgContext,
    @Param('id') id: string,
    @ZBody(UpdateConversationBody) body: z.infer<typeof UpdateConversationBody>,
  ) {
    return this.convs.update(org, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Org() org: OrgContext, @Param('id') id: string) {
    await this.convs.remove(org, id);
  }

  @Post(':id/members')
  @ApiZodBody(AddMembersBody)
  @ApiZodOk(ConversationDto)
  addMembers(@Org() org: OrgContext, @Param('id') id: string, @ZBody(AddMembersBody) body: z.infer<typeof AddMembersBody>) {
    return this.convs.addMembers(org, id, body.userIds);
  }

  /** Removes a member; removing yourself means leaving the conversation. */
  @Delete(':id/members/:userId')
  @HttpCode(204)
  async removeMember(@Org() org: OrgContext, @Param('id') id: string, @Param('userId') userId: string) {
    await this.convs.removeMember(org, id, userId);
  }

  @Put(':id/members/:userId/role')
  @ApiZodBody(SetMemberRoleBody)
  @ApiZodOk(ConversationDto)
  setRole(
    @Org() org: OrgContext,
    @Param('id') id: string,
    @Param('userId') userId: string,
    @ZBody(SetMemberRoleBody) body: z.infer<typeof SetMemberRoleBody>,
  ) {
    return this.convs.setRole(org, id, userId, body.role);
  }

  /**
   * Message history. `beforeSeq` pages backwards; `updatedSince` returns messages created,
   * edited or deleted after a timestamp (incremental sync after reconnect).
   */
  @Get(':id/messages')
  @ApiZodQuery(MessagesQuery)
  @ApiZodOk(z.array(MessageDto))
  history(@Org() org: OrgContext, @Param('id') id: string, @ZQuery(MessagesQuery) q: z.infer<typeof MessagesQuery>) {
    return this.messages.history(org, id, q);
  }
}
