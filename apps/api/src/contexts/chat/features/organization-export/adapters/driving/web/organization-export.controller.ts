import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { Controller, Get, Logger, Res } from "@nestjs/common";
import type { Response } from "express";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import {
  type ExportRecord,
  OrganizationExport,
} from "../../../application/organization-export.service.js";

/** Whoever takes nothing for so long isn't there any more. */
const IDLE_MS = 60_000;

/** The data of the active organization, as a file. */
@Controller("v1/organization-export")
export class OrganizationExportController {
  private readonly logger = new Logger(OrganizationExportController.name);

  constructor(private readonly exports: OrganizationExport) {}

  @Needs("organizationExport:read")
  @Get()
  async get(
    @CurrentMember() caller: MemberCaller,
    @Res() response: Response,
  ): Promise<void> {
    const { organizationId } = caller;
    const records = await this.exports.start(caller);
    const day = new Date().toISOString().slice(0, 10);
    response.status(200).set({
      "Content-Type": "application/x-ndjson",
      "Content-Disposition": `attachment; filename="organization-export-${day}.ndjson"`,
      "Cache-Control": "no-store",
    });
    response.setTimeout(IDLE_MS, () => response.destroy());
    try {
      // It reads on only when the network has taken what was there, and stops when the reader leaves (API-STR-04b and 04c).
      await pipeline(
        Readable.from(linesOf(records), { objectMode: false }),
        response,
      );
    } catch (error) {
      // The connection is cut, and the line END is missing. So nobody takes the file for a whole one.
      const isGone =
        (error as { code?: string }).code === "ERR_STREAM_PREMATURE_CLOSE";
      if (isGone)
        this.logger.log(
          { organizationId },
          "nobody waited for the whole export",
        );
      else if (error instanceof ForbiddenError)
        this.logger.warn(
          { organizationId },
          "an export was stopped: its reader may not have it any more",
        );
      else
        this.logger.error(
          { err: error, organizationId },
          "an export broke off",
        );
    }
  }
}

async function* linesOf(
  records: AsyncGenerator<ExportRecord>,
): AsyncGenerator<string> {
  for await (const record of records) yield `${JSON.stringify(record)}\n`;
}
