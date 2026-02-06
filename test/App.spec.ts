import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../src/App";

const {
	OK, // 200
	// Other common codes are:
	CREATED, // 201
	NO_CONTENT, // 204
	NOT_FOUND, // 404
	UNPROCESSABLE_ENTITY, // 422
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;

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

describe("REST API v1 orgs endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	// PUT org -------------------------------------
	it("PUT /api/v1/orgs/ubc with body name should respond with status CREATED and body org data; then respond with status NO_CONTENT if org exists", async () => {
		const res = await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		expect(res).to.have.property("status", CREATED);
		expect(res.body).to.eql({
			id: "ubc",
			name: "UBC",
			links: { self: "/api/v1/orgs/ubc", courses: [] },
		});

		const res2 = await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		expect(res2).to.have.property("status", NO_CONTENT);
	});

	it("PUT /api/v1/orgs/ubc with no body should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		const res = await request(app).put("/api/v1/orgs/ubc").send({});
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: { name: "required but missing" },
		});
	});

	it("PUT /api/v1/orgs/ubc with non-string body should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		const res = await request(app).put("/api/v1/orgs/ubc").send({ name: 123 });
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: { name: "expected a string" },
		});
	});

	// GET org -------------------------------------
	it("GET /api/v1/orgs/ubc after creation should respond with status OK and body org data", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).get("/api/v1/orgs/ubc");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "ubc",
			name: "UBC",
			links: { self: "/api/v1/orgs/ubc", courses: [] },
		});
	});

	it("GET /api/v1/orgs/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get("/api/v1/orgs/nonexistent");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	// GET orgs ------------------------------------
	it("GET /api/v1/orgs shoulds respond with status OK and a body empty array", async () => {
		const res = await request(app).get("/api/v1/orgs");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql([]);
	});

	it("GET /api/v1/orgs after creating UBC and SFU should respond with status OK and a body array of two orgs", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app).put("/api/v1/orgs/sfu").send({ name: "SFU" });
		const res = await request(app).get("/api/v1/orgs");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.have.deep.members([
			{
				id: "ubc",
				name: "UBC",
				links: { self: "/api/v1/orgs/ubc", courses: [] },
			},
			{
				id: "sfu",
				name: "SFU",
				links: { self: "/api/v1/orgs/sfu", courses: [] },
			},
		]);
	});

	// DELETE org -------------------------------------
	it("DELETE /api/v1/orgs/ubc after creation should respond with status OK and body org data", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).delete("/api/v1/orgs/ubc");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "ubc",
			name: "UBC",
			courses: [],
		});
	});

	it("DELETE /api/v1/orgs/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).delete("/api/v1/orgs/nonexistent");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});
});

