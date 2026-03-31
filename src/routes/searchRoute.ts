import { Router } from "express";
import { postSearch } from "../controllers/searchController";
import { validateSearchBody } from "../middleware/searchValidation";

const router = Router();

router.post("/search", validateSearchBody, postSearch);

export default router;
