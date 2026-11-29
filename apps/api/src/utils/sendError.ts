import type { ApiError } from "contracts";
import type { FastifyReply } from "fastify";

export const sendError = (reply: FastifyReply, statusCode: number, body: ApiError) =>
  reply.code(statusCode).send(body);