describe("REST API v1 courses endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	// PUT course -------------------------------------
	it("PUT /api/v1/orgs/ubc/courses/cpsc310 with body should respond with status CREATED and body course data; then respond with status NO_CONTENT if course exists", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		expect(res).to.have.property("status", CREATED);
		expect(res.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310", org: "/api/v1/orgs/ubc", sections: [] },
		});

		const res2 = await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		expect(res2).to.have.property("status", NO_CONTENT);
	});

	it("PUT /api/v1/orgs/nonexistent/courses/cpsc310 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app)
			.put("/api/v1/orgs/nonexistent/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("PUT /api/v1/orgs/ubc/courses/cpsc310 with incorrect bodies should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res1 = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310").send({});
		expect(res1).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res1.body).to.eql({
			error: "Validation failed",
			fields: {
				title: "required but missing",
				dept: "required but missing",
				code: "required but missing",
			},
		});

		const res2 = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310").send({ title: 123, dept: " ", code: 310 });
		expect(res2).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res2.body).to.eql({
			error: "Validation failed",
			fields: {
				title: "expected a string",
				code: "expected a string",
			},
		});
	});

	// GET course -------------------------------------
	it("GET /api/v1/orgs/ubc/courses/cpsc310 after creation should respond with status OK and body course data", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310", org: "/api/v1/orgs/ubc", sections: [] },
		});
	});

	it("GET /api/v1/orgs/nonexistent/courses/cpsc310 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get("/api/v1/orgs/nonexistent/courses/cpsc310");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("GET /api/v1/orgs/ubc/courses/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses/nonexistent");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	// GET courses -------------------------------------
	it("GET /api/v1/orgs/ubc/courses when UBC exists should respond with status OK and a body empty array", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql([]);
	});

	it("GET /api/v1/orgs/nonexistent/courses should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get("/api/v1/orgs/nonexistent/courses");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("GET /api/v1/orgs/ubc/courses after creating CPSC310 and MATH200 should respond with status OK and a body array of two courses", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/math200")
			.send({ title: "Calculus III", dept: "MATH", code: "200" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.have.deep.members([
			{
				id: "cpsc310",
				title: "Introduction to Software Engineering",
				dept: "CPSC",
				code: "310",
				links: { self: "/api/v1/orgs/ubc/courses/cpsc310", org: "/api/v1/orgs/ubc", sections: [] },
			},
			{
				id: "math200",
				title: "Calculus III",
				dept: "MATH",
				code: "200",
				links: { self: "/api/v1/orgs/ubc/courses/math200", org: "/api/v1/orgs/ubc", sections: [] },
			},
		]);
	});

	// DELETE course -------------------------------------
	it("DELETE /api/v1/orgs/ubc/courses/cpsc310 after creation should respond with status OK and body course data", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).delete("/api/v1/orgs/ubc/courses/cpsc310");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			sections: [],
		});
	});

	it("DELETE /api/v1/orgs/nonexistent/courses/cpsc310 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).delete("/api/v1/orgs/nonexistent/courses/cpsc310");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("DELETE /api/v1/orgs/ubc/courses/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).delete("/api/v1/orgs/ubc/courses/nonexistent");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});
});

describe("REST API v1 sections endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	//PUT section -------------------------------------
	it("PUT /api/v1/orgs/ubc/courses/cpsc310/sections/25w201 with body should respond with status CREATED and body section data; then respond with status NO_CONTENT if section exists", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		expect(res).to.have.property("status", CREATED);
		expect(res.body).to.eql({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w201", course: "/api/v1/orgs/ubc/courses/cpsc310" },
		});

		const res2 = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		expect(res2).to.have.property("status", NO_CONTENT);
	});

	it("PUT /api/v1/orgs/ubc/courses/cpsc310/sections/25w201 with empty body should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({});
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: {
				instructor: "required but missing",
				year: "required but missing",
				avg: "required but missing",
				pass: "required but missing",
				fail: "required but missing",
				audit: "required but missing",
			},
		});
	});

	it("PUT /api/v1/orgs/ubc/courses/cpsc310/sections/25w201 with data violating lower bounds should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: 5,
			year: 1899,
			avg: -1,
			pass: -160,
			fail: -2,
			audit: 0,
		});
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: {
				instructor: "expected a string",
				year: "expected a number between 1900 and 2099",
				avg: "expected a number between 0 and 100",
				pass: "expected a number >= 0",
				fail: "expected a number >= 0",
			},
		});
	});

	it("PUT /api/v1/orgs/ubc/courses/cpsc310/sections/25w201 with data violating upper bounds should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: "",
			year: 2100,
			avg: 101,
			pass: 0,
			fail: 100,
			audit: 100,
		});
		expect(res).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res.body).to.eql({
			error: "Validation failed",
			fields: {
				year: "expected a number between 1900 and 2099",
				avg: "expected a number between 0 and 100",
			},
		});
	});

	it("PUT /api/v1/orgs/nonexistent/courses/cpsc310/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).put("/api/v1/orgs/nonexistent/courses/cpsc310/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("PUT /api/v1/orgs/ubc/courses/nonexistent/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).put("/api/v1/orgs/ubc/courses/nonexistent/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	// GET section -------------------------------------
	it("GET /api/v1/orgs/ubc/courses/cpsc310/sections/25w201 after creation should respond with status OK and body section data", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		const res = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w201", course: "/api/v1/orgs/ubc/courses/cpsc310" },
		});
	});

	it("GET /api/v1/orgs/nonexistent/courses/cpsc310/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get("/api/v1/orgs/nonexistent/courses/cpsc310/sections/25w201");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("GET /api/v1/orgs/ubc/courses/nonexistent/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses/nonexistent/sections/25w201");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	it("GET /api/v1/orgs/ubc/courses/cpsc310/sections/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310/sections/nonexistent");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no section with id 'nonexistent'",
		});
	});

	// GET sections -------------------------------------
	it("GET /api/v1/orgs/ubc/courses/cpsc310/sections when CPSC310 exists should respond with status OK and a body empty array", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310/sections");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql([]);
	});

	it("GET /api/v1/orgs/ubc/courses/nonexistent/sections should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).get("/api/v1/orgs/ubc/courses/nonexistent/sections");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	it("GET /api/v1/orgs/nonexistent/courses/cpsc310/sections should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get("/api/v1/orgs/nonexistent/courses/cpsc310/sections");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("GET /api/v1/orgs/ubc/courses/cpsc310/sections after creating two sections should respond with status OK and a body array of two sections", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w202").send({
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
		});
		const res = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310/sections");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.have.deep.members([
			{
				id: "25w201",
				instructor: "smith, john",
				year: 2025,
				avg: 75,
				pass: 160,
				fail: 2,
				audit: 1,
				links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w201", course: "/api/v1/orgs/ubc/courses/cpsc310" },
			},
			{
				id: "25w202",
				instructor: "doe, jane",
				year: 2025,
				avg: 85.6,
				pass: 150,
				fail: 5,
				audit: 0,
				links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w202", course: "/api/v1/orgs/ubc/courses/cpsc310" },
			},
		]);
	});

	// DELETE section -------------------------------------
	it("DELETE /api/v1/orgs/ubc/courses/cpsc310/sections/25w201 after creation should respond with status OK and body section data", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		const res = await request(app).delete("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201");
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
	});

	it("DELETE /api/v1/orgs/nonexistent/courses/cpsc310/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).delete("/api/v1/orgs/nonexistent/courses/cpsc310/sections/25w201");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no org with id 'nonexistent'",
		});
	});

	it("DELETE /api/v1/orgs/ubc/courses/nonexistent/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		const res = await request(app).delete("/api/v1/orgs/ubc/courses/nonexistent/sections/25w201");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	it("DELETE /api/v1/orgs/ubc/courses/cpsc310/sections/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).delete("/api/v1/orgs/ubc/courses/cpsc310/sections/nonexistent");
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no section with id 'nonexistent'",
		});
	});
});

