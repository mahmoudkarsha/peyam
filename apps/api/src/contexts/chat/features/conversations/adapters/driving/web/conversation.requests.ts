import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsIn,
  IsUUID,
  ValidateIf,
} from "class-validator";
import { IfGiven, TypedName } from "@/shared/http/request-fields.js";
import type {
  ConversationRole,
  GroupType,
} from "../../../domain/conversation.js";

const MAX_PEOPLE = 1000;
const MAX_NAME = 80;

/** What somebody sends to make a group or a channel. */
export class NewConversationRequest {
  @IsIn(["GROUP", "CHANNEL"])
  type!: GroupType;

  @TypedName(MAX_NAME)
  name!: string;

  @IsArray()
  @ArrayMaxSize(MAX_PEOPLE)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  memberUserIds!: string[];

  @IfGiven()
  @IsUUID()
  pictureFileId?: string;
}

/** What an admin of a conversation changes. */
export class ConversationChangesRequest {
  @IfGiven()
  @TypedName(MAX_NAME)
  name?: string;

  /** `null` removes it. */
  @ValidateIf((_, value: unknown) => value !== undefined && value !== null)
  @IsUUID()
  pictureFileId?: string | null;
}

/** Who is added to a conversation. */
export class NewConversationMembersRequest {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_PEOPLE)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  userIds!: string[];
}

/** What somebody in a conversation is from now on. */
export class ConversationMemberChangesRequest {
  @IsIn(["ADMIN", "MEMBER"])
  role!: ConversationRole;
}
