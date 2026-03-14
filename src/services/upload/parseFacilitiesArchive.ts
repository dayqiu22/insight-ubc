import path from "path";
import JSZip from "jszip";
import {
	DATASET_INDEX_PARSE_ERROR_MESSAGE,
	DATASET_INVALID_ZIP_MESSAGE,
	DATASET_MISSING_BUILDING_TABLE_MESSAGE,
	DATASET_MISSING_INDEX_MESSAGE,
} from "../../helpers/reqResConstsHelpers";
import {
	findDescendantElementsByTagName,
	findFirstDescendantElementByTagName,
	findFirstElementByClass,
	getAttributeValue,
	getNormalizedTextContent,
	HtmlElement,
	parseHtmlDocument,
} from "./facilitiesHtml";
import {
	ExtractedFacilityBuilding,
	ExtractedFacilityRoom,
	FacilitiesParseFailure,
	FacilitiesParseResult,
} from "./facilitiesTypes";

interface ExtractedBuildingLinkRecord {
	shortname: string;
	fullname: string;
	address: string;
	link: string;
}

const INDEX_FILE = "index.htm";
const TABLE_CLASS = "views-table";
const ROW_TAG = "tr";
const ANCHOR_TAG = "a";
const HREF_ATTRIBUTE = "href";
const BUILDING_TITLE_CLASS = "views-field-title";
const BUILDING_CODE_CLASS = "views-field-field-building-code";
const BUILDING_ADDRESS_CLASS = "views-field-field-building-address";
const ROOM_NUMBER_CLASS = "views-field-field-room-number";
const ROOM_CAPACITY_CLASS = "views-field-field-room-capacity";
const ROOM_FURNITURE_CLASS = "views-field-field-room-furniture";
const ROOM_TYPE_CLASS = "views-field-field-room-type";
const ROOM_HREF_CLASS = "views-field-nothing";
const QUERY_SEPARATOR = "?";
const FRAGMENT_SEPARATOR = "#";

const createFailure = (code: FacilitiesParseFailure["error"]["code"], message: string): FacilitiesParseFailure => {
	return { ok: false, error: { code, message } };
};

const isNonNull = <Type>(value: Type | null): value is Type => {
	return value !== null;
};

const loadArchiveZip = async (archiveBuffer: Buffer): Promise<JSZip | null> => {
	try {
		return await JSZip.loadAsync(archiveBuffer);
	} catch {
		return null;
	}
};

const readZipText = async (zip: JSZip, zipPath: string): Promise<string | null> => {
	const entry = zip.file(zipPath);
	if (!entry) {
		return null;
	}
	return entry.async("text");
};

const normalizeZipPath = (rawPath: string): string => {
	const withoutFragment = rawPath.split(FRAGMENT_SEPARATOR)[0];
	const withoutQuery = withoutFragment.split(QUERY_SEPARATOR)[0];
	return path.posix.normalize(withoutQuery);
};

const extractRows = <Type>(table: HtmlElement, extractor: (row: HtmlElement) => Type | null): Type[] => {
	return findDescendantElementsByTagName(table, ROW_TAG).map(extractor).filter(isNonNull);
};

const extractBuildingLinkRecord = (row: HtmlElement): ExtractedBuildingLinkRecord | null => {
	const titleCell = findFirstElementByClass(row, BUILDING_TITLE_CLASS);
	const shortnameCell = findFirstElementByClass(row, BUILDING_CODE_CLASS);
	const addressCell = findFirstElementByClass(row, BUILDING_ADDRESS_CLASS);
	if (!titleCell || !shortnameCell || !addressCell) {
		return null;
	}

	const anchor = findFirstDescendantElementByTagName(titleCell, ANCHOR_TAG);
	const link = anchor ? getAttributeValue(anchor, HREF_ATTRIBUTE) : null;
	const shortname = getNormalizedTextContent(shortnameCell);
	const fullname = getNormalizedTextContent(titleCell);
	const address = getNormalizedTextContent(addressCell);
	if (!link || shortname.length === 0 || fullname.length === 0 || address.length === 0) {
		return null;
	}

	return { shortname, fullname, address, link };
};

