import fs from "fs/promises";
import path from "path";

export interface Room {
	id: string;
	building: string;
	number: string;
	type: string;
	furniture: string;
	href: string;
	seats: number;
}

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "rooms.json");

export class Rooms {
	private async loadRooms(): Promise<Room[]> {
		try {
			const data = await fs.readFile(DATA_FILE, "utf-8");
			return JSON.parse(data) as Room[];
		} catch {
			return [];
		}
	}

	private async writeRooms(rooms: Room[]): Promise<void> {
		const dir = path.dirname(DATA_FILE);
		try {
			await fs.access(dir, fs.constants.F_OK);
		} catch {
			await fs.mkdir(dir, { recursive: true });
		}
		await fs.writeFile(DATA_FILE, JSON.stringify(rooms, null, 2));
	}

	public async getAllRoomsByBuilding(building: string): Promise<Room[]> {
		const rooms = await this.loadRooms();
		return rooms.filter((room) => room.building === building).sort((a, b) => (a.id <= b.id ? -1 : 1));
	}

	public async getAllRooms(): Promise<Room[]> {
		return this.loadRooms();
	}

	public async replaceAllRooms(rooms: Room[]): Promise<void> {
		await this.writeRooms(rooms);
	}

	public async getRoomByIdFromBuilding(building: string, id: string): Promise<Room | null> {
		const rooms = await this.loadRooms();
		const room = rooms.find((candidate) => candidate.id === id && candidate.building === building);
		return room ?? null;
	}

	public async addUpdateRoomInBuilding(newRoom: Room): Promise<Room | void> {
		const rooms = await this.loadRooms();
		const index = rooms.findIndex((room) => room.id === newRoom.id && room.building === newRoom.building);
		if (index === -1) {
			rooms.push(newRoom);
			await this.writeRooms(rooms);
			return newRoom;
		}

		rooms[index] = { ...rooms[index], ...newRoom };
		await this.writeRooms(rooms);
	}

	public async deleteRoomFromBuilding(building: string, id: string): Promise<Room | null> {
		const rooms = await this.loadRooms();
		const index = rooms.findIndex((room) => room.id === id && room.building === building);
		if (index === -1) {
			return null;
		}

		const deletedRoom = rooms.splice(index, 1)[0];
		await this.writeRooms(rooms);
		return deletedRoom;
	}

	public async deleteAllRoomsFromBuilding(building: string): Promise<number> {
		const rooms = await this.loadRooms();
		const remainingRooms = rooms.filter((room) => room.building !== building);
		await this.writeRooms(remainingRooms);
		return rooms.length - remainingRooms.length;
	}
}
