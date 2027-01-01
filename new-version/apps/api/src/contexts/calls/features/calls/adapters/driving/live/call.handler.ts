import { Injectable, type OnModuleInit } from "@nestjs/common";
import {
  CallClientMessages,
  type ClientLimit,
} from "../../../../../shared/client-messages.js";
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

const limited = (
  name: string,
  count: number,
  seconds: number,
): ClientLimit => ({
  name,
  count,
  seconds,
});

/** What apps send about calls over the live connection, with the limits of `contracts/asyncapi.yaml`. */
@Injectable()
export class CallHandler implements OnModuleInit {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly messages: CallClientMessages,
    private readonly starter: CallStarter,
    private readonly signals: CallSignals,
    private readonly participation: CallParticipation,
    private readonly leavers: CallLeavers,
  ) {}

  onModuleInit(): void {
    this.messages.on(
      {
        type: "CALL_START",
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
    this.messages.whenLost(async (organizationId, connectionId) =>
      this.leavers.connectionLost(organizationId, connectionId),
    );
  }

  private hearSignals(): void {
    this.messages.on(
      {
        type: "CALL_OFFER",
        needs,
        body: CallOfferMessage,
        limit: limited("CALL_OFFER", 10, 60),
      },
      async ({ callId, offer }, source) => {
        await this.signals.offer(source, callId, offer);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: "CALL_ANSWER",
        needs,
        body: CallAnswerMessage,
        limit: limited("CALL_ANSWER", 20, 60),
      },
      async ({ callId, answer }, source) => {
        await this.signals.answer(source, callId, answer);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: "ICE_CANDIDATE_SEND",
        needs,
        body: IceCandidateSendMessage,
        limit: limited("ICE_CANDIDATE_SEND", 200, 10),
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
        type: "CALL_REJECT",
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
        type: "CALL_HANG_UP",
        needs,
        body: CallMessage,
        limit: limited("CALL_HANG_UP", 30, 60),
      },
      async ({ callId }, { caller }) => {
        await this.participation.hangUp(caller, callId);
        return undefined;
      },
    );
    this.messages.on(
      {
        type: "SCREEN_SHARING_SEND",
        needs,
        body: ScreenSharingSendMessage,
        limit: limited("SCREEN_SHARING_SEND", 30, 10),
      },
      async ({ callId, active }, { caller }) => {
        await this.participation.shareScreen(caller, callId, active);
        return undefined;
      },
    );
  }
}
