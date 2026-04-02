import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";

const {
	OK, // 200
	// Other common codes are:
	CREATED, // 201
	NO_CONTENT, // 204
	NOT_FOUND, // 404
	UNPROCESSABLE_ENTITY, // 422
	BAD_REQUEST, // 400
} = StatusCodes;

// Do not change datadir
const datadir = "./data" as const;
const API_PREFIX = "/api/v1";

describe("REST API v1 sections endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	//PUT section -------------------------------------
	it("PUT ${API_PREFIX}/courses/cpsc310/sections/25w201 with body should respond with status CREATED and body section data; then respond with status NO_CONTENT if section exists", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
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
			links: { self: `${API_PREFIX}/courses/cpsc310/sections/25w201`, course: `${API_PREFIX}/courses/cpsc310` },
		});

		const res2 = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		expect(res2).to.have.property("status", NO_CONTENT);
	});

	it("PUT ${API_PREFIX}/courses/cpsc310/sections/25w201 with empty body should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({});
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

	it("PUT ${API_PREFIX}/courses/cpsc310/sections/25w201 with data violating lower bounds should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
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

	it("PUT ${API_PREFIX}/courses/cpsc310/sections/25w201 with data violating upper bounds should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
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

	it("PUT ${API_PREFIX}/courses/nonexistent/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).put(`${API_PREFIX}/courses/nonexistent/sections/25w201`).send({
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
	it("GET ${API_PREFIX}/courses/cpsc310/sections/25w201 after creation should respond with status OK and body section data", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections/25w201`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
			links: { self: `${API_PREFIX}/courses/cpsc310/sections/25w201`, course: `${API_PREFIX}/courses/cpsc310` },
		});
	});

	it("GET ${API_PREFIX}/courses/nonexistent/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get(`${API_PREFIX}/courses/nonexistent/sections/25w201`);
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	it("GET ${API_PREFIX}/courses/cpsc310/sections/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections/nonexistent`);
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no section with id 'nonexistent'",
		});
	});

	// GET sections -------------------------------------
	it("GET ${API_PREFIX}/courses/cpsc310/sections?limit=2&offset=0 when CPSC310 exists should respond with status OK and an empty body item array", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=2&offset=0`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [],
			total: 0,
			limit: 2,
			offset: 0,
		});
	});

	it("GET ${API_PREFIX}/courses/nonexistent/sections?limit=2&offset=0 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get(`${API_PREFIX}/courses/nonexistent/sections?limit=2&offset=0`);
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	it("GET ${API_PREFIX}/courses/cpsc310/sections with no params should respond using default params with status OK and the correct items", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w202`).send({
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});

		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "25w201",
					instructor: "smith, john",
					year: 2025,
					avg: 75,
					pass: 160,
					fail: 2,
					audit: 1,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w201`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
				{
					id: "25w202",
					instructor: "doe, jane",
					year: 2025,
					avg: 85.6,
					pass: 150,
					fail: 5,
					audit: 0,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w202`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
			],
			total: 2,
			limit: 100,
			offset: 0,
		});
	});

	it("GET ${API_PREFIX}/courses/cpsc310/sections with only limit should default offset to 0", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w202`).send({
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});

		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=1`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "25w201",
					instructor: "smith, john",
					year: 2025,
					avg: 75,
					pass: 160,
					fail: 2,
					audit: 1,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w201`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
			],
			total: 2,
			limit: 1,
			offset: 0,
		});
	});

	it("GET ${API_PREFIX}/courses/cpsc310/sections with only offset should default limit to 100", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w202`).send({
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});

		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?offset=1`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "25w202",
					instructor: "doe, jane",
					year: 2025,
					avg: 85.6,
					pass: 150,
					fail: 5,
					audit: 0,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w202`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
			],
			total: 2,
			limit: 100,
			offset: 1,
		});
	});

	it("GET ${API_PREFIX}/courses/cpsc310/sections?limit=2&sections=varying offsets should respond with status OK and the correct items (ordered by id)", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w202`).send({
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w203`).send({
			instructor: "lee, alice",
			year: 2025,
			avg: 90,
			pass: 170,
			fail: 1,
			audit: 0,
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w205`).send({
			instructor: "garcia, maria",
			year: 2025,
			avg: 70,
			pass: 130,
			fail: 20,
			audit: 5,
		});
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w204`).send({
			instructor: "kim, bob",
			year: 2025,
			avg: 80,
			pass: 140,
			fail: 10,
			audit: 2,
		});
		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=2&offset=0`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "25w201",
					instructor: "smith, john",
					year: 2025,
					avg: 75,
					pass: 160,
					fail: 2,
					audit: 1,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w201`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
				{
					id: "25w202",
					instructor: "doe, jane",
					year: 2025,
					avg: 85.6,
					pass: 150,
					fail: 5,
					audit: 0,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w202`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
			],
			total: 5,
			limit: 2,
			offset: 0,
		});

		const res2 = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=2&offset=2`);
		expect(res2).to.have.property("status", OK);
		expect(res2.body).to.eql({
			items: [
				{
					id: "25w203",
					instructor: "lee, alice",
					year: 2025,
					avg: 90,
					pass: 170,
					fail: 1,
					audit: 0,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w203`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
				{
					id: "25w204",
					instructor: "kim, bob",
					year: 2025,
					avg: 80,
					pass: 140,
					fail: 10,
					audit: 2,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w204`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
			],
			total: 5,
			limit: 2,
			offset: 2,
		});

		const res3 = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=2&offset=4`);
		expect(res3).to.have.property("status", OK);
		expect(res3.body).to.eql({
			items: [
				{
					id: "25w205",
					instructor: "garcia, maria",
					year: 2025,
					avg: 70,
					pass: 130,
					fail: 20,
					audit: 5,
					links: {
						self: `${API_PREFIX}/courses/cpsc310/sections/25w205`,
						course: `${API_PREFIX}/courses/cpsc310`,
					},
				},
			],
			total: 5,
			limit: 2,
			offset: 4,
		});
	});

	it("GET ${API_PREFIX}/courses/cpsc310/sections? with limit outside of [1,5000] or offset < 0 should respond with status BAD_REQUEST and body error message", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=0&offset=0`);
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
			},
		});

		const res2 = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=5001&offset=0`);
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
			},
		});

		const res3 = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=abc&offset=def`);
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
				offset: "expected an integer >= 0",
			},
		});

		const res4 = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=5000&offset=-1`);
		expect(res4).to.have.property("status", BAD_REQUEST);
		expect(res4.body).to.eql({
			error: "Invalid request parameters",
			params: {
				offset: "expected an integer >= 0",
			},
		});

		const res5 = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=1&offset=0.5`);
		expect(res5).to.have.property("status", BAD_REQUEST);
		expect(res5.body).to.eql({
			error: "Invalid request parameters",
			params: {
				offset: "expected an integer >= 0",
			},
		});

		const res6 = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections?limit=1.5&offset=0`);
		expect(res6).to.have.property("status", BAD_REQUEST);
		expect(res6.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
			},
		});
	});

	// DELETE section -------------------------------------
	it("DELETE ${API_PREFIX}/courses/cpsc310/sections/25w201 after creation should respond with status OK and body section data", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		const res = await request(app).delete(`${API_PREFIX}/courses/cpsc310/sections/25w201`);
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

	it("DELETE ${API_PREFIX}/courses/nonexistent/sections/25w201 should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).delete(`${API_PREFIX}/courses/nonexistent/sections/25w201`);
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	it("DELETE ${API_PREFIX}/courses/cpsc310/sections/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).delete(`${API_PREFIX}/courses/cpsc310/sections/nonexistent`);
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no section with id 'nonexistent'",
		});
	});
});
