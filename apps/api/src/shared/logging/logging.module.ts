import { ConfigService } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { safeError, withSafeText } from "./safe-error.js";

type Settings = ConfigService<
  { LOG_LEVEL: string; OTEL_SERVICE_NAME: string },
  true
>;

const SECRET_FIELDS = [
  "password",
  "token",
  "secret",
  "authorization",
  "cookie",
];

/** JSON lines on stdout, without secrets (OBS-LOG). */
export const loggingModule = LoggerModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: Settings) => {
    const level: string = config.get("LOG_LEVEL", { infer: true });
    const serviceName: string = config.get("OTEL_SERVICE_NAME", {
      infer: true,
    });
    return {
      pinoHttp: {
        autoLogging: false, // OBS-LOG-05b
        quietReqLogger: true, // without it, every line of a request has its headers, with the session cookie
        level,
        messageKey: "message",
        timestamp: () => `,"timestamp":"${new Date().toISOString()}"`,
        base: { "service.name": serviceName },
        formatters: {
          level: (label: string) => ({ level: label.toUpperCase() }),
        },
        redact: {
          paths: SECRET_FIELDS.flatMap((field) => [field, `*.${field}`]),
          censor: "[REDACTED]",
        },
        serializers: { err: safeError }, // OBS-LOG-06d
        wrapSerializers: false, // or safeError gets a copy of the error that isn't an Error any more
        hooks: { logMethod: withSafeText },
      },
    };
  },
});
