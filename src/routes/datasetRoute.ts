import multer from "multer";
import { Router } from "express";
import { getDatasetById, postDataset } from "../controllers/datasetController";
import { DATASETS_PREFIX } from "../helpers/reqResConstsHelpers";
import { validateDatasetUploadBody } from "../middleware/requestValidation";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post(`/${DATASETS_PREFIX}`, upload.single("archive"), validateDatasetUploadBody, postDataset);
router.get(`/${DATASETS_PREFIX}/:id`, getDatasetById);

export default router;
