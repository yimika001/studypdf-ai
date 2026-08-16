import express from "express";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import { load as loadYaml } from "js-yaml";
import swaggerUi from "swagger-ui-express";
import type { Request, Response, NextFunction } from "express";
import { requestId } from "./middleware/requestId.js";
import { rateLimiter } from "./middleware/rateLimiter.js";
import { corsMiddleware } from "./middleware/cors.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { sessionRouter } from "./api/routes/sessionRoutes.js";
import { config } from "./config/index.js";
import { logger } from "./config/logger.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(corsMiddleware);
  app.use(requestId);
  app.use(rateLimiter);
  app.use(express.json());

  app.get("/health", (req, res) => {
    req.log.info({ stage: "health" }, "Health check passed");
    res.status(200).json({ status: "ok" });
  });

  // Swagger UI: development-only viewer for the existing docs/openapi.yaml.
  // Never mounted in production. Loads the spec file as-is — no OpenAPI
  // content is duplicated in TypeScript.
  if (config.NODE_ENV !== "production") {
    try {
      const openapiPath = path.join(process.cwd(), "docs", "openapi.yaml");
      const openapiDocument = loadYaml(fs.readFileSync(openapiPath, "utf8"));
      app.use(
        "/docs",
        (_req: Request, res: Response, next: NextFunction) => {
          // swagger-ui-express's default page relies on inline
          // scripts/styles, which the global helmet CSP (script-src
          // 'self') blocks. Relax CSP only for this dev-only route; no
          // other route is affected.
          res.removeHeader("Content-Security-Policy");
          next();
        },
        swaggerUi.serve,
        swaggerUi.setup(openapiDocument as object),
      );
    } catch (err) {
      logger.warn({ err }, "Swagger UI not mounted: failed to load docs/openapi.yaml");
    }
  }

  app.use("/v1/sessions", sessionRouter);

  app.use(errorHandler);

  return app;
}