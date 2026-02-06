import { Request, Response } from "express";
import { Course, Courses } from "../models/courses";
import { Section, Sections, RawSection } from "../models/sections";
import "../helpers/constantsAndHelpers";
import {
	API_BASE_URL,
	COURSES_PREFIX,
	notFoundResponse,
	ORGS_PREFIX,
	SECTIONS_PREFIX,
} from "../helpers/constantsAndHelpers";
import { StatusCodes } from "http-status-codes";

const courseModel = new Courses();
const sectionModel = new Sections();

const getCourseLinks = async (
	orgId: string,
	courseId: string
): Promise<{ self: string; org: string; sections: string[] }> => {
	const url = `${API_BASE_URL}/${ORGS_PREFIX}/${orgId}/${COURSES_PREFIX}/${courseId}`;
	const sections = await sectionModel.getAllSectionsByCourse(orgId, courseId);
	const sectionLinks = sections.map((section) => `${url}/${SECTIONS_PREFIX}/${section.id}`);
	return {
		self: url,
		org: `${API_BASE_URL}/${ORGS_PREFIX}/${orgId}`,
		sections: sectionLinks,
	};
};

const getAllCourses = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const courses: Course[] = await courseModel.getAllCoursesByOrg(org);
	const coursesWithLinks = await Promise.all(
		courses.map(async (course) => {
			const { orgId, ...rawCourse } = course;
			const links = await getCourseLinks(orgId, course.id);
			return { ...rawCourse, links };
		})
	);
	res.status(StatusCodes.OK).json(coursesWithLinks);
};

const getCourseById = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const id: string = req.params.course;
	const course: Course | null = await courseModel.getCourseByIdFromOrg(org, id);
	if (course) {
		const { orgId, ...rawCourse } = course;
		const links = await getCourseLinks(orgId, course.id);
		const courseWithLinks = { ...rawCourse, links };
		res.status(StatusCodes.OK).json(courseWithLinks);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("course", id));
	}
};

const putCourse = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const id: string = req.params.course;
	const courseData: Course = { ...req.body, id, orgId: org };
	const result = await courseModel.addUpdateCourseInOrg(courseData);
	if (!result) {
		res.status(StatusCodes.NO_CONTENT).send();
	} else {
		const { orgId, ...rawCourse } = result;
		const links = await getCourseLinks(orgId, result.id);
		const resultWithLinks = { ...rawCourse, links };
		res.status(StatusCodes.CREATED).json(resultWithLinks);
	}
};

const deleteCourse = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const id: string = req.params.course;
	const deletedCourse: Course | null = await courseModel.deleteCourseFromOrg(org, id);
	if (deletedCourse) {
		const { orgId, ...rawCourse } = deletedCourse;
		const sections: Section[] = await sectionModel.getAllSectionsByCourse(orgId, id);
		const rawSections: RawSection[] = sections.map((section) => {
			const { orgId: orgId2, courseId, ...rawSection } = section;
			return rawSection;
		});
		await sectionModel.deleteAllSectionsFromCourse(orgId, id);
		const courseWithSections = { ...rawCourse, sections: rawSections };
		res.status(StatusCodes.OK).json(courseWithSections);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("course", id));
	}
};

export { getAllCourses, getCourseById, putCourse, deleteCourse };
