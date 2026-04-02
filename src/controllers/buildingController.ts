import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import type { Building } from "../models/building";
import { BuildingRepository } from "../repositories/buildingRepository";
import { RoomRepository } from "../repositories/roomRepository";
import {
	API_V2_BASE_URL,
	BUILDINGS_PREFIX,
	DEFAULT_LIMIT,
	DEFAULT_OFFSET,
	notFoundResponse,
	ROOMS_PREFIX,
} from "../helpers/reqResConstsHelpers";

const buildingRepository = new BuildingRepository();
const roomRepository = new RoomRepository();

const getBuildingLinks = (buildingId: string): { self: string; rooms: string } => {
	const url = `${API_V2_BASE_URL}/${BUILDINGS_PREFIX}/${buildingId}`;
	return {
		self: url,
		rooms: `${url}/${ROOMS_PREFIX}`,
	};
};

const getBuildingsPaginated = async (req: Request, res: Response): Promise<void> => {
	const limit = req.query.limit !== undefined ? Number(req.query.limit as string) : DEFAULT_LIMIT;
	const offset = req.query.offset !== undefined ? Number(req.query.offset as string) : DEFAULT_OFFSET;

	const buildings = await buildingRepository.getAllBuildings();
	const paginatedBuildings = buildings.slice(offset, offset + limit).map((building) => {
		return { ...building, links: getBuildingLinks(building.id) };
	});

	res.status(StatusCodes.OK).json({
		items: paginatedBuildings,
		total: buildings.length,
		limit,
		offset,
	});
};

const getBuildingById = async (req: Request, res: Response): Promise<void> => {
	const id = req.params.building;
	const building = await buildingRepository.getBuildingById(id);
	if (!building) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("building", id));
		return;
	}

	res.status(StatusCodes.OK).json({ ...building, links: getBuildingLinks(building.id) });
};

const putBuilding = async (req: Request, res: Response): Promise<void> => {
	const id = req.params.building;
	const buildingData: Building = { ...req.body, id };
	const result = await buildingRepository.addUpdateBuilding(buildingData);
	if (!result) {
		res.status(StatusCodes.NO_CONTENT).send();
		return;
	}

	res.status(StatusCodes.CREATED).json({ ...result, links: getBuildingLinks(result.id) });
};

const deleteBuilding = async (req: Request, res: Response): Promise<void> => {
	const id = req.params.building;
	const deletedBuilding = await buildingRepository.deleteBuilding(id);
	if (!deletedBuilding) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("building", id));
		return;
	}

	const deletedRooms = await roomRepository.deleteAllRoomsFromBuilding(id);
	res.status(StatusCodes.OK).json({ ...deletedBuilding, rooms: deletedRooms });
};

export { getBuildingsPaginated, getBuildingById, putBuilding, deleteBuilding };
