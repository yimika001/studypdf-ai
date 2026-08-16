import { aiProvider } from "../../infrastructure/ai/index.js";
import { logger } from "../../config/logger.js";
import { AIOrchestrationService } from "./ai-orchestration.service.js";

export const aiOrchestrationService = new AIOrchestrationService(aiProvider, logger);
