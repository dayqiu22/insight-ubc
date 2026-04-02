import type { Building } from "../../models/building";
import type { Room } from "../../models/room";
import { validateBuildingPayload, validateRoomPayload } from "../../helpers/resourceValidation";
import { BuildingRepository } from "../../repositories/buildingRepository";
import { RoomRepository } from "../../repositories/roomRepository";
import { geolocateAddress } from "./geolocateAddress";
import {
	ExtractedFacilityBuilding,
	ExtractedFacilityRoom,
	FacilitiesIngestApplyStats,
	GeolocateAddress,
	Geolocation,
} from "./facilitiesTypes";

interface NormalizedFacilityResources {
	building: Building;
	rooms: Room[];
}

interface IncomingFacilityMaps {
	incomingBuildings: Map<string, Building>;
	incomingRooms: Map<string, Room>;
}

const ROOM_KEY_SEPARATOR = "::";

const roomKey = (buildingId: string, roomId: string): string => {
	return `${buildingId}${ROOM_KEY_SEPARATOR}${roomId}`;
};

const hasValidationErrors = (fields: Record<string, string>): boolean => {
	return Object.keys(fields).length > 0;
};

const isSameBuilding = (left: Building, right: Building): boolean => {
	return (
		left.id === right.id &&
		left.name === right.name &&
		left.address === right.address &&
		left.lat === right.lat &&
		left.lon === right.lon
	);
};

const isSameRoom = (left: Room, right: Room): boolean => {
	return (
		left.id === right.id &&
		left.building === right.building &&
		left.number === right.number &&
		left.type === right.type &&
		left.furniture === right.furniture &&
		left.href === right.href &&
		left.seats === right.seats
	);
};

const createRoomResource = (buildingId: string, room: ExtractedFacilityRoom): Room => {
	return {
		id: `${buildingId}_${room.number}`,
		building: buildingId,
		number: room.number,
		type: room.type,
		furniture: room.furniture,
		href: room.href,
		seats: Number(room.seats),
	};
};

const createBuildingResource = (building: ExtractedFacilityBuilding, geolocation: Geolocation): Building => {
	return {
		id: building.shortname,
		name: building.fullname,
		address: building.address,
		lat: geolocation.lat,
		lon: geolocation.lon,
	};
};

const normalizeBuilding = async (
	building: ExtractedFacilityBuilding,
	geolocate: GeolocateAddress
): Promise<NormalizedFacilityResources | null> => {
	const geolocation = await geolocate(building.address);
	if (!geolocation) {
		return null;
	}

	const normalizedBuilding = createBuildingResource(building, geolocation);
	if (hasValidationErrors(validateBuildingPayload(normalizedBuilding))) {
		return null;
	}

	const normalizedRooms = building.rooms
		.map((room) => createRoomResource(building.shortname, room))
		.filter((room) => !hasValidationErrors(validateRoomPayload(room, building.shortname)));
	return { building: normalizedBuilding, rooms: normalizedRooms };
};

const buildIncomingMaps = (resources: Array<NormalizedFacilityResources | null>): IncomingFacilityMaps => {
	const incomingBuildings = new Map<string, Building>();
	const incomingRooms = new Map<string, Room>();

	for (const resource of resources) {
		if (!resource) {
			continue;
		}

		incomingBuildings.set(resource.building.id, resource.building);
		for (const room of resource.rooms) {
			incomingRooms.set(roomKey(room.building, room.id), room);
		}
	}

	return { incomingBuildings, incomingRooms };
};

const initializeApplyStats = (): FacilitiesIngestApplyStats => {
	return {
		buildings_added: 0,
		buildings_modified: 0,
		rooms_added: 0,
		rooms_modified: 0,
	};
};

const buildBuildingIndexById = (buildings: Building[]): Map<string, number> => {
	const indexById = new Map<string, number>();
	buildings.forEach((building, index) => {
		indexById.set(building.id, index);
	});
	return indexById;
};

const upsertBuildings = (
	existingBuildings: Building[],
	incomingBuildings: Map<string, Building>,
	stats: FacilitiesIngestApplyStats
): boolean => {
	let buildingsChanged = false;
	const buildingIndexById = buildBuildingIndexById(existingBuildings);

	for (const [buildingId, incomingBuilding] of incomingBuildings) {
		const existingIndex = buildingIndexById.get(buildingId);
		if (existingIndex === undefined) {
			existingBuildings.push(incomingBuilding);
			buildingIndexById.set(buildingId, existingBuildings.length - 1);
			stats.buildings_added += 1;
			buildingsChanged = true;
			continue;
		}

		if (!isSameBuilding(existingBuildings[existingIndex], incomingBuilding)) {
			existingBuildings[existingIndex] = incomingBuilding;
			stats.buildings_modified += 1;
			buildingsChanged = true;
		}
	}

	return buildingsChanged;
};

const buildRoomIndexByKey = (rooms: Room[]): Map<string, number> => {
	const indexByKey = new Map<string, number>();
	rooms.forEach((room, index) => {
		indexByKey.set(roomKey(room.building, room.id), index);
	});
	return indexByKey;
};

const upsertRooms = (
	existingRooms: Room[],
	incomingRooms: Map<string, Room>,
	stats: FacilitiesIngestApplyStats
): boolean => {
	let roomsChanged = false;
	const roomIndexByKey = buildRoomIndexByKey(existingRooms);

	for (const [key, incomingRoom] of incomingRooms) {
		const existingIndex = roomIndexByKey.get(key);
		if (existingIndex === undefined) {
			existingRooms.push(incomingRoom);
			roomIndexByKey.set(key, existingRooms.length - 1);
			stats.rooms_added += 1;
			roomsChanged = true;
			continue;
		}

		if (!isSameRoom(existingRooms[existingIndex], incomingRoom)) {
			existingRooms[existingIndex] = incomingRoom;
			stats.rooms_modified += 1;
			roomsChanged = true;
		}
	}

	return roomsChanged;
};

const persistChangedResources = async (
	buildingRepository: BuildingRepository,
	roomRepository: RoomRepository,
	existingBuildings: Building[],
	existingRooms: Room[],
	buildingsChanged: boolean,
	roomsChanged: boolean
): Promise<void> => {
	if (buildingsChanged) {
		await buildingRepository.replaceAllBuildings(existingBuildings);
	}

	if (roomsChanged) {
		await roomRepository.replaceAllRooms(existingRooms);
	}
};

export const applyFacilitiesIngest = async (
	buildings: ExtractedFacilityBuilding[],
	geolocate: GeolocateAddress = geolocateAddress
): Promise<FacilitiesIngestApplyStats> => {
	const buildingRepository = new BuildingRepository();
	const roomRepository = new RoomRepository();
	const normalizedResources = await Promise.all(
		buildings.map(async (building) => normalizeBuilding(building, geolocate))
	);
	const { incomingBuildings, incomingRooms } = buildIncomingMaps(normalizedResources);
	const stats = initializeApplyStats();
	const [existingBuildings, existingRooms] = await Promise.all([
		buildingRepository.getAllBuildings(),
		roomRepository.getAllRooms(),
	]);
	const buildingsChanged = upsertBuildings(existingBuildings, incomingBuildings, stats);
	const roomsChanged = upsertRooms(existingRooms, incomingRooms, stats);
	await persistChangedResources(
		buildingRepository,
		roomRepository,
		existingBuildings,
		existingRooms,
		buildingsChanged,
		roomsChanged
	);
	return stats;
};
