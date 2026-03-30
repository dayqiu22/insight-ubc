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
	MAX_RESULT_LIMIT,
	CourseSection,
	Facilities,
	SupportedKinds,
	BUILDING_FIELDS,
	ROOM_FIELDS,
	SortDirection,
	ApplyRule,
	ApplyToken,
	ALL_MFIELDS,
	Order,
	Options,
} from "../services/search/searchTypes";
import { QueryError } from "../services/search/searchErrors";
import {
	filterResources,
	projectResources,
	orderResources,
	sortResources,
	applyTransformations,
} from "../services/search/evaluateQuery";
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
	const isV1 = req.originalUrl.includes("/v1");
	try {
		validateQuery(query, req.body.kind, isV1);
	} catch (error: any) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
		return;
	}
	const where: any = query.WHERE;
	let filteredRes: SupportedKinds[] = await generateResources(req.body.kind);
	try {
		filteredRes = await filterResources(where, filteredRes);
	} catch (error: any) {
		res.status(StatusCodes.BAD_REQUEST).json(invalidQueryResponse(error.message));
		return;
	}
	const columns: string[] = query.OPTIONS.COLUMNS;
	let finalRes: any[] = filteredRes;
	if (query.TRANSFORMATIONS) {
		finalRes = applyTransformations(finalRes, query.TRANSFORMATIONS);
	}
	finalRes = projectResources(finalRes, columns);
	const order: Order | undefined = query.OPTIONS.ORDER;
	if (typeof order === "string") {
		finalRes = orderResources(finalRes, order);
	} else if (typeof order === "object") {
		finalRes = sortResources(finalRes, order);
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

const validateQuery = (query: Query, kind: string, isV1: boolean): void => {
	const where = query.WHERE;
	validateWhere(where);

	let applyKeys: string[] | undefined = undefined;
	if (query.TRANSFORMATIONS) {
		applyKeys = validatTransformations(query.TRANSFORMATIONS, kind, isV1);
	}

	const options = query.OPTIONS;
	validateOptions(options, kind, isV1, applyKeys);
};

const validateWhere = (where: any): void => {
	if (!where) {
		throw new Error(QueryError.MISSING_WHERE);
	} else if (Object.keys(where).length > 1 || typeof where !== "object" || Array.isArray(where)) {
		throw new Error(QueryError.INVALID_WHERE_FORMAT);
	}
};

const validateOptions = (options: Options, kind: string, isV1: boolean, applyKeys?: string[]): void => {
	if (!options) {
		throw new Error(QueryError.MISSING_OPTIONS);
	} else if (Object.keys(options).length === 0 || typeof options !== "object" || Array.isArray(options)) {
		throw new Error(QueryError.INVALID_OPTIONS_FORMAT);
	}
	const columns: string[] = options.COLUMNS;
	validateOptionsColumns(columns, kind, isV1, applyKeys);
	const order: Order | undefined = options.ORDER;
	validateOptionsOrder(order, columns, isV1);
};

const validateOptionsColumns = (columns: string[], kind: string, isV1: boolean, applyKeys?: string[]): void => {
	if (!columns || !Array.isArray(columns) || columns.length === 0) {
		throw new Error(QueryError.MISSING_COLUMNS);
	}

	if (applyKeys) {
		if (!columns.every((col: string) => applyKeys.includes(col))) {
			throw new Error(QueryError.COLUMNS_NOT_IN_GROUP_OR_APPLY);
		}
		return;
	}

	if (
		kind === COURSE_OFFERINGS_KIND &&
		!columns.every((col: string) => COURSE_FIELDS.includes(col) || SECTION_FIELDS.includes(col))
	) {
		if (!isV1 && columns.some((col: string) => BUILDING_FIELDS.includes(col) || ROOM_FIELDS.includes(col))) {
			throw new Error(QueryError.CANNOT_MIX_FIELDS);
		} else {
			throw new Error(QueryError.UNKNOWN_KEY_IN_COLUMNS);
		}
	} else if (
		kind === FACILITIES_KIND &&
		!columns.every((col: string) => BUILDING_FIELDS.includes(col) || ROOM_FIELDS.includes(col))
	) {
		if (columns.some((col: string) => COURSE_FIELDS.includes(col) || SECTION_FIELDS.includes(col))) {
			throw new Error(QueryError.CANNOT_MIX_FIELDS);
		} else {
			throw new Error(QueryError.UNKNOWN_KEY_IN_COLUMNS);
		}
	}
};

const validateOptionsOrder = (order: Order | undefined, columns: string[], isV1: boolean): void => {
	if (order !== undefined) {
		if (typeof order === "string") {
			if (!columns.includes(order)) {
				throw new Error(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
			}
		} else if (!isV1 && typeof order === "object" && !Array.isArray(order)) {
			if (!order.dir || !(order.dir in SortDirection)) {
				throw new Error(QueryError.INVALID_SORT_DIRECTION);
			} else if (!Array.isArray(order.keys) || order.keys.length < 1) {
				throw new Error(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
			} else if (order.keys.length > 1 && !order.keys.every((key: string) => columns.includes(key))) {
				throw new Error(QueryError.ALL_ORDER_KEYS_IN_COLUMNS);
			} else if (order.keys.length === 1 && !columns.includes(order.keys[0])) {
				throw new Error(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
			}
		} else {
			throw new Error(QueryError.ORDER_KEY_NOT_IN_COLUMNS);
		}
	}
};

const validatTransformations = (transformations: any, kind: string, isV1: boolean): string[] => {
	const group = transformations.GROUP;
	const apply = transformations.APPLY;
	if (!group) throw new Error(QueryError.MISSING_GROUP_IN_TRANSFORMATIONS);
	if (!apply) throw new Error(QueryError.MISSING_APPLY_IN_TRANSFORMATIONS);
	if (!Array.isArray(group) || group.length === 0) throw new Error(QueryError.INVALID_GROUP_ARRAY);
	if (!Array.isArray(apply)) throw new Error(QueryError.INVALID_APPLY_ARRAY);

	validateOptionsColumns(group, kind, isV1);

	const validBaseFields =
		kind === COURSE_OFFERINGS_KIND ? [...COURSE_FIELDS, ...SECTION_FIELDS] : [...BUILDING_FIELDS, ...ROOM_FIELDS];

	const applyKeys = validateApply(apply, validBaseFields);
	return [...group, ...applyKeys];
};

const validateApply = (apply: ApplyRule[], validBaseFields: string[]): string[] => {
	const existingApplyKeys: string[] = [];
	apply.forEach((rule) => {
		const applyKey = Object.keys(rule)[0];
		if (existingApplyKeys.includes(applyKey)) throw new Error(QueryError.DUPLICATE_APPLYKEY);
		existingApplyKeys.push(applyKey);
		if (applyKey.includes("_") || applyKey === "") throw new Error(QueryError.INVALID_APPLYKEY);
		const applyOp = rule[applyKey] as any;
		const applyToken: ApplyToken = Object.keys(applyOp)[0] as ApplyToken;
		const key = applyOp[applyToken];
		if (!(applyToken in ApplyToken)) throw new Error(QueryError.INVALID_APPLYTOKEN);
		if (!validBaseFields.includes(key)) throw new Error(QueryError.INVALID_APPLY_RULE);
		if (applyToken !== ApplyToken.COUNT && !ALL_MFIELDS.includes(key)) {
			throw new Error(QueryError.INVALID_APPLY_TARGET);
		}
	});
	return existingApplyKeys;
};

export { postSearch };
