import { useQueryClient } from "@tanstack/react-query";
import * as z from "zod";
import {
  getGetPlatformLimitsQueryKey,
  getGetPlatformSettingsQueryKey,
  useGetPlatformLimits,
  useGetPlatformSettings,
  useUpdatePlatformLimits,
  useUpdatePlatformSettings,
} from "@/shared/http";

export type { PlatformLimit, PlatformSettings } from "@/shared/http";

/** Logging in and signing up for everybody. */
export const useSettings = () => useGetPlatformSettings();

/** Switches logging in or signing up. */
export function useSaveSettings() {
  const queries = useQueryClient();
  return useUpdatePlatformSettings({
    mutation: {
      onSuccess: (settings) => {
        queries.setQueryData(getGetPlatformSettingsQueryKey(), settings);
      },
    },
  });
}

/** The limits against abuse. */
export const useLimits = () => useGetPlatformLimits();

/** Sets a limit, or takes the default again with `null`. */
export function useSaveLimits() {
  const queries = useQueryClient();
  return useUpdatePlatformLimits({
    mutation: {
      onSuccess: (limits) => {
        queries.setQueryData(getGetPlatformLimitsQueryKey(), limits);
      },
    },
  });
}

/** A limit as the form takes it. The API says how low and how high it may be. */
export const limitSchema = z.object({
  addressRequestsPerMinute: z.number().int().min(1),
});
