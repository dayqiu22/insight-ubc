import fs from "fs/promises";
import { expect } from "chai";
import {
	COURSE_OFFERINGS_KIND,
	DATASET_COMPLETE_MESSAGE,
	DATASET_PROCESSING_MESSAGE,
} from "../../src/helpers/reqResConstsHelpers";
import { Datasets, type DatasetJob, zeroCourseOfferingsDatasetStats } from "../../src/models/datasets";

const datadir = "./data" as const;

const createDatasetJob = (id: string): DatasetJob => {
	return {
		id,
		status: "processing",
		kind: COURSE_OFFERINGS_KIND,
		stats: zeroCourseOfferingsDatasetStats(),
		message: DATASET_PROCESSING_MESSAGE,
	};
};

describe("Datasets model", function () {
	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("serializes concurrent writes without losing dataset jobs", async () => {
		const datasets = new Datasets();
		const jobs = Array.from({ length: 25 }, (_, index) => createDatasetJob(`upload_test_${index + 1}`));

		await Promise.all(jobs.map(async (job) => datasets.createDatasetJob(job)));

		await Promise.all(
			jobs.map(async (job) => {
				await datasets.upsertDatasetJob({
					...job,
					status: "completed",
					message: DATASET_COMPLETE_MESSAGE,
				});
			})
		);

		const storedJobs = await Promise.all(jobs.map(async (job) => datasets.getDatasetJobById(job.id)));
		expect(storedJobs).to.have.length(jobs.length);
		storedJobs.forEach((storedJob, index) => {
			expect(storedJob).to.deep.equal({
				...jobs[index],
				status: "completed",
				message: DATASET_COMPLETE_MESSAGE,
			});
		});
	});
});
