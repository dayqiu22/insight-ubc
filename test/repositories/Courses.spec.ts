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

describe("REST API v1 courses endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	// PUT course -------------------------------------
	it("PUT ${API_PREFIX}/courses/cpsc310 with body should respond with status CREATED and body course data; then respond with status NO_CONTENT if course exists", async () => {
		const res = await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		expect(res).to.have.property("status", CREATED);
		expect(res.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			links: { self: `${API_PREFIX}/courses/cpsc310`, sections: `${API_PREFIX}/courses/cpsc310/sections` },
		});

		const res2 = await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		expect(res2).to.have.property("status", NO_CONTENT);
	});

	it("PUT ${API_PREFIX}/courses/cpsc310 with incorrect bodies should respond with status UNPROCESSABLE_ENTITY and body error message", async () => {
		const res1 = await request(app).put(`${API_PREFIX}/courses/cpsc310`).send({});
		expect(res1).to.have.property("status", UNPROCESSABLE_ENTITY);
		expect(res1.body).to.eql({
			error: "Validation failed",
			fields: {
				title: "required but missing",
				dept: "required but missing",
				code: "required but missing",
			},
		});

		const res2 = await request(app).put(`${API_PREFIX}/courses/cpsc310`).send({ title: 123, dept: " ", code: 310 });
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
	it("GET ${API_PREFIX}/courses/cpsc310 after creation should respond with status OK and body course data", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).get(`${API_PREFIX}/courses/cpsc310`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			links: { self: `${API_PREFIX}/courses/cpsc310`, sections: `${API_PREFIX}/courses/cpsc310/sections` },
		});
	});

	it("GET ${API_PREFIX}/courses/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).get(`${API_PREFIX}/courses/nonexistent`);
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});

	// GET courses -------------------------------------
	it("GET ${API_PREFIX}/courses?limit=2&offset=0 should respond with status OK and an empty itme array", async () => {
		const res = await request(app).get(`${API_PREFIX}/courses?limit=2&offset=0`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [],
			total: 0,
			limit: 2,
			offset: 0,
		});
	});

	it("GET ${API_PREFIX}/courses with no params should respond using default params with status OK and the correct items", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/math200`).send({ title: "Calculus III", dept: "MATH", code: "200" });
		const res = await request(app).get(`${API_PREFIX}/courses`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "cpsc310",
					title: "Introduction to Software Engineering",
					dept: "CPSC",
					code: "310",
					links: {
						self: `${API_PREFIX}/courses/cpsc310`,
						sections: `${API_PREFIX}/courses/cpsc310/sections`,
					},
				},
				{
					id: "math200",
					title: "Calculus III",
					dept: "MATH",
					code: "200",
					links: {
						self: `${API_PREFIX}/courses/math200`,
						sections: `${API_PREFIX}/courses/math200/sections`,
					},
				},
			],
			total: 2,
			limit: 100,
			offset: 0,
		});
	});

	it("GET ${API_PREFIX}/courses with only limit should default offset to 0", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/math200`).send({ title: "Calculus III", dept: "MATH", code: "200" });

		const res = await request(app).get(`${API_PREFIX}/courses?limit=1`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "cpsc310",
					title: "Introduction to Software Engineering",
					dept: "CPSC",
					code: "310",
					links: {
						self: `${API_PREFIX}/courses/cpsc310`,
						sections: `${API_PREFIX}/courses/cpsc310/sections`,
					},
				},
			],
			total: 2,
			limit: 1,
			offset: 0,
		});
	});

	it("GET ${API_PREFIX}/courses with only offset should default limit to 100", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/math200`).send({ title: "Calculus III", dept: "MATH", code: "200" });

		const res = await request(app).get(`${API_PREFIX}/courses?offset=1`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "math200",
					title: "Calculus III",
					dept: "MATH",
					code: "200",
					links: {
						self: `${API_PREFIX}/courses/math200`,
						sections: `${API_PREFIX}/courses/math200/sections`,
					},
				},
			],
			total: 2,
			limit: 100,
			offset: 1,
		});
	});

	it("GET ${API_PREFIX}/courses?limit=2&sections=varying offsets should respond with status OK and the correct items (ordered by id)", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		await request(app).put(`${API_PREFIX}/courses/math200`).send({ title: "Calculus III", dept: "MATH", code: "200" });
		await request(app)
			.put(`${API_PREFIX}/courses/phys101`)
			.send({ title: "Dynamics and Kinematics", dept: "PHYS", code: "101" });
		await request(app)
			.put(`${API_PREFIX}/courses/engl150`)
			.send({ title: "English Literature", dept: "ENGL", code: "150" });
		await request(app).put(`${API_PREFIX}/courses/hist210`).send({ title: "World History", dept: "HIST", code: "210" });
		const res = await request(app).get(`${API_PREFIX}/courses?limit=2&offset=0`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			items: [
				{
					id: "cpsc310",
					title: "Introduction to Software Engineering",
					dept: "CPSC",
					code: "310",
					links: {
						self: `${API_PREFIX}/courses/cpsc310`,
						sections: `${API_PREFIX}/courses/cpsc310/sections`,
					},
				},
				{
					id: "engl150",
					title: "English Literature",
					dept: "ENGL",
					code: "150",
					links: {
						self: `${API_PREFIX}/courses/engl150`,
						sections: `${API_PREFIX}/courses/engl150/sections`,
					},
				},
			],
			total: 5,
			limit: 2,
			offset: 0,
		});

		const res2 = await request(app).get(`${API_PREFIX}/courses?limit=2&offset=2`);
		expect(res2).to.have.property("status", OK);
		expect(res2.body).to.eql({
			items: [
				{
					id: "hist210",
					title: "World History",
					dept: "HIST",
					code: "210",
					links: {
						self: `${API_PREFIX}/courses/hist210`,
						sections: `${API_PREFIX}/courses/hist210/sections`,
					},
				},
				{
					id: "math200",
					title: "Calculus III",
					dept: "MATH",
					code: "200",
					links: {
						self: `${API_PREFIX}/courses/math200`,
						sections: `${API_PREFIX}/courses/math200/sections`,
					},
				},
			],
			total: 5,
			limit: 2,
			offset: 2,
		});

		const res3 = await request(app).get(`${API_PREFIX}/courses?limit=2&offset=4`);
		expect(res3).to.have.property("status", OK);
		expect(res3.body).to.eql({
			items: [
				{
					id: "phys101",
					title: "Dynamics and Kinematics",
					dept: "PHYS",
					code: "101",
					links: {
						self: `${API_PREFIX}/courses/phys101`,
						sections: `${API_PREFIX}/courses/phys101/sections`,
					},
				},
			],
			total: 5,
			limit: 2,
			offset: 4,
		});
	});

	it("GET ${API_PREFIX}/courses? with limit outside of [1,5000] or offset < 0 should respond with status BAD_REQUEST and body error message", async () => {
		const res = await request(app).get(`${API_PREFIX}/courses?limit=0&offset=0`);
		expect(res).to.have.property("status", BAD_REQUEST);
		expect(res.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
			},
		});

		const res2 = await request(app).get(`${API_PREFIX}/courses?limit=5001&offset=0`);
		expect(res2).to.have.property("status", BAD_REQUEST);
		expect(res2.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
			},
		});

		const res3 = await request(app).get(`${API_PREFIX}/courses?limit=abc&offset=def`);
		expect(res3).to.have.property("status", BAD_REQUEST);
		expect(res3.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
				offset: "expected an integer >= 0",
			},
		});

		const res4 = await request(app).get(`${API_PREFIX}/courses?limit=5000&offset=-1`);
		expect(res4).to.have.property("status", BAD_REQUEST);
		expect(res4.body).to.eql({
			error: "Invalid request parameters",
			params: {
				offset: "expected an integer >= 0",
			},
		});

		const res5 = await request(app).get(`${API_PREFIX}/courses?limit=1&offset=0.5`);
		expect(res5).to.have.property("status", BAD_REQUEST);
		expect(res5.body).to.eql({
			error: "Invalid request parameters",
			params: {
				offset: "expected an integer >= 0",
			},
		});

		const res6 = await request(app).get(`${API_PREFIX}/courses?limit=1.5&offset=0`);
		expect(res6).to.have.property("status", BAD_REQUEST);
		expect(res6.body).to.eql({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
			},
		});
	});

	// DELETE course -------------------------------------
	it("DELETE ${API_PREFIX}/courses/cpsc310 after creation should respond with status OK and body course data", async () => {
		await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		const res = await request(app).delete(`${API_PREFIX}/courses/cpsc310`);
		expect(res).to.have.property("status", OK);
		expect(res.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			sections: 0,
		});
	});

	it("DELETE ${API_PREFIX}/courses/nonexistent should respond with status NOT_FOUND and body error message", async () => {
		const res = await request(app).delete(`${API_PREFIX}/courses/nonexistent`);
		expect(res).to.have.property("status", NOT_FOUND);
		expect(res.body).to.eql({
			error: "Not found",
			message: "no course with id 'nonexistent'",
		});
	});
});
