import { RawCourse, Courses } from "../../models/courses";
import { Section, Sections } from "../../models/sections";
import {
	CourseSection,
	COURSE_FIELDS,
	MFIELDS,
	MComparator,
	SFIELDS,
	FilterType,
	QueryError,
} from "../../helpers/searchConstHelpers";

const courseModel = new Courses();
const sectionModel = new Sections();

const evaluateFilter = async (filterType: FilterType, filter: any): Promise<CourseSection[]> => {
	let filterRes: CourseSection[] = [];
	switch (filterType) {
		case FilterType.AND:
			filterRes = await evaluateAnd(filter);
			break;
		case FilterType.OR:
			filterRes = await evaluateOr(filter);
			break;
		case FilterType.NOT:
			filterRes = await evaluateNot(filter);
			break;
		case FilterType.LT:
		case FilterType.GT:
		case FilterType.EQ:
			filterRes = await evaluateComparison(filterType, filter);
			break;
		case FilterType.IS:
			filterRes = await evaluateIs(filter);
			break;
		default:
			throw new Error(QueryError.INVALID_WHERE_FORMAT);
	}
	return filterRes;
};

const evaluateAnd = async (filter: any): Promise<CourseSection[]> => {
	let filterRes: CourseSection[] = [];
	if (!Array.isArray(filter) || filter.length === 0) {
		throw new Error(QueryError.INVALID_AND_ARRAY);
	}
	const andRes: CourseSection[][] = await Promise.all(
		filter.map(async (subFilter): Promise<CourseSection[]> => {
			const subFilterType = Object.keys(subFilter)[0] as FilterType;
			if (!Object.values(FilterType).includes(subFilterType)) {
				throw new Error(QueryError.INVALID_AND_ARRAY);
			}
			return evaluateFilter(subFilterType, subFilter[subFilterType.toString()]);
		})
	);
	filterRes = andRes.reduce((acc, aresult) => {
		const validIds = new Set(aresult.map((r: any) => r.id));
		return acc.filter((item: any) => validIds.has(item.id));
	});
	return filterRes;
};

const evaluateOr = async (filter: any): Promise<CourseSection[]> => {
	let filterRes: CourseSection[] = [];
	if (!Array.isArray(filter) || filter.length === 0) {
		throw new Error(QueryError.INVALID_OR_ARRAY);
	}
	const orRes: CourseSection[][] = await Promise.all(
		filter.map(async (subFilter): Promise<CourseSection[]> => {
			const subFilterType = Object.keys(subFilter)[0] as FilterType;
			if (!Object.values(FilterType).includes(subFilterType)) {
				throw new Error(QueryError.INVALID_OR_ARRAY);
			}
			return evaluateFilter(subFilterType, subFilter[subFilterType.toString()]);
		})
	);
	const flattendOr = orRes.flat();
	filterRes = Array.from(new Map(flattendOr.map((item: any) => [item.id, item])).values());
	return filterRes;
};

const evaluateNot = async (filter: any): Promise<CourseSection[]> => {
	let filterRes: CourseSection[] = [];
	if (typeof filter !== "object" || Array.isArray(filter) || Object.keys(filter).length !== 1) {
		throw new Error(QueryError.INVALID_NOT_FORMAT);
	}
	const subFilterType = Object.keys(filter)[0] as FilterType;
	if (!Object.values(FilterType).includes(subFilterType)) {
		throw new Error(QueryError.INVALID_NOT_FORMAT);
	}
	const subFilterRes = await evaluateFilter(subFilterType, filter[subFilterType.toString()]);

	const allCourses = await courseModel.getAllCourses();
	const allCourseSections: CourseSection[] = (
		await Promise.all(
			allCourses.map(async (course: RawCourse): Promise<CourseSection[]> => {
				const sections: Section[] = await sectionModel.getAllSectionsByCourse(course.id);
				if (sections.length === 0) {
					return [course as CourseSection];
				}
				return sections.map((section) => combineCourseSection(course, section));
			})
		)
	).flat();
	const subFilterIds = new Set(subFilterRes.map((item) => item.id));
	filterRes = allCourseSections.filter((item) => !subFilterIds.has(item.id));
	return filterRes;
};

