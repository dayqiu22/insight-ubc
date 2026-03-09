import { Router } from "express";
import { getRoomsPaginated, getRoomById, putRoom, deleteRoom } from "../controllers/roomController";
import { buildingExists, validatePaginationParams, validateRoomBody } from "../middleware/requestValidation";

const router = Router({ mergeParams: true });

router.use(buildingExists);

router.get(`/`, validatePaginationParams, getRoomsPaginated);
router.get(`/:room`, getRoomById);
router.put(`/:room`, validateRoomBody, putRoom);
router.delete(`/:room`, deleteRoom);

export default router;
