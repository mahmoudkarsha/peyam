/// <reference lib="webworker" />
import type { PageMessage } from "../domain/notice";
import {
  onClick,
  onPageMessage,
  onPush,
  onSubscriptionChange,
} from "./push-events";
import { answerFor, dropOldShells, keepShell, type Shell } from "./shell";

// The service worker: notifications, the click on one, and the app's own files. `vite.sw.config.ts` builds it into
// `/sw.js` and puts the files of the build in.

declare const __SHELL_FILES__: readonly string[];
declare const __SHELL_VERSION__: string;

const worker = globalThis as unknown as ServiceWorkerGlobalScope;
const shell: Shell = {
  files: __SHELL_FILES__,
  version: __SHELL_VERSION__,
};

worker.addEventListener("install", (event) => {
  event.waitUntil(keepShell(shell).then(() => worker.skipWaiting()));
});
worker.addEventListener("activate", (event) => {
  event.waitUntil(dropOldShells(shell).then(() => worker.clients.claim()));
});
worker.addEventListener("fetch", (event) => {
  const answer = answerFor(shell, event.request, worker.location.origin);
  if (answer) event.respondWith(answer);
});
worker.addEventListener("push", (event) => {
  event.waitUntil(onPush(worker, event.data));
});
worker.addEventListener("message", (event) => {
  // Only pages of this website can send one.
  event.waitUntil(onPageMessage(worker, event.data as PageMessage | undefined));
});
worker.addEventListener("notificationclick", (event) => {
  event.waitUntil(onClick(worker, event.notification));
});
worker.addEventListener("pushsubscriptionchange", (event) => {
  const { oldSubscription } = event as Event & {
    oldSubscription: PushSubscription | null;
  };
  (event as ExtendableEvent).waitUntil(
    onSubscriptionChange(worker, oldSubscription),
  );
});
