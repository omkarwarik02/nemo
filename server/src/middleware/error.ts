import type { ErrorRequestHandler, RequestHandler } from 'express';
import { HttpError } from '../lib/errors.js';
import { isProd } from '../config/env.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'not_found', message: `No route for ${req.method} ${req.path}` } });
};

/**
 * Every error leaves the API in one shape:
 * { error: { code, message, fields? } }
 * Unknown errors are logged and hidden behind a generic message.
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, fields: err.fields } });
    return;
  }
  if (err?.name === 'MulterError') {
    const tooBig = err.code === 'LIMIT_FILE_SIZE';
    const message = !tooBig
      ? 'Could not read the upload. Please try again.'
      : err.field === 'file'
        ? 'That PDF is over 10 MB. Try a statement for a shorter period.'
        : 'That recording is too long. Try a shorter answer.';
    res.status(400).json({ error: { code: 'bad_upload', message } });
    return;
  }
  // Malformed JSON body.
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'bad_json', message: 'The request body is not valid JSON.' } });
    return;
  }
  console.error(err);
  res.status(500).json({
    error: { code: 'server_error', message: 'Something went wrong on our side. Please try again.', ...(isProd ? {} : { detail: String(err?.message ?? err) }) },
  });
};
