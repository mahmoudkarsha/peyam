/** One message that is being handled. */
export interface WatchedJob {
  /** The receiver's name: `create-invoice`. */
  name: string;
  id: string;
  /** 1 for the first try. */
  attempt: number;
  sentAt: Date;
  slowAfterSeconds?: number | undefined;
}

/**
 * Looks after the messages while they are handled. `RunningJobs` in `src/shared/running/` does: it measures them, logs
 * slow ones, and takes nothing new while the app is overloaded or stops (PROD-HEAVY-02, PROD-LOAD-03d).
 */
export interface JobWatch {
  run: <Result>(
    job: WatchedJob,
    work: () => Promise<Result>,
  ) => Promise<Result>;
  pauseWithApp: (source: { pause: () => void; resume: () => void }) => void;
}

/** For an app without `src/shared/running/`. */
export const NOT_WATCHED: JobWatch = {
  run: async (_job, work) => work(),
  pauseWithApp: () => undefined,
};
