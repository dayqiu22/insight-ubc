import { Request, Response } from "express";
import type { RawCourse } from "../models/course";
import { CourseRepository } from "../repositories/courseRepository";
import { SectionRepository } from "../repositories/sectionRepository";
import {
	API_V1_BASE_URL,
	COURSES_PREFIX,
	notFoundResponse,
	SECTIONS_PREFIX,
	DEFAULT_LIMIT,
	DEFAULT_OFFSET,
} from "../helpers/reqResConstsHelpers";
import { StatusCodes } from "http-status-codes";

const courseRepository = new CourseRepository();
const sectionRepository = new SectionRepository();

const getCourseLinks = async (courseId: string): Promise<{ self: string; sections: string }> => {
	const url = `${API_V1_BASE_URL}/${COURSES_PREFIX}/${courseId}`;
	const sections = `${url}/${SECTIONS_PREFIX}`;
	return {
		self: url,
		sections: sections,
	};
};

const getCoursesPaginated = async (req: Request, res: Response): Promise<void> => {
	const limit: number = req.query.limit !== undefined ? Number(req.query.limit as string) : DEFAULT_LIMIT;
	const offset: number = req.query.offset !== undefined ? Number(req.query.offset as string) : DEFAULT_OFFSET;

	const courses: RawCourse[] = await courseRepository.getAllCourses();
	const paginatedCourses = courses.slice(offset, offset + limit);
	const paginatedCoursesWithLinks = await Promise.all(
		paginatedCourses.map(async (course) => {
			const links = await getCourseLinks(course.id);
			return { ...course, links };
		})
	);
	const response = {
		items: paginatedCoursesWithLinks,
		total: courses.length,
		limit: limit,
		offset: offset,
	};
	res.status(StatusCodes.OK).json(response);
};

const getCourseById = async (req: Request, res: Response): Promise<void> => {
	const id: string = req.params.course;
	const course: RawCourse | null = await courseRepository.getCourseById(id);
	if (course) {
		const links = await getCourseLinks(course.id);
		const courseWithLinks = { ...course, links };
		res.status(StatusCodes.OK).json(courseWithLinks);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("course", id));
	}
};

const putCourse = async (req: Request, res: Response): Promise<void> => {
	const id: string = req.params.course;
	const courseData: RawCourse = { ...req.body, id };
	const result = await courseRepository.addUpdateCourse(courseData);
	if (!result) {
		res.status(StatusCodes.NO_CONTENT).send();
	} else {
		const links = await getCourseLinks(result.id);
		const resultWithLinks = { ...result, links };
		res.status(StatusCodes.CREATED).json(resultWithLinks);
	}
};

const deleteCourse = async (req: Request, res: Response): Promise<void> => {
	const id: string = req.params.course;
	const deletedCourse: RawCourse | null = await courseRepository.deleteCourse(id);
	if (deletedCourse) {
		const deletedCount = await sectionRepository.deleteAllSectionsFromCourse(id);
		const courseWithSections = { ...deletedCourse, sections: deletedCount };
		res.status(StatusCodes.OK).json(courseWithSections);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("course", id));
	}
};

export { getCoursesPaginated, getCourseById, putCourse, deleteCourse };
