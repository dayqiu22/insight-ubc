import fs from "fs/promises";
import path from "path";
import { COURSE_OFFERINGS_KIND, DATASET_PROCESSING_MESSAGE, FACILITIES_KIND } from "../helpers/reqResConstsHelpers";

export type DatasetStatus = "processing" | "completed" | "failed";
export type DatasetKind = typeof COURSE_OFFERINGS_KIND | typeof FACILITIES_KIND;

export interface CourseOfferingsDatasetStats {
	files_total: number;
	files_processed: number;
	files_skipped: number;
	courses_seen: number;
	courses_added: number;
	courses_modified: number;
	sections_seen: number;
	sections_added: number;
	sections_modified: number;
}

export interface FacilitiesDatasetStats {
	buildings_added: number;
	buildings_modified: number;
	rooms_added: number;
	rooms_modified: number;
}

export type DatasetStats = CourseOfferingsDatasetStats | FacilitiesDatasetStats;

interface BaseDatasetJob {
	id: string;
	status: DatasetStatus;
	message: string;
}

export interface CourseOfferingsDatasetJob extends BaseDatasetJob {
	kind: typeof COURSE_OFFERINGS_KIND;
	stats: CourseOfferingsDatasetStats;
}

export interface FacilitiesDatasetJob extends BaseDatasetJob {
	kind: typeof FACILITIES_KIND;
	stats: FacilitiesDatasetStats;
}

export type DatasetJob = CourseOfferingsDatasetJob | FacilitiesDatasetJob;

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "datasets.json");
const MAX_ID_GENERATION_ATTEMPTS = 1000;

export const zeroCourseOfferingsDatasetStats = (): CourseOfferingsDatasetStats => {
	return {
		files_total: 0,
		files_processed: 0,
		files_skipped: 0,
		courses_seen: 0,
		courses_added: 0,
		courses_modified: 0,
		sections_seen: 0,
		sections_added: 0,
		sections_modified: 0,
	};
};

export const zeroFacilitiesDatasetStats = (): FacilitiesDatasetStats => {
	return {
		buildings_added: 0,
		buildings_modified: 0,
		rooms_added: 0,
		rooms_modified: 0,
	};
};

export const zeroDatasetStats = (): CourseOfferingsDatasetStats => {
	return zeroCourseOfferingsDatasetStats();
};

export const zeroDatasetStatsForKind = (kind: DatasetKind): DatasetStats => {
	if (kind === FACILITIES_KIND) {
		return zeroFacilitiesDatasetStats();
	}
	return zeroCourseOfferingsDatasetStats();
};

export const createProcessingDatasetJob = (id: string, kind: DatasetKind = COURSE_OFFERINGS_KIND): DatasetJob => {
	if (kind === FACILITIES_KIND) {
		return {
			id,
			status: "processing",
			kind,
			stats: zeroFacilitiesDatasetStats(),
			message: DATASET_PROCESSING_MESSAGE,
		};
	}

	return {
		id,
		status: "processing",
		kind,
		stats: zeroCourseOfferingsDatasetStats(),
		message: DATASET_PROCESSING_MESSAGE,
	};
};

export class Datasets {
	private static writeQueue: Promise<void> = Promise.resolve();
	private static temporaryWriteSequence = 0;
	private static datasetIdSequence = 0;

	private async withWriteLock<Type>(operation: () => Promise<Type>): Promise<Type> {
		let result!: Type;
		const queuedOperation = Datasets.writeQueue.then(async () => {
			result = await operation();
		});
		Datasets.writeQueue = queuedOperation.then(
			() => undefined,
			() => undefined
		);
		await queuedOperation;
		return result;
	}

	private async waitForPendingWrites(): Promise<void> {
		await Datasets.writeQueue;
	}

	private createDatasetJobId(datasetJobs: DatasetJob[]): string {
		const existingIds = new Set(datasetJobs.map((job) => job.id));
		const now = Date.now();
		for (let index = 0; index < MAX_ID_GENERATION_ATTEMPTS; index += 1) {
			const candidate = `upload_${now}_${Datasets.datasetIdSequence + index + 1}`;
			if (!existingIds.has(candidate)) {
				Datasets.datasetIdSequence += index + 1;
				return candidate;
			}
		}

		throw new Error("Unable to generate unique dataset id");
	}

	private async loadDatasetJobs(): Promise<DatasetJob[]> {
		try {
			const data = await fs.readFile(DATA_FILE, "utf-8");
			return JSON.parse(data) as DatasetJob[];
		} catch {
			return [];
		}
	}

	private async writeDatasetJobs(datasetJobs: DatasetJob[]): Promise<void> {
		const dir = path.dirname(DATA_FILE);
		try {
			await fs.access(dir, fs.constants.F_OK);
		} catch {
			await fs.mkdir(dir, { recursive: true });
		}

		Datasets.temporaryWriteSequence += 1;
		const temporaryFile = `${DATA_FILE}.${process.pid}.${Date.now()}.${Datasets.temporaryWriteSequence}.tmp`;
		await fs.writeFile(temporaryFile, JSON.stringify(datasetJobs, null, 2));
		await fs.rename(temporaryFile, DATA_FILE);
	}

	public async createDatasetJob(datasetJob: DatasetJob): Promise<void> {
		await this.withWriteLock(async () => {
			const datasetJobs = await this.loadDatasetJobs();
			datasetJobs.push(datasetJob);
			await this.writeDatasetJobs(datasetJobs);
		});
	}

	public async reserveProcessingDatasetJob(kind: DatasetKind): Promise<DatasetJob> {
		return this.withWriteLock(async () => {
			const datasetJobs = await this.loadDatasetJobs();
			const datasetJob = createProcessingDatasetJob(this.createDatasetJobId(datasetJobs), kind);
			datasetJobs.push(datasetJob);
			await this.writeDatasetJobs(datasetJobs);
			return datasetJob;
		});
	}

	public async getDatasetJobById(id: string): Promise<DatasetJob | null> {
		await this.waitForPendingWrites();
		const datasetJobs = await this.loadDatasetJobs();
		const datasetJob = datasetJobs.find((job) => job.id === id);
		return datasetJob ?? null;
	}

	public async upsertDatasetJob(datasetJob: DatasetJob): Promise<void> {
		await this.withWriteLock(async () => {
			const datasetJobs = await this.loadDatasetJobs();
			const jobIndex = datasetJobs.findIndex((job) => job.id === datasetJob.id);
			if (jobIndex === -1) {
				datasetJobs.push(datasetJob);
			} else {
				datasetJobs[jobIndex] = datasetJob;
			}
			await this.writeDatasetJobs(datasetJobs);
		});
	}
}
