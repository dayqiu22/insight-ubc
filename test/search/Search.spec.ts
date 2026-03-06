import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";
import { COURSE_OFFERINGS_KIND } from "../../src/helpers/reqResConstsHelpers";

const {
	OK, // 200
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;
const API_PREFIX = "/api/v1";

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
