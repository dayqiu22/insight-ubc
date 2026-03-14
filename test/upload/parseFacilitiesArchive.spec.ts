import { expect } from "chai";
import {
	DATASET_INDEX_PARSE_ERROR_MESSAGE,
	DATASET_INVALID_ZIP_MESSAGE,
	DATASET_MISSING_BUILDING_TABLE_MESSAGE,
	DATASET_MISSING_INDEX_MESSAGE,
} from "../../src/helpers/reqResConstsHelpers";
import { parseFacilitiesArchive } from "../../src/services/upload/parseFacilitiesArchive";
import {
	buildZipBuffer,
	createBuildingIndexRow,
	createBuildingPageHtml,
	createIndexHtml,
	createRoomRow,
} from "../support/facilitiesArchive";

describe("parseFacilitiesArchive", () => {
	it("returns INVALID_ZIP for non-zip payload", async () => {
		const result = await parseFacilitiesArchive(Buffer.from("not a zip"));
		expect(result).to.deep.equal({
			ok: false,
			error: {
				code: "INVALID_ZIP",
				message: DATASET_INVALID_ZIP_MESSAGE,
			},
		});
	});

	it("returns MISSING_INDEX when index.htm is missing from the zip root", async () => {
		const archive = await buildZipBuffer([
			{ path: "campus/discover/buildings-and-classrooms/DMP.htm", contents: createBuildingPageHtml("") },
		]);
		const result = await parseFacilitiesArchive(archive);
		expect(result).to.deep.equal({
			ok: false,
			error: {
				code: "MISSING_INDEX",
				message: DATASET_MISSING_INDEX_MESSAGE,
			},
		});
	});

	it("returns INVALID_INDEX when index.htm is empty", async () => {
		const archive = await buildZipBuffer([{ path: "index.htm", contents: "   " }]);
		const result = await parseFacilitiesArchive(archive);
		expect(result).to.deep.equal({
			ok: false,
			error: {
				code: "INVALID_INDEX",
				message: DATASET_INDEX_PARSE_ERROR_MESSAGE,
			},
		});
	});

	it("returns MISSING_BUILDING_TABLE when index.htm has no views-table", async () => {
		const archive = await buildZipBuffer([
			{ path: "index.htm", contents: "<html><body><p>No table</p></body></html>" },
		]);
		const result = await parseFacilitiesArchive(archive);
		expect(result).to.deep.equal({
			ok: false,
			error: {
				code: "MISSING_BUILDING_TABLE",
				message: DATASET_MISSING_BUILDING_TABLE_MESSAGE,
			},
		});
	});

	it("extracts buildings and rooms using relative links from index.htm", async () => {
		const archive = await buildZipBuffer([
			{
				path: "index.htm",
				contents: createIndexHtml(
					createBuildingIndexRow({
						shortname: "DMP",
						fullname: "Hugh Dempster Pavilion",
						address: "6245 Agronomy Road V6T 1Z4",
						link: "./campus/discover/buildings-and-classrooms/DMP.htm",
					})
				),
			},
			{
				path: "campus/discover/buildings-and-classrooms/DMP.htm",
				contents: createBuildingPageHtml(
					createRoomRow({
						number: "101",
						seats: "160",
						furniture: "Classroom-Fixed Tables/Movable Chairs",
						type: "Tiered Large Group",
						href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/DMP-101",
					})
				),
			},
		]);

		const result = await parseFacilitiesArchive(archive);
		expect(result).to.deep.equal({
			ok: true,
			buildings: [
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
		});
	});

	it("skips malformed building rows and malformed room rows", async () => {
		const indexRows = [
			createBuildingIndexRow({
				shortname: "DMP",
				fullname: "Hugh Dempster Pavilion",
				address: "6245 Agronomy Road V6T 1Z4",
			}),
			createBuildingIndexRow({
				shortname: "BROKEN",
				fullname: "Broken Building",
				address: "123 Example Street",
				includeAddressCell: false,
			}),
		].join("");
		const roomRows = [
			createRoomRow({
				number: "101",
				seats: "40",
				furniture: "Classroom-Movable Tables & Chairs",
				type: "Small Group",
			}),
			createRoomRow({
				number: "102",
				seats: "60",
				furniture: "Classroom-Movable Tables & Chairs",
				type: "Small Group",
				includeFurnitureCell: false,
			}),
		].join("");
		const archive = await buildZipBuffer([
			{ path: "index.htm", contents: createIndexHtml(indexRows) },
			{ path: "campus/discover/buildings-and-classrooms/DMP.htm", contents: createBuildingPageHtml(roomRows) },
		]);

		const result = await parseFacilitiesArchive(archive);
		expect(result).to.deep.equal({
			ok: true,
			buildings: [
				{
					shortname: "DMP",
					fullname: "Hugh Dempster Pavilion",
					address: "6245 Agronomy Road V6T 1Z4",
					rooms: [
						{
							number: "101",
							seats: "40",
							furniture: "Classroom-Movable Tables & Chairs",
							type: "Small Group",
							href: "http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/101",
						},
					],
				},
			],
		});
	});

	it("keeps a building when its linked room file is missing, empty, or missing a room table", async () => {
		const indexRows = [
			createBuildingIndexRow({
				shortname: "MISSING",
				fullname: "Missing Room File",
				address: "100 Missing Lane",
			}),
			createBuildingIndexRow({
				shortname: "EMPTY",
				fullname: "Empty Room File",
				address: "200 Empty Lane",
			}),
			createBuildingIndexRow({
				shortname: "NOTABLE",
				fullname: "No Table Building",
				address: "300 Table Lane",
			}),
		].join("");
		const archive = await buildZipBuffer([
			{ path: "index.htm", contents: createIndexHtml(indexRows) },
			{ path: "campus/discover/buildings-and-classrooms/EMPTY.htm", contents: "   " },
			{
				path: "campus/discover/buildings-and-classrooms/NOTABLE.htm",
				contents: "<html><body><p>No rooms here</p></body></html>",
			},
		]);

		const result = await parseFacilitiesArchive(archive);
		expect(result).to.deep.equal({
			ok: true,
			buildings: [
				{ shortname: "MISSING", fullname: "Missing Room File", address: "100 Missing Lane", rooms: [] },
				{ shortname: "EMPTY", fullname: "Empty Room File", address: "200 Empty Lane", rooms: [] },
				{ shortname: "NOTABLE", fullname: "No Table Building", address: "300 Table Lane", rooms: [] },
			],
		});
	});
});
