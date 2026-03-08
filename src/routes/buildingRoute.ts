import { Router } from "express";
import { getBuildingsPaginated, getBuildingById, putBuilding, deleteBuilding } from "../controllers/buildingController";
import { BUILDINGS_PREFIX, ROOMS_PREFIX } from "../helpers/reqResConstsHelpers";
import { validateBuildingBody, validatePaginationParams } from "../middleware/requestValidation";

const router = Router({ mergeParams: true });
const roomRouter = require("./roomRoute").default;

router.get(`/${BUILDINGS_PREFIX}`, validatePaginationParams, getBuildingsPaginated);
router.get(`/${BUILDINGS_PREFIX}/:building`, getBuildingById);
router.put(`/${BUILDINGS_PREFIX}/:building`, validateBuildingBody, putBuilding);
router.delete(`/${BUILDINGS_PREFIX}/:building`, deleteBuilding);

router.use(`/${BUILDINGS_PREFIX}/:building/${ROOMS_PREFIX}`, roomRouter);

export default router;
