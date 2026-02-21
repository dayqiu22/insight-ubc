import { RawCourse, Courses } from "../../models/courses";
import { Section, Sections } from "../../models/sections";
import { IngestApplyStats, NormalizedCourse, NormalizedOffering, NormalizedSection } from "./types";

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

export const applyCourseOfferingsIngest = async (offerings: NormalizedOffering[]): Promise<IngestApplyStats> => {
	const courseModel = new Courses();
	const sectionModel = new Sections();

	const incomingCourses = new Map<string, NormalizedCourse>();
	const incomingSections = new Map<string, NormalizedSection>();

	for (const offering of offerings) {
		incomingCourses.set(offering.course.id, offering.course);
		incomingSections.set(sectionKey(offering.section.courseId, offering.section.id), offering.section);
	}

	const stats: IngestApplyStats = {
		courses_seen: incomingCourses.size,
		courses_added: 0,
		courses_modified: 0,
		sections_seen: incomingSections.size,
		sections_added: 0,
		sections_modified: 0,
	};

	const existingCourses = await courseModel.getAllCourses();
	const existingSections = await sectionModel.getAllSections();

	let coursesChanged = false;
	let sectionsChanged = false;

	const courseIndexById = new Map<string, number>();
	existingCourses.forEach((course, index) => {
		courseIndexById.set(course.id, index);
	});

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
		if (isSameCourse(currentCourse, incomingCourse)) {
			continue;
		}

		existingCourses[existingIndex] = { ...incomingCourse };
		stats.courses_modified += 1;
		coursesChanged = true;
	}

	const sectionIndexByKey = new Map<string, number>();
	existingSections.forEach((section, index) => {
		sectionIndexByKey.set(sectionKey(section.courseId, section.id), index);
	});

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
		if (isSameSection(currentSection, incomingSection)) {
			continue;
		}

		existingSections[existingIndex] = { ...incomingSection };
		stats.sections_modified += 1;
		sectionsChanged = true;
	}

	if (coursesChanged) {
		await courseModel.replaceAllCourses(existingCourses);
	}

	if (sectionsChanged) {
		await sectionModel.replaceAllSections(existingSections);
	}

	return stats;
};
