import fs from "fs/promises";
import path from "path";
import { COURSE_OFFERINGS_KIND, DATASET_PROCESSING_MESSAGE } from "../helpers/reqResConstsHelpers";

export type DatasetStatus = "processing" | "completed" | "failed";
export type DatasetKind = typeof COURSE_OFFERINGS_KIND;

export interface DatasetStats {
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

export interface DatasetJob {
	id: string;
	status: DatasetStatus;
	kind: DatasetKind;
	stats: DatasetStats;
	message: string;
}

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "datasets.json");

export const zeroDatasetStats = (): DatasetStats => {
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

export const createProcessingDatasetJob = (id: string): DatasetJob => {
	return {
		id,
		status: "processing",
		kind: COURSE_OFFERINGS_KIND,
		stats: zeroDatasetStats(),
		message: DATASET_PROCESSING_MESSAGE,
	};
};

export class Datasets {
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

		const temporaryFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
		await fs.writeFile(temporaryFile, JSON.stringify(datasetJobs, null, 2));
		await fs.rename(temporaryFile, DATA_FILE);
	}

	public async createDatasetJob(datasetJob: DatasetJob): Promise<void> {
		const datasetJobs = await this.loadDatasetJobs();
		datasetJobs.push(datasetJob);
		await this.writeDatasetJobs(datasetJobs);
	}

	public async getDatasetJobById(id: string): Promise<DatasetJob | null> {
		const datasetJobs = await this.loadDatasetJobs();
		const datasetJob = datasetJobs.find((job) => job.id === id);
		return datasetJob ?? null;
	}

	public async upsertDatasetJob(datasetJob: DatasetJob): Promise<void> {
		const datasetJobs = await this.loadDatasetJobs();
		const jobIndex = datasetJobs.findIndex((job) => job.id === datasetJob.id);
		if (jobIndex === -1) {
			datasetJobs.push(datasetJob);
		} else {
			datasetJobs[jobIndex] = datasetJob;
		}
		await this.writeDatasetJobs(datasetJobs);
	}
}
