import { Injectable, type OnModuleInit } from "@nestjs/common";
import { LiveConnections } from "@/shared/live/connections/live-connections.js";
import { LiveMessages } from "@/shared/live/messages/live-messages.js";
import { CallLeavers } from "../../../application/call-leavers.service.js";
import { CALL_LIMITS } from "../../../application/call-limits.js";
import { CallParticipation } from "../../../application/call-participation.service.js";
import { CallSignals } from "../../../application/call-signals.service.js";
import { CallStarter } from "../../../application/call-starter.service.js";
import {
  CallAnswerMessage,
  CallMessage,
  CallOfferMessage,
  CallStartMessage,
  IceCandidateSendMessage,
  ScreenSharingSendMessage,
} from "./call.messages.js";

const needs = "call:create";

/** What apps send about calls over the live connection, with the limits of `contracts/asyncapi.yaml`. */
@Injectable()
export class CallHandler implements OnModuleInit {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly messages: LiveMessages,
    private readonly connections: LiveConnections,
    private readonly starter: CallStarter,
    private readonly signals: CallSignals,
    private readonly participation: CallParticipation,
    private readonly leavers: CallLeavers,
  ) {}

  onModuleInit(): void {
    this.messages.on(
      {
        type: CALL_LIMITS.start.name,
        needs,
        body: CallStartMessage,
        limit: CALL_LIMITS.start,
      },
      async (body, { caller }) => ({
        connection: await this.starter.start(caller, body),
      }),
    );
    this.hearSignals();
    this.hearPeople();
    this.connections.whenEnded(async ({ id, userId, organizationId }) =>
      this.leavers.connectionEnded(organizationId, userId, id),
    );
  }

  private hearSignals(): void {
    this.messages.on(
      {
        type: CALL_LIMITS.offer.name,
        needs,
        body: CallOfferMessage,
        limit: CALL_LIMITS.offer,
      },
      async ({ callId, offer }, source) => {
        await this.signals.offer(source, callId, offer);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: CALL_LIMITS.answer.name,
        needs,
        body: CallAnswerMessage,
        limit: CALL_LIMITS.answer,
      },
      async ({ callId, answer }, source) => {
        await this.signals.answer(source, callId, answer);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: CALL_LIMITS.candidate.name,
        needs,
        body: IceCandidateSendMessage,
        limit: CALL_LIMITS.candidate,
      },
      async ({ callId, candidate }, source) => {
        await this.signals.candidate(source, callId, candidate);
        return undefined;
      },
    );
  }

  private hearPeople(): void {
    this.messages.on(
      {
        type: CALL_LIMITS.reject.name,
        needs,
        body: CallMessage,
        limit: CALL_LIMITS.reject,
      },
      async ({ callId }, { caller }) => {
        await this.participation.reject(caller, callId);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: CALL_LIMITS.hangUp.name,
        needs,
        body: CallMessage,
        limit: CALL_LIMITS.hangUp,
      },
      async ({ callId }, { caller }) => {
        await this.participation.hangUp(caller, callId);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: CALL_LIMITS.shareScreen.name,
        needs,
        body: ScreenSharingSendMessage,
        limit: CALL_LIMITS.shareScreen,
      },
      async ({ callId, active }, { caller }) => {
        await this.participation.shareScreen(caller, callId, active);
        return undefined;
      },
    );
  }
}
