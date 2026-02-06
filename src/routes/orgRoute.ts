import { Router } from "express";
import { getAllOrgs, getOrgById, putOrg, deleteOrg } from "../controllers/orgController";
import { ORGS_PREFIX } from "../helpers/constantsAndHelpers";
import { validateOrgBody } from "../middleware/validation";

const router = Router({ mergeParams: true });
const courseRouter = require("./courseRoute").default;

router.get(`/${ORGS_PREFIX}`, getAllOrgs);
router.get(`/${ORGS_PREFIX}/:org`, getOrgById);
// Middleware to validate org body for PUT
router.put(`/${ORGS_PREFIX}/:org`, validateOrgBody, putOrg);
router.delete(`/${ORGS_PREFIX}/:org`, deleteOrg);

// Nested course routes
router.use(`/${ORGS_PREFIX}/:org/courses`, courseRouter);

export default router;
