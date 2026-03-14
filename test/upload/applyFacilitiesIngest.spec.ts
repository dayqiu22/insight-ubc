import fs from "fs/promises";
import { expect } from "chai";
import { Buildings } from "../../src/models/buildings";
import { Rooms } from "../../src/models/rooms";
import { applyFacilitiesIngest } from "../../src/services/upload/applyFacilitiesIngest";
import type { ExtractedFacilityBuilding, Geolocation } from "../../src/services/upload/facilitiesTypes";

const datadir = "./data" as const;

const fixedGeolocation = async (): Promise<Geolocation> => {
	return { lat: 49.26125, lon: -123.24807 };
};

describe("applyFacilitiesIngest", () => {
	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("returns zero stats for empty buildings and does not create resources", async () => {
		const stats = await applyFacilitiesIngest([]);
		const buildingModel = new Buildings();
		const roomModel = new Rooms();
		expect(stats).to.deep.equal({
			buildings_added: 0,
			buildings_modified: 0,
			rooms_added: 0,
			rooms_modified: 0,
		});
		expect(await buildingModel.getAllBuildings()).to.deep.equal([]);
		expect(await roomModel.getAllRooms()).to.deep.equal([]);
	});

	it("adds new building and room resources when datastore is empty", async () => {
		const buildings: ExtractedFacilityBuilding[] = [
			{
				shortname: "DMP",
				fullname: "Hugh Dempster Pavilion",
				address: "6245 Agronomy Road V6T 1Z4",
				rooms: [
					{
						number: "101",
						seats: "160",
						furniture: "Classroom-Fixed Tables/Movable Chairs",
						type: "Tiered Large Group",
						href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
					},
				],
			},
		];

		const stats = await applyFacilitiesIngest(buildings, fixedGeolocation);
		const buildingModel = new Buildings();
		const roomModel = new Rooms();
		expect(stats).to.deep.equal({
			buildings_added: 1,
			buildings_modified: 0,
			rooms_added: 1,
			rooms_modified: 0,
		});
		expect(await buildingModel.getAllBuildings()).to.deep.equal([
			{
				id: "DMP",
				name: "Hugh Dempster Pavilion",
				address: "6245 Agronomy Road V6T 1Z4",
				lat: 49.26125,
				lon: -123.24807,
			},
		]);
		expect(await roomModel.getAllRooms()).to.deep.equal([
			{
				id: "DMP_101",
				building: "DMP",
				number: "101",
				type: "Tiered Large Group",
				furniture: "Classroom-Fixed Tables/Movable Chairs",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
				seats: 160,
			},
		]);
	});

	it("modifies existing building and room resources when fields differ", async () => {
		const buildingModel = new Buildings();
		const roomModel = new Rooms();
		await buildingModel.replaceAllBuildings([
			{ id: "DMP", name: "Old Name", address: "6245 Agronomy Road V6T 1Z4", lat: 49.26, lon: -123.25 },
		]);
		await roomModel.replaceAllRooms([
			{
				id: "DMP_101",
				building: "DMP",
				number: "101",
				type: "Small Group",
				furniture: "Classroom-Movable Tables & Chairs",
				href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
				seats: 40,
			},
		]);

		const stats = await applyFacilitiesIngest(
			[
				{
					shortname: "DMP",
					fullname: "Hugh Dempster Pavilion",
					address: "6245 Agronomy Road V6T 1Z4",
					rooms: [
						{
							number: "101",
							seats: "160",
							furniture: "Classroom-Fixed Tables/Movable Chairs",
							type: "Tiered Large Group",
							href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
						},
					],
				},
			],
			fixedGeolocation
		);

		expect(stats).to.deep.equal({
			buildings_added: 0,
			buildings_modified: 1,
			rooms_added: 0,
			rooms_modified: 1,
		});
		expect(await buildingModel.getBuildingById("DMP")).to.deep.equal({
			id: "DMP",
			name: "Hugh Dempster Pavilion",
			address: "6245 Agronomy Road V6T 1Z4",
			lat: 49.26125,
			lon: -123.24807,
		});
		expect(await roomModel.getRoomByIdFromBuilding("DMP", "DMP_101")).to.deep.equal({
			id: "DMP_101",
			building: "DMP",
			number: "101",
			type: "Tiered Large Group",
			furniture: "Classroom-Fixed Tables/Movable Chairs",
			href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
			seats: 160,
		});
	});

	it("skips buildings and rooms when geolocation fails", async () => {
		const stats = await applyFacilitiesIngest(
			[
				{
					shortname: "DMP",
					fullname: "Hugh Dempster Pavilion",
					address: "6245 Agronomy Road V6T 1Z4",
					rooms: [
						{
							number: "101",
							seats: "160",
							furniture: "Classroom-Fixed Tables/Movable Chairs",
							type: "Tiered Large Group",
							href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
						},
					],
				},
			],
			async () => null
		);

		expect(stats).to.deep.equal({
			buildings_added: 0,
			buildings_modified: 0,
			rooms_added: 0,
			rooms_modified: 0,
		});
		expect(await new Buildings().getAllBuildings()).to.deep.equal([]);
		expect(await new Rooms().getAllRooms()).to.deep.equal([]);
	});

	it("keeps valid buildings even when every extracted room is invalid", async () => {
		const stats = await applyFacilitiesIngest(
			[
				{
					shortname: "DMP",
					fullname: "Hugh Dempster Pavilion",
					address: "6245 Agronomy Road V6T 1Z4",
					rooms: [
						{
							number: "101",
							seats: "not-a-number",
							furniture: "Classroom-Fixed Tables/Movable Chairs",
							type: "Tiered Large Group",
							href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
						},
					],
				},
			],
			fixedGeolocation
		);

		expect(stats).to.deep.equal({
			buildings_added: 1,
			buildings_modified: 0,
			rooms_added: 0,
			rooms_modified: 0,
		});
		expect(await new Buildings().getAllBuildings()).to.have.lengthOf(1);
		expect(await new Rooms().getAllRooms()).to.deep.equal([]);
	});
});
