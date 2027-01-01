import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { olderPage } from "../data/history";
import type { useScroll } from "./use-scroll";

/** How far back a quoted message is looked for: 20 pages of 50. */
const FURTHEST_PAGES = 20;
const SHOWN_MS = 1_500;

/** Goes to a quoted message, loads older ones until it is there, and gives it the focus. */
export function useJump(
  conversationId: string,
  { box, leaveEnd }: ReturnType<typeof useScroll>,
) {
  const client = useQueryClient();
  const { t } = useTranslation();
  return useCallback(
    (id: string) => {
      const find = () =>
        box.current?.querySelector<HTMLElement>(`[data-mid="${id}"]`);
      const go = async () => {
        leaveEnd();
        for (let page = 0; !find() && page < FURTHEST_PAGES; page += 1) {
          const history = await olderPage(client, conversationId);
          await new Promise((resolve) => requestAnimationFrame(resolve));
          if (!history?.hasMore) break;
        }
        const target = find();
        if (!target) {
          toast(t("messages.quoteGone"));
          return;
        }
        target.scrollIntoView({ block: "center" });
        target.focus({ preventScroll: true });
        target.dataset["jumped"] = "true";
        setTimeout(() => {
          delete target.dataset["jumped"];
        }, SHOWN_MS);
      };
      void go().catch(() => undefined);
    },
    [box, leaveEnd, client, conversationId, t],
  );
}
