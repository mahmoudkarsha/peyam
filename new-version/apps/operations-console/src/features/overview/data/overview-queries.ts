import { useGetPlatformOverview } from "@/shared/http";

export type { QueueStats } from "@/shared/http";

/** The numbers of the whole platform. */
export const useOverview = () => useGetPlatformOverview();
