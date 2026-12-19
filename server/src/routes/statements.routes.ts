import { Router } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { badRequest } from '../lib/errors.js';
import {
  confirmStatement,
  deleteStatement,
  getStatement,
  listCategories,
  listStatements,
  updateTransaction,
  updateTransactionSchema,
  uploadStatement,
} from '../controllers/statements.controller.js';

/** PDFs only, read in memory and never written to disk. */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 4 },
  fileFilter: (_req, file, cb) => {
    const pdf = file.mimetype === 'application/pdf' || file.mimetype === 'application/octet-stream' || /\.pdf$/i.test(file.originalname);
    if (pdf) cb(null, true);
    else cb(badRequest("That file isn't a PDF. Please choose the PDF statement from your bank."));
  },
});

const uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: { code: 'rate_limited', message: "That's a lot of uploads. Give it a few minutes and try again." } });
  },
});

export const statementsRouter = Router();
statementsRouter.get('/categories', requireAuth, listCategories);
statementsRouter.get('/statements', requireAuth, listStatements);
statementsRouter.post('/statements', requireAuth, uploadLimiter, upload.single('file'), uploadStatement);
statementsRouter.get('/statements/:id', requireAuth, getStatement);
statementsRouter.patch('/statements/:id/transactions/:txId', requireAuth, validateBody(updateTransactionSchema), updateTransaction);
statementsRouter.post('/statements/:id/confirm', requireAuth, confirmStatement);
statementsRouter.delete('/statements/:id', requireAuth, deleteStatement);
