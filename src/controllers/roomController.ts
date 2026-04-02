import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import type { Room } from "../models/room";
import { RoomRepository } from "../repositories/roomRepository";
import {
	API_V2_BASE_URL,
	BUILDINGS_PREFIX,
	DEFAULT_LIMIT,
	DEFAULT_OFFSET,
	notFoundResponse,
	ROOMS_PREFIX,
} from "../helpers/reqResConstsHelpers";

const roomRepository = new RoomRepository();

const getRoomLinks = (buildingId: string, roomId: string): { self: string; building: string } => {
	const buildingUrl = `${API_V2_BASE_URL}/${BUILDINGS_PREFIX}/${buildingId}`;
	return {
		self: `${buildingUrl}/${ROOMS_PREFIX}/${roomId}`,
		building: buildingUrl,
	};
};

const getRoomsPaginated = async (req: Request, res: Response): Promise<void> => {
	const limit = req.query.limit !== undefined ? Number(req.query.limit as string) : DEFAULT_LIMIT;
	const offset = req.query.offset !== undefined ? Number(req.query.offset as string) : DEFAULT_OFFSET;
	const building = req.params.building;

	const rooms = await roomRepository.getAllRoomsByBuilding(building);
	const paginatedRooms = rooms.slice(offset, offset + limit).map((room) => {
		return { ...room, links: getRoomLinks(room.building, room.id) };
	});

	res.status(StatusCodes.OK).json({
		items: paginatedRooms,
		total: rooms.length,
		limit,
		offset,
	});
};

const getRoomById = async (req: Request, res: Response): Promise<void> => {
	const building = req.params.building;
	const id = req.params.room;
	const room = await roomRepository.getRoomByIdFromBuilding(building, id);
	if (!room) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("room", id));
		return;
	}

	res.status(StatusCodes.OK).json({ ...room, links: getRoomLinks(room.building, room.id) });
};

const putRoom = async (req: Request, res: Response): Promise<void> => {
	const building = req.params.building;
	const id = req.params.room;
	const roomData: Room = { ...req.body, id, building };
	const result = await roomRepository.addUpdateRoomInBuilding(roomData);
	if (!result) {
		res.status(StatusCodes.NO_CONTENT).send();
		return;
	}

	res.status(StatusCodes.CREATED).json({ ...result, links: getRoomLinks(result.building, result.id) });
};

const deleteRoom = async (req: Request, res: Response): Promise<void> => {
	const building = req.params.building;
	const id = req.params.room;
	const deletedRoom = await roomRepository.deleteRoomFromBuilding(building, id);
	if (!deletedRoom) {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("room", id));
		return;
	}

	res.status(StatusCodes.OK).json(deletedRoom);
};

export { getRoomsPaginated, getRoomById, putRoom, deleteRoom };
