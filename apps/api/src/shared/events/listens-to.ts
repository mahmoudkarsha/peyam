import { OnEvent } from "@nestjs/event-emitter";
import type { DomainEvent } from "./event-publisher.js";

/** Calls the method for every event of this class. An error goes back to whoever published, so that nothing fails unseen. */
export const ListensTo = (
  event: abstract new (...values: never[]) => DomainEvent,
): MethodDecorator => OnEvent(event.name, { suppressErrors: false });
