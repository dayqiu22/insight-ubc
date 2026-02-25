import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";
import { COURSE_OFFERINGS_KIND } from "../../src/helpers/reqResConstsHelpers";
import { MAX_RESULT_LIMIT } from "../../src/helpers/searchConstHelpers";

const {
	REQUEST_TOO_LONG, // 413
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;
const API_PREFIX = "/api/v1";

describe("Search API - Extra Large Query Result", () => {
	let app: Application;

	beforeEach(async function () {
		app = await createApp({ datadir });
		this.timeout(100000);

		for (let i = 0; i < MAX_RESULT_LIMIT + 1; i++) {
			await request(app)
				.put(`${API_PREFIX}/courses/dept${i}`)
				.send({
					title: `Course ${i}`,
					dept: `DEPT`,
					code: `${i}`,
				});
		}
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("should respond with REQUEST_TOO_LONG for excessively large query", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code"],
			},
		};
		const res = await request(app).post(`${API_PREFIX}/search`).send({
			kind: COURSE_OFFERINGS_KIND,
			query,
		});
		expect(res).to.have.property("status", REQUEST_TOO_LONG);
		expect(res.body).to.eql({
			error: "Too many results",
			message: `Query would return more than ${MAX_RESULT_LIMIT} results`,
			limit: MAX_RESULT_LIMIT,
		});
	});
});
