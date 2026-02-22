import { Router } from "express";
import { getSectionsPaginated, getSectionById, putSection, deleteSection } from "../controllers/sectionController";
import { courseExists, validateSectionBody, validatePaginationParams } from "../middleware/requestValidation";

const router = Router({ mergeParams: true });

// Middleware to check if parent course exists
router.use(courseExists);

router.get(`/`, validatePaginationParams, getSectionsPaginated);
router.get(`/:section`, getSectionById);
// Middleware to validate section body for PUT
router.put(`/:section`, validateSectionBody, putSection);
router.delete(`/:section`, deleteSection);

export default router;
