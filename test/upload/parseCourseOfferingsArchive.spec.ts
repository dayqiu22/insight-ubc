import { expect } from "chai";
import JSZip from "jszip";
import { parseCourseOfferingsArchive } from "../../src/services/upload/parseCourseOfferingsArchive";
import { IngestParseFailure, IngestParseResult, IngestParseSuccess } from "../../src/services/upload/types";

const ZERO_STATS = {
	filesTotal: 0,
	filesProcessed: 0,
	filesSkipped: 0,
	recordsSeen: 0,
	recordsNormalized: 0,
	recordsSkipped: 0,
} as const;

interface ArchiveEntry {
	path: string;
	content: string;
}

const createArchive = async (entries: ArchiveEntry[]): Promise<Buffer> => {
	const zip = new JSZip();
	for (const entry of entries) {
		zip.file(entry.path, entry.content);
	}
	return zip.generateAsync({ type: "nodebuffer" });
};

const createValidRecord = (overrides: Record<string, unknown> = {}): Record<string, unknown> => {
	return {
		id: 101,
		Course: "310",
		Title: "intr sftwr eng",
		Professor: "holmes, reid",
		Subject: "cpsc",
		Section: "101",
		Year: "2021",
		Avg: 76.4,
		Pass: 167,
		Fail: 3,
		Audit: 1,
		...overrides,
	};
};

const expectFailure = (result: IngestParseResult): IngestParseFailure => {
	if (result.ok) {
		expect.fail("Expected ingest parse failure but got success");
	}
	return result;
};

const expectSuccess = (result: IngestParseResult): IngestParseSuccess => {
	if (!result.ok) {
		expect.fail(`Expected ingest parse success but got failure: ${result.error.code}`);
	}
	return result;
};

describe("parseCourseOfferingsArchive", function () {
	it("returns INVALID_ZIP for non-zip payload", async () => {
		const result = await parseCourseOfferingsArchive(Buffer.from("not-a-zip"));
		const failure = expectFailure(result);

		expect(failure.error).to.deep.equal({
			code: "INVALID_ZIP",
			message: "Data is not in a valid zip format",
		});
		expect(failure.stats).to.deep.equal(ZERO_STATS);
	});

	it("returns MISSING_COURSES_ROOT when zip does not contain courses/", async () => {
		const archive = await createArchive([
			{
				path: "other/data.json",
				content: JSON.stringify({ result: [] }),
			},
		]);
		const result = await parseCourseOfferingsArchive(archive);
		const failure = expectFailure(result);

		expect(failure.error).to.deep.equal({
			code: "MISSING_COURSES_ROOT",
			message: "Missing root courses directory",
		});
		expect(failure.stats).to.deep.equal(ZERO_STATS);
	});

	it("counts processed and skipped files under courses/", async () => {
		const validRecord = createValidRecord();
		const archive = await createArchive([
			{ path: "courses/valid.json", content: JSON.stringify({ result: [validRecord] }) },
			{ path: "courses/invalid.json", content: "{invalid-json" },
			{ path: "courses/noresult.json", content: JSON.stringify({ foo: [] }) },
		]);

		const result = await parseCourseOfferingsArchive(archive);
		const success = expectSuccess(result);

		expect(success.stats).to.deep.equal({
			filesTotal: 3,
			filesProcessed: 1,
			filesSkipped: 2,
			recordsSeen: 1,
			recordsNormalized: 1,
			recordsSkipped: 0,
		});
		expect(success.offerings).to.have.length(1);
	});

	it("normalizes records with required mappings and overall year rule", async () => {
		const overallRecord = createValidRecord({
			id: 7,
			Section: "OvErAlL",
			Year: "2015",
			Professor: "",
			Avg: "79.5",
			Pass: "301",
			Fail: "4",
			Audit: "2",
		});
		const regularRecord = createValidRecord({
			id: "sec-900",
			Section: "201",
			Year: 2024,
			Avg: 81.2,
			Pass: 155,
			Fail: 5,
			Audit: 0,
		});

		const archive = await createArchive([
			{ path: "courses/offers.json", content: JSON.stringify({ result: [overallRecord, regularRecord] }) },
		]);

		const result = await parseCourseOfferingsArchive(archive);
		const success = expectSuccess(result);

		expect(success.stats.recordsNormalized).to.equal(2);
		expect(success.offerings).to.have.length(2);

		expect(success.offerings[0]).to.deep.equal({
			course: {
				id: "cpsc310",
				title: "intr sftwr eng",
				dept: "cpsc",
				code: "310",
			},
			section: {
				id: "7",
				courseId: "cpsc310",
				instructor: "",
				year: 1900,
				avg: 79.5,
				pass: 301,
				fail: 4,
				audit: 2,
			},
		});

		expect(success.offerings[1]).to.deep.equal({
			course: {
				id: "cpsc310",
				title: "intr sftwr eng",
				dept: "cpsc",
				code: "310",
			},
			section: {
				id: "sec-900",
				courseId: "cpsc310",
				instructor: "holmes, reid",
				year: 2024,
				avg: 81.2,
				pass: 155,
				fail: 5,
				audit: 0,
			},
		});
	});

	it("skips malformed records and updates record counters", async () => {
		const validRecord = createValidRecord({ id: 1 });
		const missingFieldRecord = createValidRecord({ id: 2 });
		delete missingFieldRecord.Subject;
		const badNumericRecord = createValidRecord({ id: 3, Avg: "not-a-number" });

		const archive = await createArchive([
			{
				path: "courses/mixed.json",
				content: JSON.stringify({ result: [validRecord, missingFieldRecord, badNumericRecord] }),
			},
		]);

		const result = await parseCourseOfferingsArchive(archive);
		const success = expectSuccess(result);

		expect(success.stats).to.deep.equal({
			filesTotal: 1,
			filesProcessed: 1,
			filesSkipped: 0,
			recordsSeen: 3,
			recordsNormalized: 1,
			recordsSkipped: 2,
		});
		expect(success.offerings).to.have.length(1);
		expect(success.offerings[0].section.id).to.equal("1");
	});

	it("processes files in deterministic sorted path order", async () => {
		const archive = await createArchive([
			{
				path: "courses/z.json",
				content: JSON.stringify({
					result: [createValidRecord({ id: 2 }), createValidRecord({ id: 3 })],
				}),
			},
			{
				path: "courses/a.json",
				content: JSON.stringify({
					result: [createValidRecord({ id: 1 })],
				}),
			},
		]);

		const result = await parseCourseOfferingsArchive(archive);
		const success = expectSuccess(result);

		const ids = success.offerings.map((offering) => offering.section.id);
		expect(ids).to.deep.equal(["1", "2", "3"]);
	});
});
