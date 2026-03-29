import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";
import { QueryError } from "../../src/services/search/searchErrors";
import { EXPECT_OBJECT, FACILITIES_KIND } from "../../src/helpers/reqResConstsHelpers";

const {
	BAD_REQUEST, // 400
	UNPROCESSABLE_ENTITY, // 422
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;
const API_V2_PREFIX = "/api/v2";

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

	describe("Transformations Errors", () => {
		it("should respond with BAD_REQUEST for missing GROUP in TRANSFORMATIONS", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type"] },
				TRANSFORMATIONS: {
					APPLY: [{ countSeats: { COUNT: "seats" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.MISSING_GROUP_IN_TRANSFORMATIONS });
		});

		it("should respond with BAD_REQUEST for missing APPLY in TRANSFORMATIONS", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.MISSING_APPLY_IN_TRANSFORMATIONS });
		});

		it("should respond with BAD_REQUEST for invalid GROUP array", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type"] },
				TRANSFORMATIONS: {
					GROUP: [],
					APPLY: [{ countSeats: { COUNT: "seats" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.INVALID_GROUP_ARRAY });
		});

		it("should respond with BAD_REQUEST for invalid APPLY array", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: "not_an_array",
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.INVALID_APPLY_ARRAY });
		});

		it("should respond with BAD_REQUEST if COLUMNS are not in GROUP or APPLY", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type", "seats", "name"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [{ countSeats: { COUNT: "seats" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.COLUMNS_NOT_IN_GROUP_OR_APPLY });
		});

		it("should respond with BAD_REQUEST for invalid APPLYTOKEN", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type", "seats"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [{ countSeats: { WRONG: "seats" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.INVALID_APPLYTOKEN });
		});

		it("should respond with BAD_REQUEST for invalid APPLY target (MIN/MAX on string)", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type", "name"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [{ minName: { MIN: "name" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.INVALID_APPLY_TARGET });
		});

		it("should respond with BAD_REQUEST for invalid APPLY rule format", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [{ minBad: { MIN: "bad" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.INVALID_APPLY_RULE });
		});

		it("should respond with BAD_REQUEST for duplicate apply keys", async () => {
			const query = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type", "seats"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [{ maxSeats: { MAX: "seats" } }, { maxSeats: { MIN: "seats" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({ kind: FACILITIES_KIND, query });
			expect(res).to.have.property("status", BAD_REQUEST);
			expect(res.body).to.eql({ error: "Invalid query", message: QueryError.DUPLICATE_APPLYKEY });
		});

		it("should respond with BAD_REQUEST for invalid applykey (empty string or contains underscore)", async () => {
			const queryEmpty = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type", "seats"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [{ "": { MAX: "seats" } }],
				},
			};
			const resEmpty = await request(app)
				.post(`${API_V2_PREFIX}/search`)
				.send({ kind: FACILITIES_KIND, query: queryEmpty });
			expect(resEmpty).to.have.property("status", BAD_REQUEST);
			expect(resEmpty.body).to.eql({ error: "Invalid query", message: QueryError.INVALID_APPLYKEY });

			const queryUnderscore = {
				WHERE: {},
				OPTIONS: { COLUMNS: ["type", "seats"] },
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [{ max_seats: { MAX: "seats" } }],
				},
			};
			const resUnderscore = await request(app)
				.post(`${API_V2_PREFIX}/search`)
				.send({ kind: FACILITIES_KIND, query: queryUnderscore });
			expect(resUnderscore).to.have.property("status", BAD_REQUEST);
			expect(resUnderscore.body).to.eql({ error: "Invalid query", message: QueryError.INVALID_APPLYKEY });
		});
	});
});
