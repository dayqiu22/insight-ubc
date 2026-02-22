import { Router } from "express";
import { getCoursesPaginated, getCourseById, putCourse, deleteCourse } from "../controllers/courseController";
import { COURSES_PREFIX, SECTIONS_PREFIX } from "../helpers/reqResConstsHelpers";
import { validateCourseBody, validatePaginationParams } from "../middleware/requestValidation";

const router = Router({ mergeParams: true });
const sectionRouter = require("./sectionRoute").default;

router.get(`/${COURSES_PREFIX}`, validatePaginationParams, getCoursesPaginated);
router.get(`/${COURSES_PREFIX}/:course`, getCourseById);
// Middleware to validate course body for PUT
router.put(`/${COURSES_PREFIX}/:course`, validateCourseBody, putCourse);
router.delete(`/${COURSES_PREFIX}/:course`, deleteCourse);

// Nested section routes
router.use(`/${COURSES_PREFIX}/:course/${SECTIONS_PREFIX}`, sectionRouter);

export default router;