const evaluateComparison = async (filterType: FilterType, filter: any): Promise<CourseSection[]> => {
	let filterRes: CourseSection[] = [];
	const mfield = Object.keys(filter)[0];
	const mvalue = filter[mfield];
	if (!MFIELDS.includes(mfield) || Object.keys(filter).length !== 1 || typeof mvalue !== "number") {
		if (filterType === FilterType.LT) {
			throw new Error(QueryError.INVALID_LT_FORMAT);
		} else if (filterType === FilterType.GT) {
			throw new Error(QueryError.INVALID_GT_FORMAT);
		} else {
			throw new Error(QueryError.INVALID_EQ_FORMAT);
		}
	}

	const comparator: MComparator = filterType.toString() as MComparator;
	const sectionsRes: Section[] = await sectionModel.getSectionsByMField(mfield as keyof Section, mvalue, comparator);
	filterRes = await Promise.all(
		sectionsRes.map(async (section): Promise<CourseSection> => {
			const course: RawCourse | null = await courseModel.getCourseById(section.courseId);
			if (!course) {
				throw new Error(`Course with id ${section.courseId} not found for section ${section.id}`);
			}
			return combineCourseSection(course, section);
		})
	);
	return filterRes;
};

const evaluateIs = async (filter: any): Promise<CourseSection[]> => {
	let filterRes: CourseSection[] = [];
	const sfield = Object.keys(filter)[0];
	const svalue = filter[sfield];
	if (!SFIELDS.includes(sfield) || Object.keys(filter).length !== 1 || typeof svalue !== "string") {
		throw new Error(QueryError.INVALID_IS_FORMAT);
	} else if (svalue.includes("*") && !(svalue.startsWith("*") || svalue.endsWith("*"))) {
		throw new Error(QueryError.INVALID_ASTERISK_PLACEMENT);
	}

	if (COURSE_FIELDS.includes(sfield)) {
		const courseRes: RawCourse[] = await courseModel.getCoursesBySField(sfield as keyof RawCourse, svalue);
		const courseSections: CourseSection[][] = await Promise.all(
			courseRes.map(async (course: RawCourse): Promise<CourseSection[]> => {
				const sections: Section[] = await sectionModel.getAllSectionsByCourse(course.id);
				if (sections.length === 0) {
					return [course as CourseSection];
				}
				return sections.map((section) => combineCourseSection(course, section));
			})
		);
		filterRes = courseSections.flat();
	} else {
		const sectionRes = await sectionModel.getSectionsBySField(sfield as keyof Section, svalue);
		filterRes = await Promise.all(
			sectionRes.map(async (section: Section): Promise<CourseSection> => {
				const course: RawCourse | null = await courseModel.getCourseById(section.courseId);
				if (!course) {
					throw new Error(`Course with id ${section.courseId} not found for section ${section.id}`);
				}
				return combineCourseSection(course, section);
			})
		);
	}
	return filterRes;
};

const filterCourseSections = async (where: any): Promise<CourseSection[]> => {
	let result: CourseSection[] = [];
	if (Object.keys(where).length !== 0) {
		const parentFilterType = Object.keys(where)[0] as FilterType;
		try {
			result = await evaluateFilter(parentFilterType, where[parentFilterType.toString()]);
		} catch (error: any) {
			throw new Error(error.message);
		}
	} else {
		const allCourses = await courseModel.getAllCourses();
		const allCourseSections: CourseSection[] = (
			await Promise.all(
				allCourses.map(async (course: RawCourse): Promise<CourseSection[]> => {
					const sections: Section[] = await sectionModel.getAllSectionsByCourse(course.id);
					if (sections.length === 0) {
						return [course as CourseSection];
					}
					return sections.map((section) => combineCourseSection(course, section));
				})
			)
		).flat();
		result = allCourseSections;
	}
	return result;
};

const combineCourseSection = (course: RawCourse, section: Section): CourseSection => {
	const { id: courseId, ...courseNoId } = course;
	const { id: sectionId, courseId: sectionCourseId, ...sectionNoId } = section;
	return { id: `${courseId}_${sectionId}`, ...courseNoId, ...sectionNoId };
};

const projectCourseSections = (result: CourseSection[], columns: string[]): any[] => {
	const projectedRes = result.map((item) => {
		const projectedItem: any = {};
		columns.forEach((col) => {
			if (!item.hasOwnProperty(col)) {
				return projectedItem;
			}
			projectedItem[col] = item[col as keyof CourseSection];
		});
		return projectedItem;
	});
	return projectedRes;
};

const orderCourseSections = (result: CourseSection[], order: string): any[] => {
	const sortedRes = result.sort((a, b) => {
		const av = a[order as keyof CourseSection];
		const bv = b[order as keyof CourseSection];

		if (av === undefined || bv === undefined) {
			return 0;
		}

		if (typeof av === "number" && typeof bv === "number") {
			return av - bv;
		}

		const as = String(av);
		const bs = String(bv);
		if (as < bs) {
			return -1;
		} else if (as > bs) {
			return 1;
		} else {
			return 0;
		}
	});
	return sortedRes;
};

export { filterCourseSections, projectCourseSections, orderCourseSections };