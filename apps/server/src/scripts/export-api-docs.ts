/**
 * Writes the language-neutral API contract used by non-TS clients (Flutter):
 *   docs/api/openapi.json   REST (from controllers + zod schemas)
 *   docs/api/asyncapi.json  Socket.IO events (from @messenger/shared zod schemas)
 *
 *   npm run api-docs -w @messenger/server     (needs the dev infrastructure running)
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import * as shared from '@messenger/shared';
import { AppModule } from '../app.module.js';
import { loadEnv } from '../config/env.js';
import { loadDotenv } from '../config/load-dotenv.js';
import { buildOpenApiConfig } from '../common/openapi.js';

const OUT = resolve(process.cwd(), '../../docs/api');

const schema = (s: z.ZodType) => z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' });

/** Server → client payloads that are plain TS interfaces in shared are described here. */
const serverPayloads: Record<string, unknown> = {
  'message:new': schema(shared.MessageDto),
  'message:updated': schema(shared.MessageDto),
  'receipt:update': {
    type: 'object',
    required: ['conversationId', 'userId', 'deliveredSeq', 'readSeq'],
    properties: { conversationId: { type: 'string' }, userId: { type: 'string' }, deliveredSeq: { type: 'integer' }, readSeq: { type: 'integer' } },
  },
  'conversation:upsert': schema(shared.ConversationDto),
  'conversation:removed': { type: 'object', properties: { conversationId: { type: 'string' } } },
  typing: { type: 'object', properties: { conversationId: { type: 'string' }, userId: { type: 'string' }, typing: { type: 'boolean' } } },
  poke: { type: 'object', properties: { conversationId: { type: 'string' }, fromUserId: { type: 'string' } } },
  presence: { type: 'object', properties: { userId: { type: 'string' }, online: { type: 'boolean' }, lastSeen: { type: ['string', 'null'] } } },
  'call:incoming': {
    type: 'object',
    description: 'A ring. SFU rings (mode "sfu", empty sdp) only reach sockets that sent auth.callProtocol >= 2.',
    required: ['callId', 'conversationId', 'fromUserId', 'video', 'sdp'],
    properties: {
      callId: { type: 'string' },
      conversationId: { type: 'string' },
      fromUserId: { type: 'string' },
      video: { type: 'boolean' },
      sdp: { type: 'string', description: 'P2P offer; empty for SFU calls' },
      mode: { enum: ['p2p', 'sfu'], description: 'absent = p2p' },
      recorded: { type: 'boolean' },
    },
  },
  'call:ringing': { type: 'object', properties: { callId: { type: 'string' } } },
  'call:answered': { type: 'object', properties: { callId: { type: 'string' }, sdp: { type: 'string' } } },
  'call:ice': schema(shared.CallIcePayload),
  'call:ended': {
    type: 'object',
    description:
      'With conversationId (sent to the conversation room): the SFU call is over for everyone (drop the Join banner). ' +
      'Without it (sent to one user): that user stopped ringing or left (answered-elsewhere, rejected, timeout, removed), or a P2P call ended.',
    required: ['callId', 'reason'],
    properties: {
      callId: { type: 'string' },
      reason: { enum: ['ended', 'rejected', 'busy', 'timeout', 'answered-elsewhere', 'failed', 'ended-by-host', 'removed'] },
      conversationId: { type: 'string' },
    },
  },
  'call:started': {
    type: 'object',
    description: 'An SFU call started in a group (conversation room): show the Join banner.',
    required: ['callId', 'conversationId', 'startedBy', 'video', 'recorded'],
    properties: { callId: { type: 'string' }, conversationId: { type: 'string' }, startedBy: { type: 'string' }, video: { type: 'boolean' }, recorded: { type: 'boolean' } },
  },
  'call:participants': {
    type: 'object',
    description: 'Who is connected to an SFU call (conversation room), from LiveKit webhooks.',
    required: ['callId', 'conversationId', 'participantIds'],
    properties: { callId: { type: 'string' }, conversationId: { type: 'string' }, participantIds: { type: 'array', items: { type: 'string' } } },
  },
  'call:recording': {
    type: 'object',
    description: 'The recorder started (active: true) or stopped/failed (active: false). Show the indicator while active.',
    required: ['callId', 'active'],
    properties: { callId: { type: 'string' }, active: { type: 'boolean' } },
  },
  'call:screen': {
    type: 'object',
    description: 'Someone started/stopped sharing their screen (SFU: conversation room, one sharer at a time; P2P: relayed to the peer).',
    required: ['callId', 'userId', 'active'],
    properties: { callId: { type: 'string' }, userId: { type: 'string' }, active: { type: 'boolean' } },
  },
  'call:recording-failed': {
    type: 'object',
    description: "Sent to the org owners' devices when a call could not be recorded.",
    required: ['callId', 'conversationId'],
    properties: { callId: { type: 'string' }, conversationId: { type: 'string' } },
  },
  'org:recording-notice': {
    ...schema(shared.RecordingNotice),
    description: 'Call recording was turned on/off in the org (org room). Show the notice; acknowledge with POST /api/me/recording-notice/ack.',
  },
  'session:force-logout': { type: 'object', properties: { reason: { enum: ['single-device', 'revoked', 'banned', 'org-suspended', 'admin'] } } },
  'org:settings': { type: 'object', properties: { orgId: { type: 'string' } } },
};

