import type { IncomingMessage, ServerResponse } from 'node:http';

export function createAciloraCdnMiddleware(
  projectRoot: string
): (req: IncomingMessage, res: ServerResponse, next: () => void) => Promise<void>;
