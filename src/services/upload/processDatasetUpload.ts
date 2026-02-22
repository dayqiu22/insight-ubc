import { DATASET_COMPLETE_MESSAGE } from "../../helpers/reqResConstsHelpers";
import { DatasetJob, DatasetStats, Datasets, zeroDatasetStats } from "../../models/datasets";
import { applyCourseOfferingsIngest } from "./applyCourseOfferingsIngest";
import { parseCourseOfferingsArchive } from "./parseCourseOfferingsArchive";
import { IngestApplyStats, IngestParseStats } from "./types";

const zeroIngestApplyStats = (): IngestApplyStats => {
	return {
		courses_seen: 0,
		courses_added: 0,
		courses_modified: 0,
		sections_seen: 0,
		sections_added: 0,
		sections_modified: 0,
	};
};

const toDatasetStats = (parseStats: IngestParseStats, applyStats: IngestApplyStats): DatasetStats => {
	return {
		files_total: parseStats.filesTotal,
		files_processed: parseStats.filesProcessed,
		files_skipped: parseStats.filesSkipped,
		courses_seen: applyStats.courses_seen,
		courses_added: applyStats.courses_added,
		courses_modified: applyStats.courses_modified,
		sections_seen: applyStats.sections_seen,
		sections_added: applyStats.sections_added,
		sections_modified: applyStats.sections_modified,
	};
};

const updateDatasetJob = async (
	datasetsModel: Datasets,
	id: string,
	updatedFields: Partial<DatasetJob>
): Promise<void> => {
	const existingDatasetJob = await datasetsModel.getDatasetJobById(id);
	if (!existingDatasetJob) {
		return;
	}

	await datasetsModel.upsertDatasetJob({ ...existingDatasetJob, ...updatedFields });
};

export const processDatasetUpload = async (id: string, archiveBuffer: Buffer): Promise<void> => {
	const datasetsModel = new Datasets();
	const parseResult = await parseCourseOfferingsArchive(archiveBuffer);

	if (!parseResult.ok) {
		const failedStats = toDatasetStats(parseResult.stats, zeroIngestApplyStats());
		await updateDatasetJob(datasetsModel, id, {
			status: "failed",
			stats: failedStats,
			message: parseResult.error.message,
		});
		return;
	}

	const applyStats = await applyCourseOfferingsIngest(parseResult.offerings);
	const completedStats = toDatasetStats(parseResult.stats, applyStats);
	await updateDatasetJob(datasetsModel, id, {
		status: "completed",
		stats: completedStats,
		message: DATASET_COMPLETE_MESSAGE,
	});
};

export const failDatasetUpload = async (id: string, errorMessage: string): Promise<void> => {
	const datasetsModel = new Datasets();
	await updateDatasetJob(datasetsModel, id, { status: "failed", stats: zeroDatasetStats(), message: errorMessage });
};
