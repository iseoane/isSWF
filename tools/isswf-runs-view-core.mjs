// No Node imports: the Claude hooks runtime loads this module with only its injected fs.
// Stubs for the RED commit; the behavior arrives in the next commit.
export const userDataDir = () => undefined;
export const runIndexDir = () => undefined;
export const indexEntry = () => undefined;
export const classifyRecord = async () => undefined;
export const readIndexedRuns = async () => [];
export const tailActivity = () => ({});
export const readStreamTail = async () => undefined;
export const runLine = () => '';
