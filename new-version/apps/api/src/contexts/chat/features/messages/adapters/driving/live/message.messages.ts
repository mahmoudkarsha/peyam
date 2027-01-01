import { Type } from "class-transformer";
import { IsBoolean, IsObject, IsUUID, ValidateNested } from "class-validator";
import {
  NewMessageRequest,
  ReceiptRequest,
} from "../../../../../shared/message-forms.js";

/** `POKE_SEND`, and what all others have too. */
export class ConversationMessage {
  @IsUUID()
  conversationId!: string;
}

/** `MESSAGE_SEND` */
export class MessageSendMessage extends ConversationMessage {
  @IsObject()
  @ValidateNested()
  @Type(() => NewMessageRequest)
  message!: NewMessageRequest;
}

/** `RECEIPT_SEND` */
export class ReceiptSendMessage extends ConversationMessage {
  @IsObject()
  @ValidateNested()
  @Type(() => ReceiptRequest)
  receipt!: ReceiptRequest;
}

/** `TYPING_SEND` */
export class TypingSendMessage extends ConversationMessage {
  @IsBoolean()
  typing!: boolean;
}
