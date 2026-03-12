import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { datasetAcceptedResponse, DATASET_INVALID_ZIP_MESSAGE, notFoundResponse } from "../helpers/reqResConstsHelpers";
import { createProcessingDatasetJob, DatasetKind, Datasets } from "../models/datasets";
import { failDatasetUpload, processDatasetUpload } from "../services/upload/processDatasetUpload";

const datasetsModel = new Datasets();
const MAX_ID_GENERATION_ATTEMPTS = 1000;
let datasetIdSequence = 0;

const createDatasetJobId = async (): Promise<string> => {
	const now = Date.now();
	const candidates = Array.from({ length: MAX_ID_GENERATION_ATTEMPTS }, (_, index) => {
		return `upload_${now}_${datasetIdSequence + index + 1}`;
	});
	const existingJobs = await Promise.all(
		candidates.map(async (candidate): Promise<ReturnType<typeof datasetsModel.getDatasetJobById>> => {
			return datasetsModel.getDatasetJobById(candidate);
		})
	);
	const availableIndex = existingJobs.findIndex((job) => !job);
	if (availableIndex === -1) {
		throw new Error("Unable to generate unique dataset id");
	}
	datasetIdSequence += availableIndex + 1;
	return candidates[availableIndex];
};

const postDataset = async (req: Request, res: Response): Promise<void> => {
	const kind = req.body.kind as DatasetKind;
	const datasetId = await createDatasetJobId();
	const processingJob = createProcessingDatasetJob(datasetId, kind);
	await datasetsModel.createDatasetJob(processingJob);
	res.status(StatusCodes.ACCEPTED).json(datasetAcceptedResponse(datasetId, kind));

	const archiveBuffer = (req.file as Express.Multer.File).buffer;
	void processDatasetUpload(datasetId, kind, archiveBuffer).catch(async (): Promise<void> => {
		try {
			await failDatasetUpload(datasetId, DATASET_INVALID_ZIP_MESSAGE);
		} catch {
			// Swallow follow-up persistence failures so background processing never crashes the app.
		}
	});
};

const getDatasetById = async (req: Request, res: Response): Promise<void> => {
	const id = req.params.id;
	const datasetJob = await datasetsModel.getDatasetJobById(id);
	if (!datasetJob) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("dataset", id));
		return;
	}
	res.status(StatusCodes.OK).json(datasetJob);
};

export { postDataset, getDatasetById };
