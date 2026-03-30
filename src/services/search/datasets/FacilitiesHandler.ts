import { NestedDatasetHandler } from "./DatasetHandler";
import { Building, Buildings } from "../../../models/buildings";
import { Room, Rooms } from "../../../models/rooms";
import { Facilities, BUILDING_FIELDS, ROOM_FIELDS } from "../searchTypes";

export class FacilitiesHandler extends NestedDatasetHandler<Building, Room, Facilities> {
	protected validColumns = [...BUILDING_FIELDS, ...ROOM_FIELDS];
	protected model = new Buildings();
	protected childModel = new Rooms();

	protected async parentGetAll(): Promise<Building[]> {
		return this.model.getAllBuildings();
	}

	protected async childGetAllByParentId(parentId: string): Promise<Room[]> {
		return this.childModel.getAllRoomsByBuilding(parentId);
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
