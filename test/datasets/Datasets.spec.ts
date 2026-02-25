import fs from "fs/promises";
import JSZip from "jszip";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";
import {
	COURSE_OFFERINGS_KIND,
	DATASET_ACCEPTED_MESSAGE,
	DATASET_COMPLETE_MESSAGE,
	DATASET_INVALID_ZIP_MESSAGE,
	DATASET_MISSING_COURSES_ROOT_MESSAGE,
	EXPECT_COURSE_OFFERINGS,
	EXPECT_NON_EMPTY_FILE,
	MISSING,
} from "../../src/helpers/reqResConstsHelpers";
import { DatasetJob, zeroDatasetStats } from "../../src/models/datasets";

const {
	OK, // 200
	ACCEPTED, // 202
	NOT_FOUND, // 404
	UNPROCESSABLE_ENTITY, // 422
} = StatusCodes;

const datadir = "./data" as const;
const API_PREFIX = "/api/v1";
const MAX_POLL_ATTEMPTS = 50;
const POLL_DELAY_MS = 25;
const DATASET_ID_PATTERN = /^upload_[0-9]+$/;

const buildZipBuffer = async (files: Array<{ path: string; contents: string }>): Promise<Buffer> => {
	const zip = new JSZip();
	files.forEach((file) => {
		zip.file(file.path, file.contents);
	});
	return zip.generateAsync({ type: "nodebuffer" });
};

const buildValidCourseOfferingsZip = async (): Promise<Buffer> => {
	const resultObject = {
		result: [
			{
				id: 12345,
				Course: "310",
				Title: "Introduction to Software Engineering",
				Professor: "holmes, reid",
				Subject: "CPSC",
				Section: "101",
				Year: 2024,
				Avg: 85.1,
				Pass: 100,
				Fail: 2,
				Audit: 1,
			},
		],
	};

	return buildZipBuffer([{ path: "courses/one.json", contents: JSON.stringify(resultObject) }]);
};

const sleep = async (durationMs: number): Promise<void> => {
	await new Promise((resolve) => setTimeout(resolve, durationMs));
};

const pollDatasetStatus = async (app: Application, datasetId: string, attempt: number): Promise<DatasetJob> => {
	const statusRes = await request(app).get(`${API_PREFIX}/datasets/${datasetId}`);
	expect(statusRes.status).to.equal(OK);
	const datasetJob = statusRes.body as DatasetJob;
	if (datasetJob.status !== "processing") {
		return datasetJob;
	}

	if (attempt >= MAX_POLL_ATTEMPTS - 1) {
		throw new Error(`Timed out waiting for dataset job '${datasetId}' to finish`);
	}

	await sleep(POLL_DELAY_MS);
	return pollDatasetStatus(app, datasetId, attempt + 1);
};

const waitForTerminalDatasetStatus = async (app: Application, datasetId: string): Promise<DatasetJob> => {
	return pollDatasetStatus(app, datasetId, 0);
};

describe("REST API v1 datasets endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("POST /api/v1/datasets with missing fields should return 422 and field errors", async () => {
		const res = await request(app).post(`${API_PREFIX}/datasets`).field("unused", "ignored");
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				kind: MISSING,
				archive: MISSING,
			},
		});
	});

	it("POST /api/v1/datasets with invalid kind should return 422", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const res = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", "invalid_kind")
			.attach("archive", validArchive, "courses.zip");
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				kind: EXPECT_COURSE_OFFERINGS,
			},
		});
	});

	it("POST /api/v1/datasets with empty archive should return 422", async () => {
		const emptyArchive = Buffer.alloc(0);
		const res = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", emptyArchive, "empty.zip");
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				archive: EXPECT_NON_EMPTY_FILE,
			},
		});
	});

	it("POST /api/v1/datasets with valid request should return 202 accepted payload", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const res = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", validArchive, "courses.zip");
		expect(res.status).to.equal(ACCEPTED);
		expect(res.body).to.include({
			status: "processing",
			kind: COURSE_OFFERINGS_KIND,
			message: DATASET_ACCEPTED_MESSAGE,
		});
		expect(res.body.id).to.be.a("string").and.match(DATASET_ID_PATTERN);
		await waitForTerminalDatasetStatus(app, res.body.id);
	});

	it("POST /api/v1/datasets should generate unique ids for sequential uploads", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const firstRes = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", validArchive, "first.zip");
		expect(firstRes.status).to.equal(ACCEPTED);
		expect(firstRes.body.id).to.be.a("string").and.match(DATASET_ID_PATTERN);
		await waitForTerminalDatasetStatus(app, firstRes.body.id);

		const secondRes = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", validArchive, "second.zip");
		expect(secondRes.status).to.equal(ACCEPTED);
		expect(secondRes.body.id).to.be.a("string").and.match(DATASET_ID_PATTERN);
		expect(firstRes.body.id).to.not.equal(secondRes.body.id);
		await waitForTerminalDatasetStatus(app, secondRes.body.id);
	});

	it("GET /api/v1/datasets/{id} for unknown id should return 404", async () => {
		const res = await request(app).get(`${API_PREFIX}/datasets/upload_missing`);
		expect(res.status).to.equal(NOT_FOUND);
		expect(res.body).to.deep.equal({
			error: "Not found",
			message: "no dataset with id 'upload_missing'",
		});
	});

	it("valid zip upload should eventually complete with non-zero stats", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const postRes = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", validArchive, "courses.zip");
		expect(postRes.status).to.equal(ACCEPTED);

		const datasetId = postRes.body.id as string;
		const statusJob = await waitForTerminalDatasetStatus(app, datasetId);
		expect(statusJob).to.deep.equal({
			id: datasetId,
			status: "completed",
			kind: COURSE_OFFERINGS_KIND,
			stats: {
				files_total: 1,
				files_processed: 1,
				files_skipped: 0,
				courses_seen: 1,
				courses_added: 1,
				courses_modified: 0,
				sections_seen: 1,
				sections_added: 1,
				sections_modified: 0,
			},
			message: DATASET_COMPLETE_MESSAGE,
		});
	});

	it("non-zip upload should eventually fail with invalid zip message", async () => {
		const invalidArchive = Buffer.from("this is not a zip");
		const postRes = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", invalidArchive, "invalid.zip");
		expect(postRes.status).to.equal(ACCEPTED);

		const datasetId = postRes.body.id as string;
		const statusJob = await waitForTerminalDatasetStatus(app, datasetId);
		expect(statusJob).to.deep.equal({
			id: datasetId,
			status: "failed",
			kind: COURSE_OFFERINGS_KIND,
			stats: zeroDatasetStats(),
			message: DATASET_INVALID_ZIP_MESSAGE,
		});
	});

	it("zip without courses/ root should eventually fail with missing-root message", async () => {
		const noCoursesRootArchive = await buildZipBuffer([
			{
				path: "other/data.json",
				contents: JSON.stringify({ result: [] }),
			},
		]);
		const postRes = await request(app)
			.post(`${API_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", noCoursesRootArchive, "missing-root.zip");
		expect(postRes.status).to.equal(ACCEPTED);

		const datasetId = postRes.body.id as string;
		const statusJob = await waitForTerminalDatasetStatus(app, datasetId);
		expect(statusJob).to.deep.equal({
			id: datasetId,
			status: "failed",
			kind: COURSE_OFFERINGS_KIND,
			stats: zeroDatasetStats(),
			message: DATASET_MISSING_COURSES_ROOT_MESSAGE,
		});
	});
});
