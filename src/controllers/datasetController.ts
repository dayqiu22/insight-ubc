import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { datasetAcceptedResponse, DATASET_INVALID_ZIP_MESSAGE, notFoundResponse } from "../helpers/reqResConstsHelpers";
import { createProcessingDatasetJob, Datasets } from "../models/datasets";
import { failDatasetUpload, processDatasetUpload } from "../services/upload/processDatasetUpload";

const datasetsModel = new Datasets();

const createDatasetJobId = (): string => {
	return `upload_${randomUUID()}`;
};

const postDataset = async (req: Request, res: Response): Promise<void> => {
	const datasetId = createDatasetJobId();
	const processingJob = createProcessingDatasetJob(datasetId);
	await datasetsModel.createDatasetJob(processingJob);
	res.status(StatusCodes.ACCEPTED).json(datasetAcceptedResponse(datasetId));

	const archiveBuffer = (req.file as Express.Multer.File).buffer;
	void processDatasetUpload(datasetId, archiveBuffer).catch(async (): Promise<void> => {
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
