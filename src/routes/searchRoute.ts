import { Router } from "express";
import { postSearch } from "../controllers/searchController";
import { handleSearchError } from "../middleware/searchErrorHandler";
import { validateSearchBody } from "../middleware/searchValidation";

const router = Router();

router.post("/search", validateSearchBody, postSearch);
router.use(handleSearchError);

export default router;
