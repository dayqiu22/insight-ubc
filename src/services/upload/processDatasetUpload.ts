import { COURSE_OFFERINGS_KIND, DATASET_COMPLETE_MESSAGE, FACILITIES_KIND } from "../../helpers/reqResConstsHelpers";
import {
	CourseOfferingsDatasetStats,
	DatasetJob,
	DatasetKind,
	Datasets,
	FacilitiesDatasetStats,
	zeroCourseOfferingsDatasetStats,
	zeroFacilitiesDatasetStats,
} from "../../models/datasets";
import { applyFacilitiesIngest } from "./applyFacilitiesIngest";
import { applyCourseOfferingsIngest } from "./applyCourseOfferingsIngest";
import { parseFacilitiesArchive } from "./parseFacilitiesArchive";
import { parseCourseOfferingsArchive } from "./parseCourseOfferingsArchive";
import { FacilitiesIngestApplyStats } from "./facilitiesTypes";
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

const toCourseOfferingsDatasetStats = (
	parseStats: IngestParseStats,
	applyStats: IngestApplyStats
): CourseOfferingsDatasetStats => {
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

const toFacilitiesDatasetStats = (applyStats: FacilitiesIngestApplyStats): FacilitiesDatasetStats => {
	return {
		buildings_added: applyStats.buildings_added,
		buildings_modified: applyStats.buildings_modified,
		rooms_added: applyStats.rooms_added,
		rooms_modified: applyStats.rooms_modified,
	};
};

const writeDatasetJob = async (datasetsModel: Datasets, datasetJob: DatasetJob): Promise<void> => {
	const existingDatasetJob = await datasetsModel.getDatasetJobById(datasetJob.id);
	if (!existingDatasetJob) {
		return;
	}

	await datasetsModel.upsertDatasetJob(datasetJob);
};

const processCourseOfferingsUpload = async (
	datasetsModel: Datasets,
	id: string,
	archiveBuffer: Buffer
): Promise<void> => {
	const parseResult = await parseCourseOfferingsArchive(archiveBuffer);

	if (!parseResult.ok) {
		const failedStats = toCourseOfferingsDatasetStats(parseResult.stats, zeroIngestApplyStats());
		await writeDatasetJob(datasetsModel, {
			id,
			status: "failed",
			kind: COURSE_OFFERINGS_KIND,
			stats: failedStats,
			message: parseResult.error.message,
		});
		return;
	}

	const applyStats = await applyCourseOfferingsIngest(parseResult.offerings);
	const completedStats = toCourseOfferingsDatasetStats(parseResult.stats, applyStats);
	await writeDatasetJob(datasetsModel, {
		id,
		status: "completed",
		kind: COURSE_OFFERINGS_KIND,
		stats: completedStats,
		message: DATASET_COMPLETE_MESSAGE,
	});
};

const processFacilitiesUpload = async (datasetsModel: Datasets, id: string, archiveBuffer: Buffer): Promise<void> => {
	const parseResult = await parseFacilitiesArchive(archiveBuffer);

	if (!parseResult.ok) {
		await writeDatasetJob(datasetsModel, {
			id,
			status: "failed",
			kind: FACILITIES_KIND,
			stats: zeroFacilitiesDatasetStats(),
			message: parseResult.error.message,
		});
		return;
	}

	const applyStats = await applyFacilitiesIngest(parseResult.buildings);
	await writeDatasetJob(datasetsModel, {
		id,
		status: "completed",
		kind: FACILITIES_KIND,
		stats: toFacilitiesDatasetStats(applyStats),
		message: DATASET_COMPLETE_MESSAGE,
	});
};

export const processDatasetUpload = async (id: string, kind: DatasetKind, archiveBuffer: Buffer): Promise<void> => {
	const datasetsModel = new Datasets();
	if (kind === COURSE_OFFERINGS_KIND) {
		await processCourseOfferingsUpload(datasetsModel, id, archiveBuffer);
		return;
	}

	await processFacilitiesUpload(datasetsModel, id, archiveBuffer);
};

export const failDatasetUpload = async (id: string, errorMessage: string): Promise<void> => {
	const datasetsModel = new Datasets();
	const existingDatasetJob = await datasetsModel.getDatasetJobById(id);
	if (!existingDatasetJob || existingDatasetJob.kind === COURSE_OFFERINGS_KIND) {
		await writeDatasetJob(datasetsModel, {
			id,
			status: "failed",
			kind: COURSE_OFFERINGS_KIND,
			stats: zeroCourseOfferingsDatasetStats(),
			message: errorMessage,
		});
		return;
	}

	await writeDatasetJob(datasetsModel, {
		id,
		status: "failed",
		kind: FACILITIES_KIND,
		stats: zeroFacilitiesDatasetStats(),
		message: errorMessage,
	});
};
