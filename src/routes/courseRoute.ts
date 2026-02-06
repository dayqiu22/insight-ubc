import { Router } from "express";
import { getAllCourses, getCourseById, putCourse, deleteCourse } from "../controllers/courseController";
import { SECTIONS_PREFIX } from "../helpers/constantsAndHelpers";
import { organizationExists, validateCourseBody } from "../middleware/validation";

const router = Router({ mergeParams: true });
const sectionRouter = require("./sectionRoute").default;

// Middleware to check if parent organization exists
router.use(organizationExists);

router.get(`/`, getAllCourses);
router.get(`/:course`, getCourseById);
// Middleware to validate course body for PUT
router.put(`/:course`, validateCourseBody, putCourse);
router.delete(`/:course`, deleteCourse);

// Nested section routes
router.use(`/:course/${SECTIONS_PREFIX}`, sectionRouter);

export default router;