/** Ack with a typed `data` (failure: { ok: false, error, code?, callId? }). */
function ack(data: z.ZodType) {
  return {
    oneOf: [
      { type: 'object', properties: { ok: { const: true }, data: schema(data) }, required: ['ok', 'data'] },
      {
        type: 'object',
        properties: { ok: { const: false }, error: { type: 'string' }, code: { type: 'string' }, callId: { type: 'string' } },
        required: ['ok', 'error'],
      },
    ],
  };
}

const clientPayloads: Record<string, { schema: z.ZodType; ack?: unknown }> = {
  'message:send': { schema: shared.SendMessagePayload, ack: schema(shared.SendMessageAck) },
  'message:delete': { schema: shared.DeleteMessagePayload, ack: true },
  'message:edit': { schema: shared.EditMessagePayload, ack: true },
  'receipt:delivered': { schema: shared.ReceiptPayload },
  'receipt:read': { schema: shared.ReceiptPayload },
  typing: { schema: shared.TypingPayload },
  poke: { schema: shared.PokePayload, ack: true },
  'presence:query': { schema: shared.PresenceQueryPayload, ack: true },
  'call:invite': { schema: shared.CallInvitePayload, ack: true },
  'call:answer': { schema: shared.CallAnswerPayload, ack: true },
  'call:reject': { schema: shared.CallIdPayload },
  'call:end': { schema: shared.CallIdPayload },
  'call:ice': { schema: shared.CallIcePayload },
  'call:start': { schema: shared.CallStartPayload, ack: ack(shared.CallJoinResponse) },
  'call:join': { schema: shared.CallIdPayload, ack: ack(shared.CallJoinResponse) },
  'call:screen': { schema: shared.CallScreenPayload, ack: true },
  'call:mute': { schema: shared.CallMutePayload, ack: true },
  'call:remove': { schema: shared.CallRemovePayload, ack: true },
  'call:end-all': { schema: shared.CallIdPayload, ack: true },
};

function asyncApi() {
  const ackSchema = {
    oneOf: [
      { type: 'object', properties: { ok: { const: true }, data: {} }, required: ['ok'] },
      { type: 'object', properties: { ok: { const: false }, error: { type: 'string' }, code: { type: 'string' } }, required: ['ok', 'error'] },
    ],
  };
  const channels: Record<string, unknown> = {};
  const operations: Record<string, unknown> = {};
  for (const [event, payload] of Object.entries(serverPayloads)) {
    const id = `server_${event.replace(/[:]/g, '_')}`;
    channels[id] = { address: event, messages: { [id]: { name: event, payload } } };
    operations[`receive_${id}`] = { action: 'receive', channel: { $ref: `#/channels/${id}` }, summary: `Server emits "${event}"` };
  }
  for (const [event, def] of Object.entries(clientPayloads)) {
    const id = `client_${event.replace(/[:]/g, '_')}`;
    channels[id] = { address: event, messages: { [id]: { name: event, payload: schema(def.schema) } } };
    operations[`send_${id}`] = {
      action: 'send',
      channel: { $ref: `#/channels/${id}` },
      summary: `Client emits "${event}"${def.ack ? ' with an acknowledgement callback' : ''}`,
      ...(def.ack ? { reply: { address: { location: '$message.payload#/ack' }, channel: { $ref: `#/channels/${id}` }, 'x-ack-schema': def.ack === true ? ackSchema : def.ack } } : {}),
    };
  }
  return {
    asyncapi: '3.0.0',
    info: {
      title: 'Messenger realtime API',
      version: '1.0.0',
      description:
        'Socket.IO v4 at path /socket.io. Authenticate the handshake with the session cookie (web) ' +
        'or `auth: { token: "<bearer token>" }` (mobile). Rooms are joined by the server; identity ' +
        'is never sent by clients. Acknowledgements return `{ ok: true, data? }` or `{ ok: false, error, code? }`. ' +
        'Clients that support SFU calls and P2P screen sharing send `auth: { callProtocol: 2 }` in the handshake; ' +
        'others are treated as P2P-only (protocol 1) and get CLIENT_UPGRADE_REQUIRED where an SFU call is needed. ' +
        'Calls start with call:start (the server picks p2p or sfu); for p2p the client continues with call:invite.',
    },
    servers: { production: { host: 'messenger.example.com', protocol: 'wss', pathname: '/socket.io' } },
    channels,
    operations,
  };
}

async function main() {
  loadDotenv();
  const env = loadEnv();
  const app = await NestFactory.create(AppModule.forRoot(env), { logger: ['error'], bodyParser: false });
  app.setGlobalPrefix('api');
  const doc = SwaggerModule.createDocument(app, buildOpenApiConfig());
  mkdirSync(OUT, { recursive: true });
  writeFileSync(resolve(OUT, 'openapi.json'), JSON.stringify(doc, null, 2) + '\n');
  writeFileSync(resolve(OUT, 'asyncapi.json'), JSON.stringify(asyncApi(), null, 2) + '\n');
  await app.close();
  console.log(`Wrote ${OUT}/openapi.json and asyncapi.json`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
