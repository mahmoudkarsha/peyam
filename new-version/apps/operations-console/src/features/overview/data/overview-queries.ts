import { useGetPlatformOverview } from "@/shared/http";

export type { PlatformOverview, QueueStats } from "@/shared/http";

/** The numbers of the whole platform. */
export const useOverview = () => useGetPlatformOverview();
