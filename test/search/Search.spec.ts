import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";
import { COURSE_OFFERINGS_KIND, FACILITIES_KIND } from "../../src/helpers/reqResConstsHelpers";

const {
	OK, // 200
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;
const API_V1_PREFIX = "/api/v1";
const API_V2_PREFIX = "/api/v2";

describe("REST API v1 course_offerings search endpoint", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
		await request(app).put(`${API_V1_PREFIX}/courses/cpsc111`).send({
			title: "Theory of Computation",
			dept: "CPSC",
			code: "111",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/cpsc222`).send({
			title: "Algorithmic Analysis",
			dept: "CPSC",
			code: "222",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/math333`).send({
			title: "Theory of Topology",
			dept: "MATH",
			code: "333",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/math444`).send({
			title: "Linear Analysis",
			dept: "MATH",
			code: "444",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/cpsc111/sections/25w01`).send({
			avg: 85,
			pass: 100,
			fail: 0,
			audit: 5,
			year: 2025,
			instructor: "smith, john",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/cpsc111/sections/25w02`).send({
			avg: 90,
			pass: 80,
			fail: 10,
			audit: 2,
			year: 2025,
			instructor: "doe, jane",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/cpsc222/sections/26w01`).send({
			avg: 75,
			pass: 70,
			fail: 20,
			audit: 10,
			year: 2026,
			instructor: "brown, alice",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/cpsc222/sections/26w02`).send({
			avg: 80,
			pass: 90,
			fail: 5,
			audit: 3,
			year: 2026,
			instructor: "johnson, bob",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/math333/sections/26w01`).send({
			avg: 88,
			pass: 60,
			fail: 15,
			audit: 5,
			year: 2026,
			instructor: "lee, charlie",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/math333/sections/26w02`).send({
			avg: 92,
			pass: 50,
			fail: 10,
			audit: 2,
			year: 2026,
			instructor: "kim, diana",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/math444/sections/27w01`).send({
			avg: 78,
			pass: 40,
			fail: 30,
			audit: 10,
			year: 2027,
			instructor: "garcia, emily",
		});
		await request(app).put(`${API_V1_PREFIX}/courses/math444/sections/27w02`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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
		const res = await request(app).post(`${API_V1_PREFIX}/search`).send({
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

describe("REST API v2 facilities search endpoint", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
		await request(app).put(`${API_V2_PREFIX}/buildings/DMP`).send({
			name: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
		});
		await request(app).put(`${API_V2_PREFIX}/buildings/ICICS`).send({
			name: "ICICS/Computer Science",
			address: "2366 Main Mall V6T 1Z4",
			lat: 49.26044,
			lon: -123.24944,
		});
		await request(app).put(`${API_V2_PREFIX}/buildings/DMP/rooms/DMP_101`).send({
			building: "DMP",
			number: "101",
			type: "Tiered Large Group",
			furniture: "Classroom-Fixed Tables/Movable Chairs",
			href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
			seats: 160,
		});
		await request(app).put(`${API_V2_PREFIX}/buildings/DMP/rooms/DMP_310`).send({
			building: "DMP",
			number: "310",
			type: "Small Group",
			furniture: "Classroom-Movable Tables & Chairs",
			href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-310",
			seats: 60,
		});
		await request(app).put(`${API_V2_PREFIX}/buildings/ICICS/rooms/ICICS_104`).send({
			building: "ICICS",
			number: "104",
			type: "Studio",
			furniture: "Classroom-Movable Tables & Chairs",
			href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ICICS-104",
			seats: 40,
		});
		await request(app).put(`${API_V2_PREFIX}/buildings/ICICS/rooms/ICICS_202`).send({
			building: "ICICS",
			number: "202",
			type: "Tiered Large Group",
			furniture: "Classroom-Fixed Tables/Fixed Chairs",
			href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ICICS-202",
			seats: 120,
		});
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("should return all facilities when given an empty WHERE clause", async () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "number", "type", "seats"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(4);
		expect(res.body).to.have.deep.members([
			{ name: "ICICS/Computer Science", number: "104", type: "Studio", seats: 40 },
			{ name: "Hugh Dempster Pavilion", number: "310", type: "Small Group", seats: 60 },
			{ name: "ICICS/Computer Science", number: "202", type: "Tiered Large Group", seats: 120 },
			{ name: "Hugh Dempster Pavilion", number: "101", type: "Tiered Large Group", seats: 160 },
		]);
	});

	it("should return correct results for a simple IS query", async () => {
		const query = {
			WHERE: { IS: { type: "Tiered Large Group" } },
			OPTIONS: {
				COLUMNS: ["name", "number", "type"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(2);
		expect(res.body).to.have.deep.members([
			{ name: "Hugh Dempster Pavilion", number: "101", type: "Tiered Large Group" },
			{ name: "ICICS/Computer Science", number: "202", type: "Tiered Large Group" },
		]);
	});

	it("should return correct results for a simple GT query", async () => {
		const query = {
			WHERE: { GT: { seats: 100 } },
			OPTIONS: {
				COLUMNS: ["name", "number", "seats"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(2);
		expect(res.body).to.have.deep.members([
			{ name: "ICICS/Computer Science", number: "202", seats: 120 },
			{ name: "Hugh Dempster Pavilion", number: "101", seats: 160 },
		]);
	});

	it("should return correct results for a simple LT query", async () => {
		const query = {
			WHERE: { LT: { seats: 100 } },
			OPTIONS: {
				COLUMNS: ["name", "number", "seats"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(2);
		expect(res.body).to.have.deep.members([
			{ name: "ICICS/Computer Science", number: "104", seats: 40 },
			{ name: "Hugh Dempster Pavilion", number: "310", seats: 60 },
		]);
	});

	it("should return correct results for a simple EQ query", async () => {
		const query = {
			WHERE: { EQ: { seats: 60 } },
			OPTIONS: {
				COLUMNS: ["name", "number", "seats"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(1);
		expect(res.body).to.eql([{ name: "Hugh Dempster Pavilion", number: "310", seats: 60 }]);
	});

	it("should return empty array for a query that matches no facilities", async () => {
		const query = {
			WHERE: { EQ: { seats: 9999 } },
			OPTIONS: {
				COLUMNS: ["name", "number", "type", "seats"],
			},
		};
		const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
			kind: FACILITIES_KIND,
			query,
		});
		expect(res).to.have.property("status", OK);
		expect(res.body).to.be.an("array").with.lengthOf(0);
	});

	describe("multi-key ordering", function () {
		beforeEach(async () => {
			await request(app).put(`${API_V2_PREFIX}/buildings/ICICS/rooms/ICICS_000`).send({
				building: "ICICS",
				number: "000",
				type: "Studio",
				furniture: "Classroom-Movable Tables & Chairs",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ICICS-000",
				seats: 50,
			});
			await request(app).put(`${API_V2_PREFIX}/buildings/DMP/rooms/DMP_100`).send({
				building: "DMP",
				number: "100",
				type: "Small Group",
				furniture: "Classroom-Fixed Tables/Fixed Chairs",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-100",
				seats: 70,
			});
		});

		it("should return correct results ordered ascending by type then seats", async () => {
			const query = {
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["name", "number", "type", "seats"],
					ORDER: {
						dir: "UP",
						keys: ["type", "seats"],
					},
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
				kind: FACILITIES_KIND,
				query,
			});
			expect(res).to.have.property("status", OK);
			expect(res.body).to.be.an("array").with.lengthOf(6);
			expect(res.body).to.eql([
				{ name: "Hugh Dempster Pavilion", number: "310", type: "Small Group", seats: 60 },
				{ name: "Hugh Dempster Pavilion", number: "100", type: "Small Group", seats: 70 },
				{ name: "ICICS/Computer Science", number: "104", type: "Studio", seats: 40 },
				{ name: "ICICS/Computer Science", number: "000", type: "Studio", seats: 50 },
				{ name: "ICICS/Computer Science", number: "202", type: "Tiered Large Group", seats: 120 },
				{ name: "Hugh Dempster Pavilion", number: "101", type: "Tiered Large Group", seats: 160 },
			]);
		});

		it("should return correct results ordered descending by type then seats", async () => {
			const query = {
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["name", "number", "type", "seats"],
					ORDER: {
						dir: "DOWN",
						keys: ["type", "seats"],
					},
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
				kind: FACILITIES_KIND,
				query,
			});
			expect(res).to.have.property("status", OK);
			expect(res.body).to.be.an("array").with.lengthOf(6);
			expect(res.body).to.eql([
				{ name: "Hugh Dempster Pavilion", number: "101", type: "Tiered Large Group", seats: 160 },
				{ name: "ICICS/Computer Science", number: "202", type: "Tiered Large Group", seats: 120 },
				{ name: "ICICS/Computer Science", number: "000", type: "Studio", seats: 50 },
				{ name: "ICICS/Computer Science", number: "104", type: "Studio", seats: 40 },
				{ name: "Hugh Dempster Pavilion", number: "100", type: "Small Group", seats: 70 },
				{ name: "Hugh Dempster Pavilion", number: "310", type: "Small Group", seats: 60 },
			]);
		});
	});

	describe("aggregations", function () {
		beforeEach(async () => {
			await request(app).put(`${API_V2_PREFIX}/buildings/ICICS/rooms/ICICS_000`).send({
				building: "ICICS",
				number: "000",
				type: "Studio",
				furniture: "Classroom-Movable Tables & Chairs",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/ICICS-000",
				seats: 50,
			});
			await request(app).put(`${API_V2_PREFIX}/buildings/DMP/rooms/DMP_100`).send({
				building: "DMP",
				number: "100",
				type: "Small Group",
				furniture: "Classroom-Fixed Tables/Fixed Chairs",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-100",
				seats: 70,
			});
		});

		it("should group by 1 column and apply all aggregates", async () => {
			const query = {
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["type", "maxSeats", "minSeats", "avgSeats", "sumSeats", "countBuildings"],
				},
				TRANSFORMATIONS: {
					GROUP: ["type"],
					APPLY: [
						{ maxSeats: { MAX: "seats" } },
						{ minSeats: { MIN: "seats" } },
						{ avgSeats: { AVG: "seats" } },
						{ sumSeats: { SUM: "seats" } },
						{ countBuildings: { COUNT: "name" } },
					],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
				kind: FACILITIES_KIND,
				query,
			});
			expect(res).to.have.property("status", OK);
			expect(res.body).to.be.an("array").with.lengthOf(3);
			expect(res.body).to.deep.include.members([
				{ type: "Small Group", maxSeats: 70, minSeats: 60, avgSeats: 65, sumSeats: 130, countBuildings: 1 },
				{ type: "Tiered Large Group", maxSeats: 160, minSeats: 120, avgSeats: 140, sumSeats: 280, countBuildings: 2 },
				{ type: "Studio", maxSeats: 50, minSeats: 40, avgSeats: 45, sumSeats: 90, countBuildings: 1 },
			]);
		});

		it("should group by 2 columns and apply MAX aggregate", async () => {
			const query = {
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["name", "type", "maxSeats"],
				},
				TRANSFORMATIONS: {
					GROUP: ["name", "type"],
					APPLY: [{ maxSeats: { MAX: "seats" } }],
				},
			};
			const res = await request(app).post(`${API_V2_PREFIX}/search`).send({
				kind: FACILITIES_KIND,
				query,
			});
			expect(res).to.have.property("status", OK);
			expect(res.body).to.be.an("array").with.lengthOf(4);
			expect(res.body).to.deep.include.members([
				{ name: "Hugh Dempster Pavilion", type: "Small Group", maxSeats: 70 },
				{ name: "ICICS/Computer Science", type: "Studio", maxSeats: 50 },
				{ name: "ICICS/Computer Science", type: "Tiered Large Group", maxSeats: 120 },
				{ name: "Hugh Dempster Pavilion", type: "Tiered Large Group", maxSeats: 160 },
			]);
		});
	});
});
