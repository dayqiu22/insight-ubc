import { Router } from "express";
import { postSearch } from "../controllers/searchController";
import { validateSearchBody } from "../middleware/requestValidation";

const router = Router();

router.post("/search", validateSearchBody, postSearch);

export default router;
