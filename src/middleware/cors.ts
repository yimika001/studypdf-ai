import cors from "cors";
import { config } from "../config/index.js";

export const corsMiddleware = cors({
  origin: config.CORS_ORIGIN,
  optionsSuccessStatus: 200,
});