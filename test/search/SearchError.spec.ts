import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";
import { QueryError } from "../../src/helpers/searchConstHelpers";
import { MISSING, EXPECT_OBJECT, COURSE_OFFERINGS_KIND, FACILITIES_KIND } from "../../src/helpers/reqResConstsHelpers";

const {
	BAD_REQUEST, // 400
	UNPROCESSABLE_ENTITY, // 422
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;
const API_V1_PREFIX = "/api/v1";
const API_V2_PREFIX = "/api/v2";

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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid query",
			message: QueryError.MISSING_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST and message for unknown course_offerings key in COLUMNS", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code", "lon"],
			},
		};
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.UNKNOWN_KEY_IN_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST and message for course_offerings ORDER key not in COLUMNS", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor"],
				ORDER: "avg",
			},
		};
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res4 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res4 = await request(app).post(`${API_V1_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res4).to.have.property("status", BAD_REQUEST);
		expect(res4.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_NOT_FORMAT,
		});
	});

	it("should respond with BAD_REQUEST and appropriate message for invalid MCompare format", async () => {
		let query: any = {
			WHERE: { GT: { avg: "not_a_number" } },
			OPTIONS: {
				COLUMNS: ["dept", "code", "instructor", "avg"],
			},
		};
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res2 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res3 = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({});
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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

describe("REST API v2 search invalid queries", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("should respond with BAD_REQUEST and message for unknown facilities key in COLUMNS", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "unknown"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.UNKNOWN_KEY_IN_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST for mixing course_offerings and facilities fields in one query", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "instructor"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.CANNOT_MIX_FIELDS,
		});
	});

	it("should respond with BAD_REQUEST and message for missing sort direction", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "type"],
				ORDER: {},
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_SORT_DIRECTION,
		});
	});

	it("should respond with BAD_REQUEST and message for invalid sort direction value", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "type"],
				ORDER: { dir: "SIDEWAYS", keys: ["number"] },
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.INVALID_SORT_DIRECTION,
		});
	});

	it("should respond with BAD_REQUEST and message for all order keys not in columns", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "type"],
				ORDER: { dir: "UP", keys: ["name", "address"] },
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.ALL_ORDER_KEYS_IN_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST and message for order key not in columns with single key", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "type"],
				ORDER: { dir: "DOWN", keys: ["address"] },
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.ORDER_KEY_NOT_IN_COLUMNS,
		});
	});

	it("should respond with BAD_REQUEST and message for empty keys array", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "type"],
				ORDER: { dir: "UP", keys: [] },
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid query",
			message: QueryError.ORDER_KEY_NOT_IN_COLUMNS,
		});
	});

	it("should respond with UNPROCESSABLE_ENTITY for invalid kind or query values", async () => {
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: "invalid_kind",
			query: [],
		});
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: {
				kind: "expected to be course_offerings or facilities",
				query: EXPECT_OBJECT,
			},
		});
	});
});
