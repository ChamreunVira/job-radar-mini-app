/** An error that carries the HTTP status code the API should answer with. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export const toErrorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error));
