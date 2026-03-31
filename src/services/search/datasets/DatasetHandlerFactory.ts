import { DatasetHandler } from "./DatasetHandler";
import { CourseOfferingsHandler } from "./CourseOfferingHandler";
import { FacilitiesHandler } from "./FacilitiesHandler";
import { COURSE_OFFERINGS_KIND, FACILITIES_KIND } from "../../../helpers/reqResConstsHelpers";
import { InvalidSearchKindError } from "../searchErrors";

export class DatasetHandlerFactory {
	private static handlers: Record<string, DatasetHandler> = {
		[COURSE_OFFERINGS_KIND]: new CourseOfferingsHandler(),
		[FACILITIES_KIND]: new FacilitiesHandler(),
	};

	public static getHandler(kind: string): DatasetHandler {
		if (!this.handlers[kind]) {
			throw new InvalidSearchKindError();
		}
		return this.handlers[kind];
	}

	public static getAllValidFields(): string[] {
		return Object.values(this.handlers)
			.map((handler) => handler.getValidColumns())
			.flat();
	}
}
