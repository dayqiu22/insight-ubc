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

describe("REST API v1 comprehensive test", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	// Comprehensive tests -------------------------------------
	it("Comprehensive test: create 2 courses, 2 sections and retrieve them", async () => {
		// Create course 1
		const createCourse1Res = await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Introduction to Software Engineering", dept: "CPSC", code: "310" });
		expect(createCourse1Res).to.have.property("status", CREATED);
		expect(createCourse1Res.body).to.eql({
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
			links: { self: `${API_PREFIX}/courses/cpsc310`, sections: `${API_PREFIX}/courses/cpsc310/sections` },
		});

		// Create course 2
		const createCourse2Res = await request(app)
			.put(`${API_PREFIX}/courses/math200`)
			.send({ title: "Calculus III", dept: "MATH", code: "200" });
		expect(createCourse2Res).to.have.property("status", CREATED);
		expect(createCourse2Res.body).to.eql({
			id: "math200",
			title: "Calculus III",
			dept: "MATH",
			code: "200",
			links: { self: `${API_PREFIX}/courses/math200`, sections: `${API_PREFIX}/courses/math200/sections` },
		});

		// Create section 1 under course 1
		const createSection1Res = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w201`).send({
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});
		expect(createSection1Res).to.have.property("status", CREATED);
		expect(createSection1Res.body).to.eql({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
			links: { self: `${API_PREFIX}/courses/cpsc310/sections/25w201`, course: `${API_PREFIX}/courses/cpsc310` },
		});

		// Create section 2 under course 1
		const createSection2Res = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w202`).send({
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
		});
		expect(createSection2Res).to.have.property("status", CREATED);
		expect(createSection2Res.body).to.eql({
			id: "25w202",
			instructor: "doe, jane",
			year: 2025,
			avg: 85.6,
			pass: 150,
			fail: 5,
			audit: 0,
			links: { self: `${API_PREFIX}/courses/cpsc310/sections/25w202`, course: `${API_PREFIX}/courses/cpsc310` },
		});

		// Retrieve courses
		const getCoursesRes = await request(app).get(`${API_PREFIX}/courses?limit=2&offset=0`);
		expect(getCoursesRes).to.have.property("status", OK);
		expect(getCoursesRes.body).to.deep.include({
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
			limit: 2,
			offset: 0,
		});

		// Retrieve sections under course 1
		const getSectionsRes = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections/?limit=2&offset=0`);
		expect(getSectionsRes).to.have.property("status", OK);
		expect(getSectionsRes.body).to.deep.include({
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
			limit: 2,
			offset: 0,
		});

		// Delete section 1 from course 1
		const deleteSection1Res = await request(app).delete(`${API_PREFIX}/courses/cpsc310/sections/25w201`);
		expect(deleteSection1Res).to.have.property("status", OK);
		expect(deleteSection1Res.body).to.deep.include({
			id: "25w201",
			instructor: "smith, john",
			year: 2025,
			avg: 75,
			pass: 160,
			fail: 2,
			audit: 1,
		});

		// Retrieve sections under course 1 again
		const getSectionsResAgain = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections/?limit=2&offset=0`);
		expect(getSectionsResAgain).to.have.property("status", OK);
		expect(getSectionsResAgain.body).to.deep.include({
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
			total: 1,
			limit: 2,
			offset: 0,
		});

		// Delete course 2
		const deleteCourse2Res = await request(app).delete(`${API_PREFIX}/courses/math200`);
		expect(deleteCourse2Res).to.have.property("status", OK);
		expect(deleteCourse2Res.body).to.deep.include({
			id: "math200",
			title: "Calculus III",
			dept: "MATH",
			code: "200",
			sections: 0,
		});

		// Retrieve courses again
		const getCoursesResAgain = await request(app).get(`${API_PREFIX}/courses?limit=2&offset=0`);
		expect(getCoursesResAgain).to.have.property("status", OK);
		expect(getCoursesResAgain.body).to.deep.include({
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
			total: 1,
			limit: 2,
			offset: 0,
		});

		// Update section 2 under course 1
		const updateSection2Res = await request(app).put(`${API_PREFIX}/courses/cpsc310/sections/25w202`).send({
			instructor: "doe, jane",
			year: 2025,
			avg: 90.2,
			pass: 155,
			fail: 3,
			audit: 0,
		});
		expect(updateSection2Res).to.have.property("status", NO_CONTENT);

		// Retrieve section 2 under course 1 again
		const getSection2Res = await request(app).get(`${API_PREFIX}/courses/cpsc310/sections/25w202`);
		expect(getSection2Res).to.have.property("status", OK);
		expect(getSection2Res.body.avg).to.be.closeTo(90.2, 0.001);
		expect(getSection2Res.body).to.deep.include({
			id: "25w202",
			instructor: "doe, jane",
			year: 2025,
			pass: 155,
			fail: 3,
			audit: 0,
			links: { self: `${API_PREFIX}/courses/cpsc310/sections/25w202`, course: `${API_PREFIX}/courses/cpsc310` },
		});

		// Update course 1
		const updateCourse1Res = await request(app)
			.put(`${API_PREFIX}/courses/cpsc310`)
			.send({ title: "Intro to Software Engineering", dept: "Computer Science", code: "310" });
		expect(updateCourse1Res).to.have.property("status", NO_CONTENT);

		// Retrieve course 1 again
		const getCourse1Res = await request(app).get(`${API_PREFIX}/courses/cpsc310`);
		expect(getCourse1Res).to.have.property("status", OK);
		expect(getCourse1Res.body).to.deep.include({
			id: "cpsc310",
			title: "Intro to Software Engineering",
			dept: "Computer Science",
			code: "310",
			links: {
				self: `${API_PREFIX}/courses/cpsc310`,
				sections: `${API_PREFIX}/courses/cpsc310/sections`,
			},
		});

		// Delete course 1
		const deleteCourse1Res = await request(app).delete(`${API_PREFIX}/courses/cpsc310`);
		expect(deleteCourse1Res).to.have.property("status", OK);
		expect(deleteCourse1Res.body).to.deep.include({
			id: "cpsc310",
			title: "Intro to Software Engineering",
			dept: "Computer Science",
			code: "310",
			sections: 1,
		});
	});
});
