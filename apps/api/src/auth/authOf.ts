import type { FastifyRequest } from "fastify";

/** For handlers behind `requireScope`, which always sets `request.auth`. */
export const authOf = (request: FastifyRequest) => {
  if (!request.auth) throw new Error("Route is missing the requireScope pre-handler");
  return request.auth;
};
