import { useQueryClient } from "@tanstack/react-query";
import * as z from "zod";
import {
  ApiError,
  getGetMailSettingsQueryKey,
  useGetMailSettings,
  useReplaceMailSettings,
  useResetMailSettings,
  useSendTestEmail,
} from "@/shared/http";
import { type MailReason, reasonIn } from "../domain/mail-failure";

export type { MailSettings, NewMailSettings } from "@/shared/http";

/** The proof that it is the super admin: their password and the code of their authenticator app. */
export const confirmationSchema = z.object({
  password: z.string().min(1).max(128),
  code: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/),
});

/** A mail server as the form takes it. */
export const mailSchema = z.object({
  host: z
    .string()
    .trim()
    .max(253)
    .regex(/^[A-Za-z0-9.:-]+$/),
  port: z.number().int().min(1).max(65_535),
  username: z.string().max(320).optional(),
  password: z.string().max(1000).optional(),
  sender: z.string().trim().min(3).max(320),
  confirmation: confirmationSchema,
});

/** A checked mail server. */
export type MailValues = z.output<typeof mailSchema>;

/** Why the server didn't take the test email, when the refusal says so. */
export const reasonOf = (error: unknown): MailReason | undefined =>
  error instanceof ApiError ? reasonIn(error.problem) : undefined;

/** Where emails go out through. */
export const useMail = () => useGetMailSettings();

function useReload() {
  const queries = useQueryClient();
  return {
    mutation: {
      onSuccess: () =>
        queries.invalidateQueries({ queryKey: getGetMailSettingsQueryKey() }),
    },
  };
}

/** Stores the server. */
export const useSaveMail = () => useReplaceMailSettings(useReload());
/** Sends one email through a server, without storing it. */
export const useTestMail = () => useSendTestEmail();
/** Forgets the server of the console. */
export const useResetMail = () => useResetMailSettings(useReload());
