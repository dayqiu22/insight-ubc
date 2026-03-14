import type { Building } from "../models/buildings";
import type { Room } from "../models/rooms";
import { EXPECT_NUMBER, EXPECT_STRING, MISSING, MUST_MATCH_PARENT_BUILDING_IN_PATH } from "./reqResConstsHelpers";

export type ValidationFields = Record<string, string>;

const ZERO_OR_GREATER_MESSAGE = `${EXPECT_NUMBER} >= 0`;

const validateStringField = (value: unknown, fieldName: string, fields: ValidationFields): void => {
	if (value === undefined) {
		fields[fieldName] = MISSING;
		return;
	}

	if (typeof value !== "string") {
		fields[fieldName] = EXPECT_STRING;
	}
};

const validateNumberField = (value: unknown, fieldName: string, fields: ValidationFields): void => {
	if (value === undefined) {
		fields[fieldName] = MISSING;
		return;
	}

	if (typeof value !== "number" || !Number.isFinite(value)) {
		fields[fieldName] = EXPECT_NUMBER;
	}
};

const validateBuildingField = (value: unknown, parentBuilding: string, fields: ValidationFields): void => {
	if (value === undefined) {
		fields.building = MISSING;
		return;
	}

	if (typeof value !== "string") {
		fields.building = EXPECT_STRING;
		return;
	}

	if (value !== parentBuilding) {
		fields.building = MUST_MATCH_PARENT_BUILDING_IN_PATH;
	}
};

const validateSeatsField = (value: unknown, fields: ValidationFields): void => {
	if (value === undefined) {
		fields.seats = MISSING;
		return;
	}

	if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
		fields.seats = ZERO_OR_GREATER_MESSAGE;
	}
};

export const validateBuildingPayload = (payload: Partial<Building> | null | undefined): ValidationFields => {
	const fields: ValidationFields = {};
	const building = payload ?? {};
	validateStringField(building.name, "name", fields);
	validateStringField(building.address, "address", fields);
	validateNumberField(building.lat, "lat", fields);
	validateNumberField(building.lon, "lon", fields);
	return fields;
};

export const validateRoomPayload = (
	payload: Partial<Room> | null | undefined,
	parentBuilding: string
): ValidationFields => {
	const fields: ValidationFields = {};
	const room = payload ?? {};
	validateBuildingField(room.building, parentBuilding, fields);
	validateStringField(room.number, "number", fields);
	validateStringField(room.type, "type", fields);
	validateStringField(room.furniture, "furniture", fields);
	validateStringField(room.href, "href", fields);
	validateSeatsField(room.seats, fields);
	return fields;
};
