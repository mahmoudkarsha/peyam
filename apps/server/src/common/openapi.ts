import { DocumentBuilder } from '@nestjs/swagger';

export function buildOpenApiConfig() {
  return new DocumentBuilder()
    .setTitle('Messenger API')
    .setDescription(
      'REST API of Messenger. Authentication endpoints live under /api/auth (Better Auth). ' +
        'Web clients use session cookies; mobile clients send `Authorization: Bearer <token>`.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addCookieAuth('messenger.session_token')
    .build();
}
