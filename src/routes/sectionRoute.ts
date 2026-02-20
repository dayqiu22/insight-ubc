import { Router } from "express";
import { getAllSections, getSectionById, putSection, deleteSection } from "../controllers/sectionController";
import { courseExists, validateSectionBody } from "../middleware/requestValidation";

const router = Router({ mergeParams: true });

// Middleware to check if parent course exists
router.use(courseExists);

router.get(`/`, getAllSections);
router.get(`/:section`, getSectionById);
// Middleware to validate section body for PUT
router.put(`/:section`, validateSectionBody, putSection);
router.delete(`/:section`, deleteSection);

export default router;
