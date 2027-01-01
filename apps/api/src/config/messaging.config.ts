/** Redis for jobs and counters, which must not forget (DATA-MEM-02). The root module needs it before Nest can give settings. */
export const memoryStoreUrl = process.env["MEMORY_STORE_URL"] ?? "";
