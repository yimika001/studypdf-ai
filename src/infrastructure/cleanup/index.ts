import { tempStorage } from "../storage/tempStorage.js";
import { sessionRepository } from "../../application/session/sessionRepository.js";
import { CleanupService } from "./cleanupService.js";

export const cleanupService = new CleanupService(tempStorage, sessionRepository);
