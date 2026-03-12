import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { datasetAcceptedResponse, DATASET_INVALID_ZIP_MESSAGE, notFoundResponse } from "../helpers/reqResConstsHelpers";
import { DatasetKind, Datasets } from "../models/datasets";
import { failDatasetUpload, processDatasetUpload } from "../services/upload/processDatasetUpload";

const datasetsModel = new Datasets();

const postDataset = async (req: Request, res: Response): Promise<void> => {
	const kind = req.body.kind as DatasetKind;
	const processingJob = await datasetsModel.reserveProcessingDatasetJob(kind);
	res.status(StatusCodes.ACCEPTED).json(datasetAcceptedResponse(processingJob.id, processingJob.kind));

	const archiveBuffer = (req.file as Express.Multer.File).buffer;
	void processDatasetUpload(processingJob.id, kind, archiveBuffer).catch(async (): Promise<void> => {
		try {
			await failDatasetUpload(processingJob.id, DATASET_INVALID_ZIP_MESSAGE);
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
