import { sessionRepository } from "./sessionRepository.js";
import { SessionService } from "./sessionService.js";

export const sessionService = new SessionService(sessionRepository);
