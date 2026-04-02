import type { RawCourse } from "../../models/course";
import type { Section } from "../../models/section";
import { CourseRepository } from "../../repositories/courseRepository";
import { SectionRepository } from "../../repositories/sectionRepository";
import { IngestApplyStats, NormalizedCourse, NormalizedOffering, NormalizedSection } from "./types";

interface IncomingMaps {
	incomingCourses: Map<string, NormalizedCourse>;
	incomingSections: Map<string, NormalizedSection>;
}

const sectionKey = (courseId: string, sectionId: string): string => {
	return `${courseId}::${sectionId}`;
};

const isSameCourse = (left: RawCourse, right: NormalizedCourse): boolean => {
	return left.id === right.id && left.title === right.title && left.dept === right.dept && left.code === right.code;
};

const isSameSection = (left: Section, right: NormalizedSection): boolean => {
	return (
		left.id === right.id &&
		left.courseId === right.courseId &&
		left.instructor === right.instructor &&
		left.year === right.year &&
		left.avg === right.avg &&
		left.pass === right.pass &&
		left.fail === right.fail &&
		left.audit === right.audit
	);
};

const buildIncomingMaps = (offerings: NormalizedOffering[]): IncomingMaps => {
	const incomingCourses = new Map<string, NormalizedCourse>();
	const incomingSections = new Map<string, NormalizedSection>();

	for (const offering of offerings) {
		incomingCourses.set(offering.course.id, offering.course);
		incomingSections.set(sectionKey(offering.section.courseId, offering.section.id), offering.section);
	}

	return { incomingCourses, incomingSections };
};

const initializeApplyStats = (coursesSeen: number, sectionsSeen: number): IngestApplyStats => {
	return {
		courses_seen: coursesSeen,
		courses_added: 0,
		courses_modified: 0,
		sections_seen: sectionsSeen,
		sections_added: 0,
		sections_modified: 0,
	};
};

const buildCourseIndexById = (courses: RawCourse[]): Map<string, number> => {
	const courseIndexById = new Map<string, number>();
	courses.forEach((course, index) => {
		courseIndexById.set(course.id, index);
	});
	return courseIndexById;
};

const upsertCourses = (
	existingCourses: RawCourse[],
	incomingCourses: Map<string, NormalizedCourse>,
	stats: IngestApplyStats
): boolean => {
	let coursesChanged = false;
	const courseIndexById = buildCourseIndexById(existingCourses);

	for (const [courseId, incomingCourse] of incomingCourses) {
		const existingIndex = courseIndexById.get(courseId);
		if (existingIndex === undefined) {
			existingCourses.push({ ...incomingCourse });
			courseIndexById.set(courseId, existingCourses.length - 1);
			stats.courses_added += 1;
			coursesChanged = true;
			continue;
		}

		const currentCourse = existingCourses[existingIndex];
		if (!isSameCourse(currentCourse, incomingCourse)) {
			existingCourses[existingIndex] = { ...incomingCourse };
			stats.courses_modified += 1;
			coursesChanged = true;
		}
	}

	return coursesChanged;
};

const buildSectionIndexByKey = (sections: Section[]): Map<string, number> => {
	const sectionIndexByKey = new Map<string, number>();
	sections.forEach((section, index) => {
		sectionIndexByKey.set(sectionKey(section.courseId, section.id), index);
	});
	return sectionIndexByKey;
};

const upsertSections = (
	existingSections: Section[],
	incomingSections: Map<string, NormalizedSection>,
	stats: IngestApplyStats
): boolean => {
	let sectionsChanged = false;
	const sectionIndexByKey = buildSectionIndexByKey(existingSections);

	for (const [key, incomingSection] of incomingSections) {
		const existingIndex = sectionIndexByKey.get(key);
		if (existingIndex === undefined) {
			existingSections.push({ ...incomingSection });
			sectionIndexByKey.set(key, existingSections.length - 1);
			stats.sections_added += 1;
			sectionsChanged = true;
			continue;
		}

		const currentSection = existingSections[existingIndex];
		if (!isSameSection(currentSection, incomingSection)) {
			existingSections[existingIndex] = { ...incomingSection };
			stats.sections_modified += 1;
			sectionsChanged = true;
		}
	}

	return sectionsChanged;
};

const persistChangedResources = async (
	courseRepository: CourseRepository,
	sectionRepository: SectionRepository,
	existingCourses: RawCourse[],
	existingSections: Section[],
	coursesChanged: boolean,
	sectionsChanged: boolean
): Promise<void> => {
	if (coursesChanged) {
		await courseRepository.replaceAllCourses(existingCourses);
	}

	if (sectionsChanged) {
		await sectionRepository.replaceAllSections(existingSections);
	}
};

export const applyCourseOfferingsIngest = async (offerings: NormalizedOffering[]): Promise<IngestApplyStats> => {
	const courseRepository = new CourseRepository();
	const sectionRepository = new SectionRepository();
	const { incomingCourses, incomingSections } = buildIncomingMaps(offerings);
	const stats = initializeApplyStats(incomingCourses.size, incomingSections.size);
	const [existingCourses, existingSections] = await Promise.all([
		courseRepository.getAllCourses(),
		sectionRepository.getAllSections(),
	]);

	const coursesChanged = upsertCourses(existingCourses, incomingCourses, stats);
	const sectionsChanged = upsertSections(existingSections, incomingSections, stats);

	await persistChangedResources(
		courseRepository,
		sectionRepository,
		existingCourses,
		existingSections,
		coursesChanged,
		sectionsChanged
	);

	return stats;
};
