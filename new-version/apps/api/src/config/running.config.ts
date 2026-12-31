import { readRunningSettings } from "@/shared/running/running-settings.js";

/** How the app behaves with too much load, and while it stops. */
export const runningSettings = readRunningSettings(process.env);
