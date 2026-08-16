import { createApp } from "./app.js";
import { config } from "./config/index.js";
import { logger } from "./config/logger.js";
import { cleanupService } from "./infrastructure/cleanup/index.js";

const app = createApp();

cleanupService.startScheduler(config.CLEANUP_INTERVAL_MS);

app.listen(Number(config.PORT), () => {
  logger.info(`Server running on port ${config.PORT}`);
});
