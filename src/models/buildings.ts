import fs from "fs/promises";
import path from "path";

export interface Building {
	id: string;
	name: string;
	address: string;
	lat: number;
	lon: number;
}

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "buildings.json");

export class Buildings {
	private async loadBuildings(): Promise<Building[]> {
		try {
			const data = await fs.readFile(DATA_FILE, "utf-8");
			return JSON.parse(data) as Building[];
		} catch {
			return [];
		}
	}

	private async writeBuildings(buildings: Building[]): Promise<void> {
		const dir = path.dirname(DATA_FILE);
		try {
			await fs.access(dir, fs.constants.F_OK);
		} catch {
			await fs.mkdir(dir, { recursive: true });
		}
		await fs.writeFile(DATA_FILE, JSON.stringify(buildings, null, 2));
	}

	public async getAllBuildings(): Promise<Building[]> {
		const buildings = await this.loadBuildings();
		return buildings.sort((a, b) => (a.id <= b.id ? -1 : 1));
	}

	public async replaceAllBuildings(buildings: Building[]): Promise<void> {
		await this.writeBuildings(buildings);
	}

	public async getBuildingById(id: string): Promise<Building | null> {
		const buildings = await this.loadBuildings();
		const building = buildings.find((candidate) => candidate.id === id);
		return building ?? null;
	}

	public async addUpdateBuilding(newBuilding: Building): Promise<Building | void> {
		const buildings = await this.loadBuildings();
		const index = buildings.findIndex((building) => building.id === newBuilding.id);
		if (index === -1) {
			buildings.push(newBuilding);
			await this.writeBuildings(buildings);
			return newBuilding;
		}

		buildings[index] = { ...buildings[index], ...newBuilding };
		await this.writeBuildings(buildings);
	}

	public async deleteBuilding(id: string): Promise<Building | null> {
		const buildings = await this.loadBuildings();
		const index = buildings.findIndex((building) => building.id === id);
		if (index === -1) {
			return null;
		}

		const deletedBuilding = buildings.splice(index, 1)[0];
		await this.writeBuildings(buildings);
		return deletedBuilding;
	}
}
