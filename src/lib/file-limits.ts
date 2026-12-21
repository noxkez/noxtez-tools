// Decimal MB, matching the sizes displayed by the file picker.
// Open media is passed by reference. These limits apply to in-memory jobs
// and browser recovery copies, never to the file picker itself.
export const MAX_FILE_BYTES = 100_000_000;
export const MAX_BATCH_BYTES = 300_000_000;
export const LOCAL_COPY_BYTES = 100_000_000;
export const LOCAL_DRAFT_BYTES = 500_000_000;
