export const REDIS = Symbol('REDIS');
export const AUTH = Symbol('AUTH');
export const MONGO_CLIENT = Symbol('MONGO_CLIENT');

export const QUEUES = {
  push: 'push',
  mail: 'mail',
  maintenance: 'maintenance',
  calls: 'calls',
  /** recording notice emails/pushes, finalize-recording, recording-failed */
  recordings: 'recordings',
} as const;

/** Redis stream shared by the Socket.IO adapter and the cluster emitter. */
export const SOCKET_STREAM = 'messenger:socket.io';
