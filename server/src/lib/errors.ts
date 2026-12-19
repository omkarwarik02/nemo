/**
 * An error the client should see. `message` is written for the user
 * (the app shows it as-is); `fields` maps form fields to their own messages.
 */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) =>
  new HttpError(400, message, 'bad_request', fields);
export const unauthorized = (message = 'Please sign in again.') => new HttpError(401, message, 'unauthorized');
export const notFound = (message = 'Not found.') => new HttpError(404, message, 'not_found');
export const conflict = (message: string, fields?: Record<string, string>) =>
  new HttpError(409, message, 'conflict', fields);
