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
    properties: { callId: { type: 'string' }, conversationId: { type: 'string' }, fromUserId: { type: 'string' }, video: { type: 'boolean' }, sdp: { type: 'string' } },
  },
  'call:answered': { type: 'object', properties: { callId: { type: 'string' }, sdp: { type: 'string' } } },
  'call:ice': schema(shared.CallIcePayload),
  'call:ended': {
    type: 'object',
    properties: {
      callId: { type: 'string' },
      reason: { enum: ['ended', 'rejected', 'busy', 'timeout', 'answered-elsewhere', 'failed'] },
    },
  },
  'session:force-logout': { type: 'object', properties: { reason: { enum: ['single-device', 'revoked', 'banned', 'org-suspended', 'admin'] } } },
  'org:settings': { type: 'object', properties: { orgId: { type: 'string' } } },
};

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
        'is never sent by clients. Acknowledgements return `{ ok: true, data? }` or `{ ok: false, error, code? }`.',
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
