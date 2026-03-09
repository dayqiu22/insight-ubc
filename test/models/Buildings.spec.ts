import fs from "fs/promises";
import { expect } from "chai";
import request from "supertest";
import { StatusCodes } from "http-status-codes";
import { Application, createApp } from "../../src/App";

const { OK, CREATED, NO_CONTENT, NOT_FOUND, UNPROCESSABLE_ENTITY, BAD_REQUEST } = StatusCodes;

const datadir = "./data" as const;
const API_PREFIX = "/api/v2";
type SupertestResponse = import("supertest").Response;

const createBuilding = async (
	app: Application,
	id: string,
	overrides: Partial<{ name: string; address: string; lat: number; lon: number }> = {}
): Promise<SupertestResponse> => {
	const payload = {
		name: `${id} Hall`,
		address: `${id} Address`,
		lat: 49.26,
		lon: -123.25,
		...overrides,
	};
	return request(app).put(`${API_PREFIX}/buildings/${id}`).send(payload);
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

describe("REST API v2 buildings endpoints", function () {
	let app: Application;

	beforeEach(async () => {
		app = await createApp({ datadir });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("GET /api/v2/buildings returns an empty paginated list when no buildings exist", async () => {
		const res = await request(app).get(`${API_PREFIX}/buildings?limit=2&offset=0`);
		expect(res.status).to.equal(OK);
		expect(res.body).to.deep.equal({
			items: [],
			total: 0,
			limit: 2,
			offset: 0,
		});
	});

	it("PUT /api/v2/buildings/{building} creates and then replaces a building", async () => {
		const createRes = await createBuilding(app, "DMP", {
			name: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
		});
		expect(createRes.status).to.equal(CREATED);
		expect(createRes.body).to.deep.equal({
			id: "DMP",
			name: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
			links: {
				self: `${API_PREFIX}/buildings/DMP`,
				rooms: `${API_PREFIX}/buildings/DMP/rooms`,
			},
		});

		const replaceRes = await createBuilding(app, "DMP", {
			name: "Updated Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
		});
		expect(replaceRes.status).to.equal(NO_CONTENT);

		const getRes = await request(app).get(`${API_PREFIX}/buildings/DMP`);
		expect(getRes.status).to.equal(OK);
		expect(getRes.body).to.deep.equal({
			id: "DMP",
			name: "Updated Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
			links: {
				self: `${API_PREFIX}/buildings/DMP`,
				rooms: `${API_PREFIX}/buildings/DMP/rooms`,
			},
		});
	});

	it("GET /api/v2/buildings/{building} returns 404 for a missing building", async () => {
		const res = await request(app).get(`${API_PREFIX}/buildings/DMP`);
		expect(res.status).to.equal(NOT_FOUND);
		expect(res.body).to.deep.equal({
			error: "Not found",
			message: "no building with id 'DMP'",
		});
	});

	it("GET /api/v2/buildings validates pagination parameters", async () => {
		const res = await request(app).get(`${API_PREFIX}/buildings?limit=0&offset=-1`);
		expect(res.status).to.equal(BAD_REQUEST);
		expect(res.body).to.deep.equal({
			error: "Invalid request parameters",
			params: {
				limit: "expected an integer between 1 and 5000",
				offset: "expected an integer >= 0",
			},
		});
	});

	it("PUT /api/v2/buildings/{building} validates the request body", async () => {
		const res = await request(app).put(`${API_PREFIX}/buildings/DMP`).send({
			name: 10,
			address: false,
			lat: "49.2",
			lon: null,
		});
		expect(res.status).to.equal(UNPROCESSABLE_ENTITY);
		expect(res.body).to.deep.equal({
			error: "Validation failed",
			fields: {
				name: "expected a string",
				address: "expected a string",
				lat: "expected a number",
				lon: "expected a number",
			},
		});
	});

	it("DELETE /api/v2/buildings/{building} returns deleted building data with zero rooms", async () => {
		await createBuilding(app, "ORCH", {
			name: "Orchard Commons",
			address: "6363 Agronomy Road",
			lat: 49.26048,
			lon: -123.25027,
		});

		const res = await request(app).delete(`${API_PREFIX}/buildings/ORCH`);
		expect(res.status).to.equal(OK);
		expect(res.body).to.deep.equal({
			id: "ORCH",
			name: "Orchard Commons",
			address: "6363 Agronomy Road",
			lat: 49.26048,
			lon: -123.25027,
			rooms: 0,
		});
	});

	it("DELETE /api/v2/buildings/{building} cascades to child rooms and returns the deleted count", async () => {
		await createBuilding(app, "DMP", {
			name: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
		});
		await createRoom(app, "DMP", "DMP_201", { number: "201", seats: 40 });
		await createRoom(app, "DMP", "DMP_101", { number: "101", seats: 120 });

		const res = await request(app).delete(`${API_PREFIX}/buildings/DMP`);
		expect(res.status).to.equal(OK);
		expect(res.body).to.deep.equal({
			id: "DMP",
			name: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
			rooms: 2,
		});

		const roomsRes = await request(app).get(`${API_PREFIX}/buildings/DMP/rooms`);
		expect(roomsRes.status).to.equal(NOT_FOUND);
		expect(roomsRes.body).to.deep.equal({
			error: "Not found",
			message: "no building with id 'DMP'",
		});
	});

	it("GET /api/v2/buildings returns buildings ordered by id ascending", async () => {
		await createBuilding(app, "ORCH", {
			name: "Orchard Commons",
			address: "6363 Agronomy Road",
			lat: 49.26048,
			lon: -123.25027,
		});
		await createBuilding(app, "DMP", {
			name: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
		});

		const res = await request(app).get(`${API_PREFIX}/buildings?limit=10&offset=0`);
		expect(res.status).to.equal(OK);
		expect(res.body.items.map((item: any) => item.id)).to.deep.equal(["DMP", "ORCH"]);
		expect(res.body.total).to.equal(2);
	});
});
