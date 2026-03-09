import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";

const { OK, CREATED, NO_CONTENT, NOT_FOUND, UNPROCESSABLE_ENTITY, BAD_REQUEST } = StatusCodes;

const datadir = "./data" as const;
const API_PREFIX = "/api/v2";
type SupertestResponse = import("supertest").Response;

const createBuilding = async (app: Application, id: string): Promise<SupertestResponse> => {
	return request(app)
		.put(`${API_PREFIX}/buildings/${id}`)
		.send({
			name: `${id} Hall`,
			address: `${id} Address`,
			lat: 49.26,
			lon: -123.25,
		});
};

const createRoom = async (
	app: Application,
	building: string,
	room: string,
	overrides: Partial<{
		building: string;
		number: string;
		type: string;
		furniture: string;
		href: string;
		seats: number;
	}> = {}
): Promise<SupertestResponse> => {
	const defaultNumber = room.split("_")[1] ?? room;
	return request(app)
		.put(`${API_PREFIX}/buildings/${building}/rooms/${room}`)
		.send({
			building,
			number: defaultNumber,
			type: "Small Group",
			furniture: "Classroom-Movable Tables & Chairs",
			href: `http://students.ubc.ca/rooms/${room}`,
			seats: 40,
			...overrides,
		});
};

describe("REST API v2 rooms endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("room routes return the parent building 404 when the building does not exist", async () => {
		const res = await request(app).get(`${API_PREFIX}/buildings/DMP/rooms`);
		expect(res.status).to.equal(NOT_FOUND);
		expect(res.body).to.deep.equal({
			error: "Not found",
			message: "no building with id 'DMP'",
		});
	});

	it("GET /api/v2/buildings/{building}/rooms returns an empty paginated list when the building has no rooms", async () => {
		await createBuilding(app, "DMP");
		const res = await request(app).get(`${API_PREFIX}/buildings/DMP/rooms?limit=2&offset=0`);
		expect(res.status).to.equal(OK);
		expect(res.body).to.deep.equal({
			items: [],
			total: 0,
			limit: 2,
			offset: 0,
		});
	});

	it("PUT /api/v2/buildings/{building}/rooms/{room} creates and then replaces a room", async () => {
		await createBuilding(app, "DMP");
		const createRes = await createRoom(app, "DMP", "DMP_101", {
			number: "101",
			seats: 40,
			type: "Open Design General Purpose",
		});
		expect(createRes.status).to.equal(CREATED);
		expect(createRes.body).to.deep.equal({
			id: "DMP_101",
			building: "DMP",
			number: "101",
			type: "Open Design General Purpose",
			furniture: "Classroom-Movable Tables & Chairs",
			href: "http://students.ubc.ca/rooms/DMP_101",
			seats: 40,
			links: {
				self: `${API_PREFIX}/buildings/DMP/rooms/DMP_101`,
				building: `${API_PREFIX}/buildings/DMP`,
			},
		});

		const replaceRes = await createRoom(app, "DMP", "DMP_101", {
			number: "101",
			seats: 80,
			type: "Tiered Large Group",
		});
		expect(replaceRes.status).to.equal(NO_CONTENT);

		const getRes = await request(app).get(`${API_PREFIX}/buildings/DMP/rooms/DMP_101`);
		expect(getRes.status).to.equal(OK);
		expect(getRes.body).to.deep.equal({
			id: "DMP_101",
			building: "DMP",
			number: "101",
			type: "Tiered Large Group",
			furniture: "Classroom-Movable Tables & Chairs",
			href: "http://students.ubc.ca/rooms/DMP_101",
			seats: 80,
			links: {
				self: `${API_PREFIX}/buildings/DMP/rooms/DMP_101`,
				building: `${API_PREFIX}/buildings/DMP`,
			},
		});
	});

	it("GET /api/v2/buildings/{building}/rooms/{room} returns 404 for a missing room", async () => {
		await createBuilding(app, "DMP");
		const res = await request(app).get(`${API_PREFIX}/buildings/DMP/rooms/DMP_999`);
		expect(res.status).to.equal(NOT_FOUND);
		expect(res.body).to.deep.equal({
			error: "Not found",
			message: "no room with id 'DMP_999'",
		});
	});

	it("GET /api/v2/buildings/{building}/rooms validates pagination parameters", async () => {
		await createBuilding(app, "DMP");
		const res = await request(app).get(`${API_PREFIX}/buildings/DMP/rooms?limit=0&offset=-1`);
		expect(res.status).to.equal(BAD_REQUEST);
		expect(res.body).to.deep.equal({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
				offset: "expected an integer >= 0",
			},
		});
	});

	it("PUT /api/v2/buildings/{building}/rooms/{room} validates required and typed body fields", async () => {
		await createBuilding(app, "DMP");
		const res = await request(app).put(`${API_PREFIX}/buildings/DMP/rooms/DMP_101`).send({
			building: "DMP",
			number: 101,
			href: false,
		});
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				number: "expected a string",
				type: "required but missing",
				furniture: "required but missing",
				href: "expected a string",
				seats: "required but missing",
			},
		});
	});

	it("PUT /api/v2/buildings/{building}/rooms/{room} rejects a body whose building does not match the parent path", async () => {
		await createBuilding(app, "DMP");
		const res = await createRoom(app, "DMP", "DMP_101", { building: "ORCH" });
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				building: "must match parent building in path",
			},
		});
	});

	it("PUT /api/v2/buildings/{building}/rooms/{room} rejects invalid seats values", async () => {
		await createBuilding(app, "DMP");
		const res = await createRoom(app, "DMP", "DMP_101", { seats: -1 });
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				seats: "expected a number >= 0",
			},
		});
	});

	it("DELETE /api/v2/buildings/{building}/rooms/{room} returns the deleted room data", async () => {
		await createBuilding(app, "DMP");
		await createRoom(app, "DMP", "DMP_101", {
			number: "101",
			seats: 40,
			type: "Open Design General Purpose",
		});

		const res = await request(app).delete(`${API_PREFIX}/buildings/DMP/rooms/DMP_101`);
		expect(res.status).to.equal(OK);
		expect(res.body).to.deep.equal({
			id: "DMP_101",
			building: "DMP",
			number: "101",
			type: "Open Design General Purpose",
			furniture: "Classroom-Movable Tables & Chairs",
			href: "http://students.ubc.ca/rooms/DMP_101",
			seats: 40,
		});
	});

	it("GET /api/v2/buildings/{building}/rooms returns only that building's rooms ordered by id ascending", async () => {
		await createBuilding(app, "DMP");
		await createBuilding(app, "ORCH");
		await createRoom(app, "DMP", "DMP_201", { number: "201", seats: 40 });
		await createRoom(app, "ORCH", "ORCH_100", { number: "100", seats: 90 });
		await createRoom(app, "DMP", "DMP_101", { number: "101", seats: 120 });

		const res = await request(app).get(`${API_PREFIX}/buildings/DMP/rooms?limit=10&offset=0`);
		expect(res.status).to.equal(OK);
		expect(res.body.items.map((item: any) => item.id)).to.deep.equal(["DMP_101", "DMP_201"]);
		expect(res.body.items.every((item: any) => item.building === "DMP")).to.equal(true);
		expect(res.body.total).to.equal(2);
	});
});
