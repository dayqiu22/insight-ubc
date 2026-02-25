import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";
import { QueryError } from "../../src/helpers/searchConstHelpers";
import { MISSING, EXPECT_OBJECT, COURSE_OFFERINGS_KIND } from "../../src/helpers/reqResConstsHelpers";

const {
	OK, // 200
	BAD_REQUEST, // 400
	UNPROCESSABLE_ENTITY, // 422
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;
const API_PREFIX = "/api/v1";

describe("REST API v1 sanity check", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("GET /api should respond with status OK and text 'App is running!'", async () => {
		const res = await request(app).get("/api");
		expect(res).to.have.property("status", OK);
		expect(res).to.have.property("text", "App is running!");
	});
});

describe("REST API v1 search endpoint", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
		await request(app).put(`${API_PREFIX}/courses/cpsc111`).send({
			title: "Theory of Computation",
			dept: "CPSC",
			code: "111",
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc222`).send({
			title: "Algorithmic Analysis",
			dept: "CPSC",
			code: "222",
		});
		await request(app).put(`${API_PREFIX}/courses/math333`).send({
			title: "Theory of Topology",
			dept: "MATH",
			code: "333",
		});
		await request(app).put(`${API_PREFIX}/courses/math444`).send({
			title: "Linear Analysis",
			dept: "MATH",
			code: "444",
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc111/sections/25w01`).send({
			avg: 85,
			pass: 100,
			fail: 0,
			audit: 5,
			year: 2025,
			instructor: "smith, john",
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc111/sections/25w02`).send({
			avg: 90,
			pass: 80,
			fail: 10,
			audit: 2,
			year: 2025,
			instructor: "doe, jane",
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc222/sections/26w01`).send({
			avg: 75,
			pass: 70,
			fail: 20,
			audit: 10,
			year: 2026,
			instructor: "brown, alice",
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc222/sections/26w02`).send({
			avg: 80,
			pass: 90,
			fail: 5,
			audit: 3,
			year: 2026,
			instructor: "johnson, bob",
		});
		await request(app).put(`${API_PREFIX}/courses/math333/sections/26w01`).send({
			avg: 88,
			pass: 60,
			fail: 15,
			audit: 5,
			year: 2026,
			instructor: "lee, charlie",
		});
		await request(app).put(`${API_PREFIX}/courses/math333/sections/26w02`).send({
			avg: 92,
			pass: 50,
			fail: 10,
			audit: 2,
			year: 2026,
			instructor: "kim, diana",
		});
		await request(app).put(`${API_PREFIX}/courses/math444/sections/27w01`).send({
			avg: 78,
			pass: 40,
			fail: 30,
			audit: 10,
			year: 2027,
			instructor: "garcia, emily",
		});
		await request(app).put(`${API_PREFIX}/courses/math444/sections/27w02`).send({
			avg: 82,
			pass: 30,
			fail: 20,
			audit: 5,
			year: 2027,
			instructor: "martinez, frank",
		});
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("should return all course offerings when given an empty WHERE clause", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(8);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "111", instructor: "smith, john", avg: 85 },
			{ dept: "CPSC", code: "111", instructor: "doe, jane", avg: 90 },
			{ dept: "CPSC", code: "222", instructor: "brown, alice", avg: 75 },
			{ dept: "CPSC", code: "222", instructor: "johnson, bob", avg: 80 },
			{ dept: "MATH", code: "333", instructor: "lee, charlie", avg: 88 },
			{ dept: "MATH", code: "333", instructor: "kim, diana", avg: 92 },
			{ dept: "MATH", code: "444", instructor: "garcia, emily", avg: 78 },
			{ dept: "MATH", code: "444", instructor: "martinez, frank", avg: 82 },
		]);
	});

	it("should return correct results for a simple IS query", async () => {
		const query = {
			WHERE: { IS: { instructor: "doe, jane" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(1);
		expect(res.body[0]).to.eql({ dept: "CPSC", code: "111", instructor: "doe, jane" });
	});

	it("should return correct results for *suffix IS query", async () => {
		const query = {
			WHERE: { IS: { title: "*Analysis" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "title", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(4);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "222", title: "Algorithmic Analysis", instructor: "brown, alice" },
			{ dept: "CPSC", code: "222", title: "Algorithmic Analysis", instructor: "johnson, bob" },
			{ dept: "MATH", code: "444", title: "Linear Analysis", instructor: "garcia, emily" },
			{ dept: "MATH", code: "444", title: "Linear Analysis", instructor: "martinez, frank" },
		]);
	});

	it("should return correct results for *prefix IS query", async () => {
		const query = {
			WHERE: { IS: { title: "Theory*" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "title", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(4);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "111", title: "Theory of Computation", instructor: "smith, john" },
			{ dept: "CPSC", code: "111", title: "Theory of Computation", instructor: "doe, jane" },
			{ dept: "MATH", code: "333", title: "Theory of Topology", instructor: "lee, charlie" },
			{ dept: "MATH", code: "333", title: "Theory of Topology", instructor: "kim, diana" },
		]);
	});

	it("should return correct results for *middle* IS query", async () => {
		const query = {
			WHERE: { IS: { title: "*of*" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "title", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(4);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "111", title: "Theory of Computation", instructor: "smith, john" },
			{ dept: "CPSC", code: "111", title: "Theory of Computation", instructor: "doe, jane" },
			{ dept: "MATH", code: "333", title: "Theory of Topology", instructor: "lee, charlie" },
			{ dept: "MATH", code: "333", title: "Theory of Topology", instructor: "kim, diana" },
		]);
	});

	it("should return correct results for a simple GT query", async () => {
		const query = {
			WHERE: { GT: { avg: 88 } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(2);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "111", instructor: "doe, jane", avg: 90 },
			{ dept: "MATH", code: "333", instructor: "kim, diana", avg: 92 },
		]);
	});

	it("should return correct results for a simple LT query", async () => {
		const query = {
			WHERE: { LT: { avg: 80 } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(2);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "222", instructor: "brown, alice", avg: 75 },
			{ dept: "MATH", code: "444", instructor: "garcia, emily", avg: 78 },
		]);
	});

	it("should return correct results for a simple EQ query", async () => {
		const query = {
			WHERE: { EQ: { year: 2026 } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "year"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(4);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "222", instructor: "brown, alice", year: 2026 },
			{ dept: "CPSC", code: "222", instructor: "johnson, bob", year: 2026 },
			{ dept: "MATH", code: "333", instructor: "lee, charlie", year: 2026 },
			{ dept: "MATH", code: "333", instructor: "kim, diana", year: 2026 },
		]);
	});

	it("should return correct results for a simple AND query", async () => {
		const query = {
			WHERE: {
				AND: [{ GT: { avg: 80 } }, { IS: { title: "*Analysis" } }],
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "title", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(1);
		expect(res.body[0]).to.eql({ dept: "MATH", code: "444", title: "Linear Analysis", avg: 82 });
	});

	it("should return correct results for a simple OR query", async () => {
		const query = {
			WHERE: {
				OR: [{ LT: { avg: 80 } }, { EQ: { avg: 80 } }],
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "title", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(3);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "222", title: "Algorithmic Analysis", avg: 75 },
			{ dept: "MATH", code: "444", title: "Linear Analysis", avg: 78 },
			{ dept: "CPSC", code: "222", title: "Algorithmic Analysis", avg: 80 },
		]);
	});

	it("should return correct results for a simple NOT query", async () => {
		const query = {
			WHERE: {
				NOT: { EQ: { year: 2027 } },
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "year"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(6);
		expect(res.body).to.have.deep.members([
			{ dept: "CPSC", code: "111", instructor: "smith, john", year: 2025 },
			{ dept: "CPSC", code: "111", instructor: "doe, jane", year: 2025 },
			{ dept: "CPSC", code: "222", instructor: "brown, alice", year: 2026 },
			{ dept: "CPSC", code: "222", instructor: "johnson, bob", year: 2026 },
			{ dept: "MATH", code: "333", instructor: "lee, charlie", year: 2026 },
			{ dept: "MATH", code: "333", instructor: "kim, diana", year: 2026 },
		]);
	});

	it("should return empty array for a query that matches no course offerings", async () => {
		const query = {
			WHERE: { AND: [{ GT: { avg: 95 } }, { IS: { title: "*Analysis" } }] },
			OPTIONS: {
				COLUMNS: ["dept", "code", "title", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(0);
	});

	it("should return correct results in order specified by ORDER key", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
				ORDER: "avg",
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql([
			{ dept: "CPSC", code: "222", instructor: "brown, alice", avg: 75 },
			{ dept: "MATH", code: "444", instructor: "garcia, emily", avg: 78 },
			{ dept: "CPSC", code: "222", instructor: "johnson, bob", avg: 80 },
			{ dept: "MATH", code: "444", instructor: "martinez, frank", avg: 82 },
			{ dept: "CPSC", code: "111", instructor: "smith, john", avg: 85 },
			{ dept: "MATH", code: "333", instructor: "lee, charlie", avg: 88 },
			{ dept: "CPSC", code: "111", instructor: "doe, jane", avg: 90 },
			{ dept: "MATH", code: "333", instructor: "kim, diana", avg: 92 },
		]);
	});
});

describe("REST API v1 search invalid queries", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("should respond with BAD_REQUEST and appropriate message for missing WHERE clause", async () => {
		const query = {
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: "Missing WHERE",
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for missing OPTIONS clause", async () => {
		const query = {
			WHERE: {},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.MISSING_OPTIONS,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid OPTIONS format", async () => {
		let query: any = {
			WHERE: {},
			OPTIONS: {},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_OPTIONS_FORMAT,
		});

		query = {
			WHERE: {},
			OPTIONS: "invalid_options",
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_OPTIONS_FORMAT,
		});

		query = {
			WHERE: {},
			OPTIONS: [],
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_OPTIONS_FORMAT,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for missing COLUMNS in OPTIONS", async () => {
		let query: any = {
			WHERE: {},
			OPTIONS: {
				ORDER: "avg",
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.MISSING_COLUMNS,
		});

		query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: [],
				ORDER: "avg",
			},
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.MISSING_COLUMNS,
		});

		query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: "invalid_columns",
				ORDER: "avg",
			},
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.MISSING_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for unknown key in COLUMNS", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code", "unknown_field"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.UNKNOWN_KEY_IN_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for ORDER key not in COLUMNS", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
				ORDER: "avg",
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.ORDER_KEY_NOT_IN_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid WHERE format", async () => {
		let query: any = {
			WHERE: {
				IS: { instructor: "doe, jane" },
				GT: { avg: 80 },
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_WHERE_FORMAT,
		});

		query = {
			WHERE: {
				UNKNOWN_FILTER: { field: "value" },
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_WHERE_FORMAT,
		});

		query = {
			WHERE: "invalid_where",
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_WHERE_FORMAT,
		});

		query = {
			WHERE: [],
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res4 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res4).to.have.property("status", BAD_REQUEST);
		expect(res4.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_WHERE_FORMAT,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid AND filter", async () => {
		let query: any = {
			WHERE: {
				AND: { IS: { instructor: "doe, jane" } },
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_AND_ARRAY,
		});

		query = {
			WHERE: {
				AND: [],
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_AND_ARRAY,
		});

		query = {
			WHERE: {
				AND: [{ UNKNOWN_FILTER: { field: "value" } }],
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_AND_ARRAY,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid OR filter", async () => {
		let query: any = {
			WHERE: {
				OR: { IS: { instructor: "doe, jane" } },
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_OR_ARRAY,
		});

		query = {
			WHERE: {
				OR: [],
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_OR_ARRAY,
		});

		query = {
			WHERE: {
				OR: [{ UNKNOWN_FILTER: { field: "value" } }],
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_OR_ARRAY,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid NOT filter", async () => {
		let query: any = {
			WHERE: {
				NOT: "invalid_not_filter",
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_NOT_FORMAT,
		});

		query = {
			WHERE: {
				NOT: [],
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_NOT_FORMAT,
		});

		query = {
			WHERE: {
				NOT: {
					LT: { avg: 80 },
					EQ: { year: 2026 },
				},
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_NOT_FORMAT,
		});

		query = {
			WHERE: {
				NOT: { UNKNOWN_FILTER: { field: "value" } },
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res4 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res4).to.have.property("status", BAD_REQUEST);
		expect(res4.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_NOT_FORMAT,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid MCompare forat", async () => {
		let query: any = {
			WHERE: { GT: { avg: "not_a_number" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_GT_FORMAT,
		});

		query = {
			WHERE: {
				LT: {
					avg: 80,
					year: 2027,
				},
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_LT_FORMAT,
		});

		query = {
			WHERE: { EQ: { instructor: "not_a_number" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_EQ_FORMAT,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid IS format", async () => {
		let query: any = {
			WHERE: { IS: { instructor: 12345 } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_IS_FORMAT,
		});

		query = {
			WHERE: { IS: { year: 2025 } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res2 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_IS_FORMAT,
		});

		query = {
			WHERE: {
				IS: {
					dept: "CPSC",
					code: "111",
				},
			},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
			},
		};
		const res3 = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_IS_FORMAT,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid asterisk placement", async () => {
		const query = {
			WHERE: { IS: { title: "Th*ory of Computation" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "title", "instructor"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_ASTERISK_PLACEMENT,
		});
	});

	it("should respond with UNPROCESSABLE_ENTITY for missing kind or query in body", async () => {
		const res = await request(app).post(`${API_PREFIX}/search`).send({});
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: {
				kind: MISSING,
				query: MISSING,
			},
		});
	});

	it("should respond with UNPROCESSABLE_ENTITY for invalid kind or query values", async () => {
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: "invalid_kind",
			query: [],
		});
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: {
				kind: "expected to be course_offerings",
				query: EXPECT_OBJECT,
			},
		});
	});
});