describe("REST API v1 comprehensive test", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	// Comprehensive tests -------------------------------------
	it("Comprehensive test: create 2 orgs, 2 courses, 2 sections and retrieve them", async () => {
		// Create org 1
		const orgRes = await request(app).put("/api/v1/orgs/ubc").send({ name: "UBC" });
		expect(orgRes).to.have.property("status", CREATED);
		expect(orgRes.body).to.eql({
			id: "ubc",
			name: "UBC",
			links: { self: "/api/v1/orgs/ubc", courses: [] },
		});
		// Create org 2
		const orgRes2 = await request(app).put("/api/v1/orgs/sfu").send({ name: "SFU" });
		expect(orgRes2).to.have.property("status", CREATED);
		expect(orgRes2.body).to.eql({
			id: "sfu",
			name: "SFU",
			links: { self: "/api/v1/orgs/sfu", courses: [] },
		});

		// Create course 1 under org 1
		const courseRes = await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		expect(courseRes).to.have.property("status", CREATED);
		expect(courseRes.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310", org: "/api/v1/orgs/ubc", sections: [] },
		});

		// Create course 2 under org 1
		const courseRes2 = await request(app)
			.put("/api/v1/orgs/ubc/courses/math200")
			.send({ title: "Calculus III", dept: "MATH", code: "200" });
		expect(courseRes2).to.have.property("status", CREATED);
		expect(courseRes2.body).to.eql({
			id: "math200",
			title: "Calculus III",
			dept: "MATH",
			code: "200",
			links: { self: "/api/v1/orgs/ubc/courses/math200", org: "/api/v1/orgs/ubc", sections: [] },
		});

		// Create section 1 under course 1
		const sectionRes = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201").send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		expect(sectionRes).to.have.property("status", CREATED);
		expect(sectionRes.body).to.eql({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w201", course: "/api/v1/orgs/ubc/courses/cpsc310" },
		});

		// Create section 2 under course 1
		const sectionRes2 = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w202").send({
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
		});
		expect(sectionRes2).to.have.property("status", CREATED);
		expect(sectionRes2.body).to.eql({
			id: "25w202",
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w202", course: "/api/v1/orgs/ubc/courses/cpsc310" },
		});

		// no errors up until here
		// Retrieve orgs
		const getOrgsRes = await request(app).get("/api/v1/orgs");
		expect(getOrgsRes).to.have.property("status", OK);
		expect(getOrgsRes.body).to.have.length(2);
		const o1 = getOrgsRes.body.find((o: any) => o.id === "ubc");
		const o2 = getOrgsRes.body.find((o: any) => o.id === "sfu");
		expect(o1).to.include({
			id: "ubc",
			name: "UBC",
		});
		expect(o1.links).to.deep.include({ self: "/api/v1/orgs/ubc" });
		expect(o1.links.courses).to.have.deep.members([
			"/api/v1/orgs/ubc/courses/cpsc310",
			"/api/v1/orgs/ubc/courses/math200",
		]);

		expect(o2).to.deep.include({
			id: "sfu",
			name: "SFU",
		});
		expect(o2.links).to.deep.include({ self: "/api/v1/orgs/sfu", courses: [] });

		// Retrieve courses under org 1
		const getCoursesRes = await request(app).get("/api/v1/orgs/ubc/courses");
		expect(getCoursesRes).to.have.property("status", OK);
		expect(getCoursesRes.body).to.have.length(2);
		const c1 = getCoursesRes.body.find((c: any) => c.id === "cpsc310");
		const c2 = getCoursesRes.body.find((c: any) => c.id === "math200");
		expect(c1).to.deep.include({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
		});
		expect(c1.links).to.deep.include({
			self: "/api/v1/orgs/ubc/courses/cpsc310",
			org: "/api/v1/orgs/ubc",
		});
		expect(c1.links.sections).to.have.deep.members([
			"/api/v1/orgs/ubc/courses/cpsc310/sections/25w201",
			"/api/v1/orgs/ubc/courses/cpsc310/sections/25w202",
		]);

		expect(c2).to.deep.include({
			id: "math200",
			title: "Calculus III",
			dept: "MATH",
			code: "200",
		});
		expect(c2.links).to.deep.include({
			self: "/api/v1/orgs/ubc/courses/math200",
			org: "/api/v1/orgs/ubc",
			sections: [],
		});

		// Retrieve sections under course 1
		const getSectionsRes = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310/sections");
		expect(getSectionsRes).to.have.property("status", OK);
		expect(getSectionsRes.body).to.have.deep.members([
			{
				id: "25w201",
				instructor: "smith, john",
				year: 2025,
				avg: 75,
				pass: 160,
				fail: 2,
				audit: 1,
				links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w201", course: "/api/v1/orgs/ubc/courses/cpsc310" },
			},
			{
				id: "25w202",
				instructor: "doe, jane",
				year: 2025,
				avg: 85.6,
				pass: 150,
				fail: 5,
				audit: 0,
				links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w202", course: "/api/v1/orgs/ubc/courses/cpsc310" },
			},
		]);

		// Delete section 1 from course 1
		const deleteSectionRes = await request(app).delete("/api/v1/orgs/ubc/courses/cpsc310/sections/25w201");
		expect(deleteSectionRes).to.have.property("status", OK);
		expect(deleteSectionRes.body).to.deep.include({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});

		// Retrieve sections under course 1 again
		const getSectionsRes2 = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310/sections");
		expect(getSectionsRes2).to.have.property("status", OK);
		expect(getSectionsRes2.body).to.have.deep.members([
			{
				id: "25w202",
				instructor: "doe, jane",
				year: 2025,
				avg: 85.6,
				pass: 150,
				fail: 5,
				audit: 0,
				links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w202", course: "/api/v1/orgs/ubc/courses/cpsc310" },
			},
		]);

		// Delete course 2 from org 1
		const deleteCourseRes = await request(app).delete("/api/v1/orgs/ubc/courses/math200");
		expect(deleteCourseRes).to.have.property("status", OK);
		expect(deleteCourseRes.body).to.deep.include({
			id: "math200",
			title: "Calculus III",
			dept: "MATH",
			code: "200",
			sections: [],
		});

		// Retrieve courses under org 1 again
		const getCoursesRes2 = await request(app).get("/api/v1/orgs/ubc/courses");
		expect(getCoursesRes2).to.have.property("status", OK);
		expect(getCoursesRes2.body).to.have.deep.members([
			{
				id: "cpsc310",
				title: "Introduction to Software Engineering",
				dept: "CPSC",
				code: "310",
				links: {
					self: "/api/v1/orgs/ubc/courses/cpsc310",
					org: "/api/v1/orgs/ubc",
					sections: ["/api/v1/orgs/ubc/courses/cpsc310/sections/25w202"],
				},
			},
		]);

		// Delete org 2
		const deleteOrgRes = await request(app).delete("/api/v1/orgs/sfu");
		expect(deleteOrgRes).to.have.property("status", OK);
		expect(deleteOrgRes.body).to.deep.include({
			id: "sfu",
			name: "SFU",
			courses: [],
		});

		// Retrieve orgs again
		const getOrgsRes2 = await request(app).get("/api/v1/orgs");
		expect(getOrgsRes2).to.have.property("status", OK);
		expect(getOrgsRes2.body).to.have.deep.members([
			{
				id: "ubc",
				name: "UBC",
				links: { self: "/api/v1/orgs/ubc", courses: ["/api/v1/orgs/ubc/courses/cpsc310"] },
			},
		]);

		// Update section 2 under course 1
		const updateSectionRes = await request(app).put("/api/v1/orgs/ubc/courses/cpsc310/sections/25w202").send({
			instructor: "doe, jane",
			year: 2025,
			avg: 90.2,
			pass: 155,
			fail: 3,
			audit: 0,
		});
		expect(updateSectionRes).to.have.property("status", NO_CONTENT);

		// Retrieve section 2 under course 1 again
		const getSectionRes = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310/sections/25w202");
		expect(getSectionRes).to.have.property("status", OK);
		expect(getSectionRes.body.avg).to.be.closeTo(90.2, 0.001);
		expect(getSectionRes.body).to.deep.include({
			id: "25w202",
			instructor: "doe, jane",
			year: 2025,
			pass: 155,
			fail: 3,
			audit: 0,
			links: { self: "/api/v1/orgs/ubc/courses/cpsc310/sections/25w202", course: "/api/v1/orgs/ubc/courses/cpsc310" },
		});

		// Update course 1 under org 1
		const updateCourseRes = await request(app)
			.put("/api/v1/orgs/ubc/courses/cpsc310")
			.send({ title: "Intro to Software Engineering", dept: "Computer Science", code: "310" });
		expect(updateCourseRes).to.have.property("status", NO_CONTENT);

		// Retrieve course 1 under org 1 again
		const getCourseRes = await request(app).get("/api/v1/orgs/ubc/courses/cpsc310");
		expect(getCourseRes).to.have.property("status", OK);
		expect(getCourseRes.body).to.deep.include({
			id: "cpsc310",
			title: "Intro to Software Engineering",
			dept: "Computer Science",
			code: "310",
			links: {
				self: "/api/v1/orgs/ubc/courses/cpsc310",
				org: "/api/v1/orgs/ubc",
				sections: ["/api/v1/orgs/ubc/courses/cpsc310/sections/25w202"],
			},
		});

		// Update org 1
		const updateOrgRes = await request(app)
			.put("/api/v1/orgs/ubc")
			.send({ name: "The University of British Columbia" });
		expect(updateOrgRes).to.have.property("status", NO_CONTENT);

		// Retrieve org 1 again
		const getOrgRes = await request(app).get("/api/v1/orgs/ubc");
		expect(getOrgRes).to.have.property("status", OK);
		expect(getOrgRes.body).to.deep.include({
			id: "ubc",
			name: "The University of British Columbia",
			links: { self: "/api/v1/orgs/ubc", courses: ["/api/v1/orgs/ubc/courses/cpsc310"] },
		});
	});
});
