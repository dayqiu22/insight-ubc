import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import {
	COURSE_OFFERINGS_KIND,
	FACILITIES_KIND,
	invalidQueryResponse,
	tooLongResponse,
} from "../helpers/reqResConstsHelpers";
import {
	Query,
	COURSE_FIELDS,
	SECTION_FIELDS,
	QueryError,
	MAX_RESULT_LIMIT,
	CourseSection,
	Facilities,
	SupportedKinds,
	BUILDING_FIELDS,
	ROOM_FIELDS,
} from "../helpers/searchConstHelpers";
import { filterResources, projectResources, orderResources } from "../services/search/evaluateQuery";
import { RawCourse, Courses } from "../models/courses";
import { Section, Sections } from "../models/sections";
import { Building, Buildings } from "../models/buildings";
import { Room, Rooms } from "../models/rooms";

const courseModel = new Courses();
const sectionModel = new Sections();
const buildingModel = new Buildings();
const roomModel = new Rooms();

const postSearch = async (req: Request, res: Response): Promise<void> => {
	const query: Query = req.body.query;
	const kind: string = req.body.kind;
	const validationError = validateQuery(query, kind);
	if (validationError) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(validationError));
		return;
	}
	const where = query.WHERE;
	let result: SupportedKinds[] = await generateResources(kind);
	try {
		result = await filterResources(where, result);
	} catch (error: any) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
		return;
	}

	const columns = query.OPTIONS.COLUMNS;
	const projectedRes = projectResources(result, columns);

	const order = query.OPTIONS.ORDER;
	let finalRes: any[] = projectedRes;
	if (order) {
		finalRes = orderResources(finalRes, order);
	}

	if (finalRes.length > MAX_RESULT_LIMIT) {
		res.status(StatusCodes.REQUEST_TOO_LONG).json(tooLongResponse(MAX_RESULT_LIMIT));
		return;
	}
	res.status(StatusCodes.OK).json(finalRes);
};

const generateResources = async (kind: string): Promise<SupportedKinds[]> => {
	let allOuterResource: any[] = [];
	if (kind === COURSE_OFFERINGS_KIND) {
		allOuterResource = await courseModel.getAllCourses();
	} else if (kind === FACILITIES_KIND) {
		allOuterResource = await buildingModel.getAllBuildings();
	}

	const allResources: SupportedKinds[] = (
		await Promise.all(
			allOuterResource.map(async (outerResource: any): Promise<SupportedKinds[]> => {
				if (kind === COURSE_OFFERINGS_KIND) {
					const course = outerResource as RawCourse;
					const sections: Section[] = await sectionModel.getAllSectionsByCourse(course.id);
					if (sections.length === 0) {
						return [course as CourseSection];
					}
					return sections.map((section) => combineCourseSection(course, section));
				} else {
					const building = outerResource as Building;
					const rooms: Room[] = await roomModel.getAllRoomsByBuilding(building.id);
					if (rooms.length === 0) {
						return [building as Facilities];
					}
					return rooms.map((room) => combineFacilities(building, room));
				}
			})
		)
	).flat();
	return allResources;
};

const combineCourseSection = (course: RawCourse | null, section: Section): CourseSection => {
	const { id: courseId, ...courseNoId } = course ?? {
		id: "",
		title: "",
		dept: "",
		code: "",
	};
	const { id: sectionId, courseId: sectionCourseId, ...sectionNoId } = section;
	return { id: `${courseId}_${sectionId}`, ...courseNoId, ...sectionNoId };
};

const combineFacilities = (building: Building | null, room: Room): Facilities => {
	const { id: buildingId, ...buildingNoId } = building ?? {
		id: "",
		name: "",
		address: "",
		lat: 0,
		lon: 0,
	};
	const { id: roomId, ...roomNoId } = room;
	return { id: `${buildingId}_${roomId}`, ...buildingNoId, ...roomNoId };
};

const validateQuery = (query: Query, kind: string): string | undefined => {
	const where = query.WHERE;
	if (!where) {
		return QueryError.MISSING_WHERE;
	} else if (Object.keys(where).length > 1 || typeof where !== "object" || Array.isArray(where)) {
		return QueryError.INVALID_WHERE_FORMAT;
	}
	const options = query.OPTIONS;
	if (!options) {
		return QueryError.MISSING_OPTIONS;
	} else if (Object.keys(options).length === 0 || typeof options !== "object" || Array.isArray(options)) {
		return QueryError.INVALID_OPTIONS_FORMAT;
	}
	const columns = options.COLUMNS;
	if (!columns || !Array.isArray(columns) || columns.length === 0) {
		return QueryError.MISSING_COLUMNS;
	} else if (
		kind === COURSE_OFFERINGS_KIND &&
		!columns.every((col) => COURSE_FIELDS.includes(col) || SECTION_FIELDS.includes(col))
	) {
		return QueryError.UNKNOWN_KEY_IN_COLUMNS;
	} else if (
		kind === FACILITIES_KIND &&
		!columns.every((col) => BUILDING_FIELDS.includes(col) || ROOM_FIELDS.includes(col))
	) {
		return QueryError.UNKNOWN_KEY_IN_COLUMNS;
	}
	const order = options.ORDER;
	if (order) {
		if (!columns.includes(order)) {
			return QueryError.ORDER_KEY_NOT_IN_COLUMNS;
		}
	}
};

export { postSearch };
