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
	DATASET_INDEX_PARSE_ERROR_MESSAGE,
	DATASET_MISSING_BUILDING_TABLE_MESSAGE,
	DATASET_MISSING_INDEX_MESSAGE,
	EXPECT_KIND,
	EXPECT_NON_EMPTY_FILE,
	MISSING,
	FACILITIES_KIND,
} from "../../src/helpers/reqResConstsHelpers";
import { DatasetJob, zeroFacilitiesDatasetStats } from "../../src/models/datasets";
import {
	buildZipBuffer,
	createBuildingIndexRow,
	createBuildingPageHtml,
	createIndexHtml,
	createRoomRow,
} from "../support/facilitiesArchive";
import { installFetchStub, jsonResponse } from "../support/fetchStub";

const { OK, ACCEPTED, NOT_FOUND, UNPROCESSABLE_ENTITY } = StatusCodes;

const datadir = "./data" as const;
const API_V1_PREFIX = "/api/v1";
const API_V2_PREFIX = "/api/v2";
const MAX_POLL_ATTEMPTS = 50;
const POLL_DELAY_MS = 25;
const DATASET_ID_PATTERN = /^upload_\d+_\d+$/;
type SupertestResponse = import("supertest").Response;

const buildValidCourseOfferingsZip = async (): Promise<Buffer> => {
	const zip = new JSZip();
	zip.file(
		"courses/one.json",
		JSON.stringify({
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
		})
	);
	return zip.generateAsync({ type: "nodebuffer" });
};

const sleep = async (durationMs: number): Promise<void> => {
	await new Promise((resolve) => setTimeout(resolve, durationMs));
};

const expectAcceptedDatasetResponse = (response: SupertestResponse, kind: string): string => {
	expect(response.status).to.equal(ACCEPTED);
	expect(response.body).to.include({
		status: "processing",
		kind,
		message: DATASET_ACCEPTED_MESSAGE,
	});
	expect(response.body.id).to.be.a("string").and.match(DATASET_ID_PATTERN);
	return response.body.id as string;
};

const pollDatasetStatus = async (
	app: Application,
	apiPrefix: string,
	datasetId: string,
	attempt: number
): Promise<DatasetJob> => {
	const statusRes = await request(app).get(`${apiPrefix}/datasets/${datasetId}`);
	if (statusRes.status !== OK) {
		const statusBody = JSON.stringify(statusRes.body);
		throw new Error(
			`Expected dataset '${datasetId}' poll attempt ${attempt + 1} to return ${OK}, ` +
				`received ${statusRes.status} with body ${statusBody}`
		);
	}
	const datasetJob = statusRes.body as DatasetJob;
	if (datasetJob.status !== "processing") {
		return datasetJob;
	}
	if (attempt >= MAX_POLL_ATTEMPTS - 1) {
		throw new Error(`Timed out waiting for dataset job '${datasetId}' to finish`);
	}
	await sleep(POLL_DELAY_MS);
	return pollDatasetStatus(app, apiPrefix, datasetId, attempt + 1);
};

const waitForTerminalDatasetStatus = async (
	app: Application,
	apiPrefix: string,
	datasetId: string
): Promise<DatasetJob> => {
	return pollDatasetStatus(app, apiPrefix, datasetId, 0);
};

const geolocationUrl = (address: string): string => {
	return `http://cs310.students.cs.ubc.ca:11316/api/v1/project_team085/${encodeURIComponent(address)}`;
};

