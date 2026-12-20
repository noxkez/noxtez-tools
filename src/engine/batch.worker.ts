import { runBatch, type BatchRequest } from "./batch";
self.addEventListener(
  "message",
  async ({ data }: MessageEvent<BatchRequest>) => {
    try {
      const output = await runBatch(data, (done, total) =>
        self.postMessage({ done, total }),
      );
      self.postMessage({ output });
    } catch (e) {
      self.postMessage({
        error: e instanceof Error ? e.message : "Could not process the batch.",
      });
    }
  },
);
