import { NestedDatasetHandler } from "./DatasetHandler";
import type { Building } from "../../../models/building";
import type { Room } from "../../../models/room";
import { BuildingRepository } from "../../../repositories/buildingRepository";
import { RoomRepository } from "../../../repositories/roomRepository";
import { Facilities } from "../../../models/search";
import { BUILDING_FIELDS, ROOM_FIELDS } from "../searchConsts";

export class FacilitiesHandler extends NestedDatasetHandler<Building, Room, Facilities> {
	protected validColumns = [...BUILDING_FIELDS, ...ROOM_FIELDS];
	private readonly parentRepository = new BuildingRepository();
	private readonly childRepository = new RoomRepository();

	protected async parentGetAll(): Promise<Building[]> {
		return this.parentRepository.getAllBuildings();
	}

	protected async childGetAllByParentId(parentId: string): Promise<Room[]> {
		return this.childRepository.getAllRoomsByBuilding(parentId);
	}

	protected combineParentAndChild(parent: Building, child: Room): Facilities {
		const { id: buildingId, ...buildingNoId } = parent ?? {
			id: "",
			name: "",
			address: "",
			lat: 0,
			lon: 0,
		};
		const { id: roomId, ...roomNoId } = child;
		return { id: `${buildingId}_${roomId}`, ...buildingNoId, ...roomNoId };
	}
}