describe("REST API v2 datasets endpoints", function () {
	let app: Application;
	let restoreFetch: (() => void) | null = null;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		restoreFetch?.();
		restoreFetch = null;
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("POST /api/v2/datasets with missing fields should return 422 and field errors", async () => {
		const res = await request(app).post(`${API_V2_PREFIX}/datasets`).field("unused", "ignored");
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				kind: MISSING,
				archive: MISSING,
			},
		});
	});

	it("POST /api/v2/datasets with invalid kind should return 422", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const res = await request(app)
			.post(`${API_V2_PREFIX}/datasets`)
			.field("kind", "invalid_kind")
			.attach("archive", validArchive, "courses.zip");
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				kind: EXPECT_KIND,
			},
		});
	});

	it("POST /api/v2/datasets with empty archive should return 422", async () => {
		const res = await request(app)
			.post(`${API_V2_PREFIX}/datasets`)
			.field("kind", FACILITIES_KIND)
			.attach("archive", Buffer.alloc(0), "empty.zip");
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				archive: EXPECT_NON_EMPTY_FILE,
			},
		});
	});

	it("POST /api/v2/datasets accepts course_offerings uploads and completes successfully", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const res = await request(app)
			.post(`${API_V2_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", validArchive, "courses.zip");
		const datasetId = expectAcceptedDatasetResponse(res, COURSE_OFFERINGS_KIND);
		const statusJob = await waitForTerminalDatasetStatus(app, API_V2_PREFIX, datasetId);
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

	it("POST /api/v2/datasets accepts facilities uploads, persists buildings and rooms, and returns facilities stats", async () => {
		restoreFetch = installFetchStub(async (url) => {
			if (url === geolocationUrl("6245 Agronomy Road V6T 1Z4")) {
				return jsonResponse({ lat: 49.26125, lon: -123.24807 });
			}
			if (url === geolocationUrl("6361 Memorial Road V6T 1Z2")) {
				return jsonResponse({ lat: 49.26274, lon: -123.2496 });
			}
			return jsonResponse({ error: "not found" }, NOT_FOUND);
		});

		const facilitiesArchive = await buildZipBuffer([
			{
				path: "index.htm",
				contents: createIndexHtml(
					[
						createBuildingIndexRow({
							shortname: "DMP",
							fullname: "Hugh Dempster Pavilion",
							address: "6245 Agronomy Road V6T 1Z4",
						}),
						createBuildingIndexRow({
							shortname: "ANGU",
							fullname: "Angus Building",
							address: "6361 Memorial Road V6T 1Z2",
						}),
					].join("")
				),
			},
			{
				path: "campus/discover/buildings-and-classrooms/DMP.htm",
				contents: createBuildingPageHtml(
					createRoomRow({
						number: "101",
						seats: "160",
						furniture: "Classroom-Fixed Tables/Movable Chairs",
						type: "Tiered Large Group",
						href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
					})
				),
			},
			{
				path: "campus/discover/buildings-and-classrooms/ANGU.htm",
				contents: createBuildingPageHtml(
					createRoomRow({
						number: "098",
						seats: "40",
						furniture: "Classroom-Movable Tables & Chairs",
						type: "Open Design General Purpose",
						href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ANGU-098",
					})
				),
			},
		]);

		const postRes = await request(app)
			.post(`${API_V2_PREFIX}/datasets`)
			.field("kind", FACILITIES_KIND)
			.attach("archive", facilitiesArchive, "facilities.zip");
		const datasetId = expectAcceptedDatasetResponse(postRes, FACILITIES_KIND);
		const statusJob = await waitForTerminalDatasetStatus(app, API_V2_PREFIX, datasetId);
		expect(statusJob).to.deep.equal({
			id: datasetId,
			status: "completed",
			kind: FACILITIES_KIND,
			stats: {
				buildings_added: 2,
				buildings_modified: 0,
				rooms_added: 2,
				rooms_modified: 0,
			},
			message: DATASET_COMPLETE_MESSAGE,
		});

		const buildingsRes = await request(app).get(`${API_V2_PREFIX}/buildings?limit=10&offset=0`);
		expect(buildingsRes.status).to.equal(OK);
		expect(buildingsRes.body.total).to.equal(2);
		expect(buildingsRes.body.items.map((building: { id: string }) => building.id)).to.deep.equal(["ANGU", "DMP"]);

		const roomsRes = await request(app).get(`${API_V2_PREFIX}/buildings/DMP/rooms?limit=10&offset=0`);
		expect(roomsRes.status).to.equal(OK);
		expect(roomsRes.body.items).to.deep.equal([
			{
				id: "DMP_101",
				building: "DMP",
				number: "101",
				type: "Tiered Large Group",
				furniture: "Classroom-Fixed Tables/Movable Chairs",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
				seats: 160,
				links: {
					self: "/api/v2/buildings/DMP/rooms/DMP_101",
					building: "/api/v2/buildings/DMP",
				},
			},
		]);
	});

	it("POST /api/v2/datasets records failed facilities jobs for invalid archives", async () => {
		const postRes = await request(app)
			.post(`${API_V2_PREFIX}/datasets`)
			.field("kind", FACILITIES_KIND)
			.attach("archive", Buffer.from("not a zip"), "broken.zip");
		const datasetId = expectAcceptedDatasetResponse(postRes, FACILITIES_KIND);
		const statusJob = await waitForTerminalDatasetStatus(app, API_V2_PREFIX, datasetId);
		expect(statusJob).to.deep.equal({
			id: datasetId,
			status: "failed",
			kind: FACILITIES_KIND,
			stats: zeroFacilitiesDatasetStats(),
			message: DATASET_INVALID_ZIP_MESSAGE,
		});
	});

	it("POST /api/v2/datasets keeps buildings when room files are missing or geolocation skips a building", async () => {
		restoreFetch = installFetchStub(async (url) => {
			if (url === geolocationUrl("6245 Agronomy Road V6T 1Z4")) {
				return jsonResponse({ lat: 49.26125, lon: -123.24807 });
			}
			return jsonResponse({ error: "not found" }, NOT_FOUND);
		});

		const facilitiesArchive = await buildZipBuffer([
			{
				path: "index.htm",
				contents: createIndexHtml(
					[
						createBuildingIndexRow({
							shortname: "DMP",
							fullname: "Hugh Dempster Pavilion",
							address: "6245 Agronomy Road V6T 1Z4",
						}),
						createBuildingIndexRow({
							shortname: "SKIP",
							fullname: "Skipped Building",
							address: "999 Missing Address",
						}),
					].join("")
				),
			},
		]);

		const postRes = await request(app)
			.post(`${API_V2_PREFIX}/datasets`)
			.field("kind", FACILITIES_KIND)
			.attach("archive", facilitiesArchive, "facilities.zip");
		const datasetId = expectAcceptedDatasetResponse(postRes, FACILITIES_KIND);
		const statusJob = await waitForTerminalDatasetStatus(app, API_V2_PREFIX, datasetId);
		expect(statusJob).to.deep.equal({
			id: datasetId,
			status: "completed",
			kind: FACILITIES_KIND,
			stats: {
				buildings_added: 1,
				buildings_modified: 0,
				rooms_added: 0,
				rooms_modified: 0,
			},
			message: DATASET_COMPLETE_MESSAGE,
		});

		const buildingsRes = await request(app).get(`${API_V2_PREFIX}/buildings?limit=10&offset=0`);
		expect(buildingsRes.body.items.map((building: { id: string }) => building.id)).to.deep.equal(["DMP"]);
		const roomsRes = await request(app).get(`${API_V2_PREFIX}/buildings/DMP/rooms?limit=10&offset=0`);
		expect(roomsRes.status).to.equal(OK);
		expect(roomsRes.body.items).to.deep.equal([]);
	});

	it("POST /api/v2/datasets surfaces facilities parsing errors for missing index, empty index, and missing building table", async () => {
		const archives = [
			{ archive: await buildZipBuffer([]), message: DATASET_MISSING_INDEX_MESSAGE },
			{
				archive: await buildZipBuffer([{ path: "index.htm", contents: "   " }]),
				message: DATASET_INDEX_PARSE_ERROR_MESSAGE,
			},
			{
				archive: await buildZipBuffer([{ path: "index.htm", contents: "<html><body><p>No table</p></body></html>" }]),
				message: DATASET_MISSING_BUILDING_TABLE_MESSAGE,
			},
		];

		const failedJobs = await archives.reduce(
			async (pendingJobs, { archive, message }) => {
				const jobs = await pendingJobs;
				const postRes = await request(app)
					.post(`${API_V2_PREFIX}/datasets`)
					.field("kind", FACILITIES_KIND)
					.attach("archive", archive, "facilities.zip");
				const datasetId = expectAcceptedDatasetResponse(postRes, FACILITIES_KIND);
				const statusJob = await waitForTerminalDatasetStatus(app, API_V2_PREFIX, datasetId);
				return [...jobs, { datasetId, message, statusJob }];
			},
			Promise.resolve([] as Array<{ datasetId: string; message: string; statusJob: DatasetJob }>)
		);

		failedJobs.forEach(({ datasetId, message, statusJob }) => {
			expect(statusJob).to.deep.equal({
				id: datasetId,
				status: "failed",
				kind: FACILITIES_KIND,
				stats: zeroFacilitiesDatasetStats(),
				message,
			});
		});
	});

	it("POST /api/v2/datasets reserves unique ids for concurrent uploads and each job remains queryable", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const postResponses = await Promise.all(
			Array.from({ length: 5 }, async (_, index) => {
				return request(app)
					.post(`${API_V2_PREFIX}/datasets`)
					.field("kind", COURSE_OFFERINGS_KIND)
					.attach("archive", Buffer.from(validArchive), `concurrent-${index + 1}.zip`);
			})
		);

		const datasetIds = postResponses.map((response) => {
			return expectAcceptedDatasetResponse(response, COURSE_OFFERINGS_KIND);
		});
		expect(new Set(datasetIds).size).to.equal(datasetIds.length);

		const jobs = await Promise.all(
			datasetIds.map(async (datasetId) => waitForTerminalDatasetStatus(app, API_V2_PREFIX, datasetId))
		);
		jobs.forEach((job, index) => {
			expect(job).to.include({
				id: datasetIds[index],
				status: "completed",
				kind: COURSE_OFFERINGS_KIND,
				message: DATASET_COMPLETE_MESSAGE,
			});
		});
	});

	it("POST /api/v1/datasets remains backward-compatible for course_offerings", async () => {
		const validArchive = await buildValidCourseOfferingsZip();
		const postRes = await request(app)
			.post(`${API_V1_PREFIX}/datasets`)
			.field("kind", COURSE_OFFERINGS_KIND)
			.attach("archive", validArchive, "courses.zip");
		const datasetId = expectAcceptedDatasetResponse(postRes, COURSE_OFFERINGS_KIND);
		const statusJob = await waitForTerminalDatasetStatus(app, API_V1_PREFIX, datasetId);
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
});
