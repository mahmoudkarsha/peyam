import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { formResolver } from "@/shared/forms/form-resolver";
import { submitForm } from "@/shared/forms/submit-form";
import {
  type MailSettings,
  type MailValues,
  mailSchema,
  type NewMailSettings,
  reasonOf,
  useSaveMail,
  useTestMail,
} from "../data/mail-queries";
import type { MailReason } from "../domain/mail-failure";

// An empty login is left out: the API takes a server without one, and keeps a stored password.
const toServer = ({
  username,
  password,
  ...server
}: MailValues): NewMailSettings => ({
  ...server,
  ...(username === undefined ? {} : { username }),
  ...(password === undefined ? {} : { password }),
});

const valuesOf = (current: MailSettings["current"]) => ({
  host: current?.host ?? "",
  port: current?.port ?? 587,
  username: current?.username ?? "",
  password: "",
  sender: current?.sender ?? "",
  confirmation: { password: "", code: "" },
});

/** The form of the mail server, which can be stored or only tried. */
export function useMailForm(current: MailSettings["current"]) {
  const { t } = useTranslation();
  const store = useSaveMail();
  const probe = useTestMail();
  const [reason, setReason] = useState<MailReason>();
  const form = useForm({
    resolver: formResolver(mailSchema),
    defaultValues: valuesOf(current),
  });
  const send = (use: (data: NewMailSettings) => Promise<unknown>) =>
    submitForm(
      form,
      async (values) => {
        setReason(undefined);
        try {
          await use(toServer(values));
        } catch (error) {
          setReason(reasonOf(error));
          throw error;
        } finally {
          // A code works once.
          form.resetField("confirmation.code");
        }
      },
      {
        CONFIRMATION_FAILED: "confirmation.password",
        MAIL_HOST_NOT_ALLOWED: "host",
        MAIL_PASSWORD_REQUIRED: "password",
      },
    );
  const save = send(async (data) => {
    await store.mutateAsync({ data });
    form.reset({
      ...form.getValues(),
      password: "",
      confirmation: { password: "", code: "" },
    });
    toast.success(t("mail.saved"));
  });
  const test = send(async (data) => {
    await probe.mutateAsync({ data });
    toast.success(t("mail.tested"));
  });
  return { form, save, test, reason };
}