const extractRoomRecord = (row: HtmlElement): ExtractedFacilityRoom | null => {
	const numberCell = findFirstElementByClass(row, ROOM_NUMBER_CLASS);
	const seatsCell = findFirstElementByClass(row, ROOM_CAPACITY_CLASS);
	const furnitureCell = findFirstElementByClass(row, ROOM_FURNITURE_CLASS);
	const typeCell = findFirstElementByClass(row, ROOM_TYPE_CLASS);
	const hrefCell = findFirstElementByClass(row, ROOM_HREF_CLASS);
	if (!numberCell || !seatsCell || !furnitureCell || !typeCell || !hrefCell) {
		return null;
	}

	const anchor = findFirstDescendantElementByTagName(numberCell, ANCHOR_TAG);
	const hrefAnchor = findFirstDescendantElementByTagName(hrefCell, ANCHOR_TAG);
	const href = hrefAnchor
		? getAttributeValue(hrefAnchor, HREF_ATTRIBUTE)
		: getAttributeValue(anchor ?? numberCell, HREF_ATTRIBUTE);
	const number = getNormalizedTextContent(numberCell);
	const seats = getNormalizedTextContent(seatsCell);
	const furniture = getNormalizedTextContent(furnitureCell);
	const type = getNormalizedTextContent(typeCell);
	if (!href || number.length === 0 || seats.length === 0 || furniture.length === 0 || type.length === 0) {
		return null;
	}

	return { number, seats, furniture, type, href };
};

const readRoomsForBuilding = async (zip: JSZip, link: string): Promise<ExtractedFacilityRoom[]> => {
	const buildingHtml = await readZipText(zip, normalizeZipPath(link));
	if (buildingHtml === null) {
		return [];
	}

	const buildingDocument = parseHtmlDocument(buildingHtml);
	if (!buildingDocument) {
		return [];
	}

	const roomTable = findFirstElementByClass(buildingDocument, TABLE_CLASS);
	if (!roomTable) {
		return [];
	}

	return extractRows(roomTable, extractRoomRecord);
};

const attachRooms = async (
	zip: JSZip,
	buildings: ExtractedBuildingLinkRecord[]
): Promise<ExtractedFacilityBuilding[]> => {
	return Promise.all(
		buildings.map(async (building): Promise<ExtractedFacilityBuilding> => {
			const rooms = await readRoomsForBuilding(zip, building.link);
			return { shortname: building.shortname, fullname: building.fullname, address: building.address, rooms };
		})
	);
};

export const parseFacilitiesArchive = async (archiveBuffer: Buffer): Promise<FacilitiesParseResult> => {
	const zip = await loadArchiveZip(archiveBuffer);
	if (!zip) {
		return createFailure("INVALID_ZIP", DATASET_INVALID_ZIP_MESSAGE);
	}

	const indexHtml = await readZipText(zip, INDEX_FILE);
	if (indexHtml === null) {
		return createFailure("MISSING_INDEX", DATASET_MISSING_INDEX_MESSAGE);
	}

	const indexDocument = parseHtmlDocument(indexHtml);
	if (!indexDocument) {
		return createFailure("INVALID_INDEX", DATASET_INDEX_PARSE_ERROR_MESSAGE);
	}

	const buildingTable = findFirstElementByClass(indexDocument, TABLE_CLASS);
	if (!buildingTable) {
		return createFailure("MISSING_BUILDING_TABLE", DATASET_MISSING_BUILDING_TABLE_MESSAGE);
	}

	const buildingLinks = extractRows(buildingTable, extractBuildingLinkRecord);
	const buildings = await attachRooms(zip, buildingLinks);
	return { ok: true, buildings };
};
