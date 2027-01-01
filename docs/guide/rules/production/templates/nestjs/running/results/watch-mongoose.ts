import type { Connection, Schema } from "mongoose";
import type { LargeResults } from "./large-results.js";

/**
 * Watches the results of every `find` and `aggregate`. It is called before the models are made:
 *
 * ```ts
 * connectionFactory: (connection: Connection) => watchMongoose(connection, results)
 * ```
 *
 * What is read in parts, with a cursor, isn't counted.
 */
export function watchMongoose(connection: Connection, results: LargeResults): Connection {
  connection.plugin((schema: Schema) => {
    const note = (documents: unknown) => {
      if (Array.isArray(documents)) results.watch()(documents.length);
    };
    schema.post("find", note);
    schema.post("aggregate", note);
  });
  return connection;
}
