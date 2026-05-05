import type { RequestHandler } from "express";
import type { z } from "zod";

type Schema = z.ZodTypeAny;

export function validateBody(schema: Schema): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return next(parsed.error);
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery(schema: Schema): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return next(parsed.error);
    }
    req.query = parsed.data as typeof req.query;
    next();
  };
}
