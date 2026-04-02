import { Request, Response } from "express";
import type { Section } from "../models/section";
import { SectionRepository } from "../repositories/sectionRepository";
import {
	API_V1_BASE_URL,
	COURSES_PREFIX,
	SECTIONS_PREFIX,
	notFoundResponse,
	DEFAULT_LIMIT,
	DEFAULT_OFFSET,
} from "../helpers/reqResConstsHelpers";
import { StatusCodes } from "http-status-codes";

const sectionRepository = new SectionRepository();

const getSectionLinks = async (courseId: string, sectionId: string): Promise<{ self: string; course: string }> => {
	const url = `${API_V1_BASE_URL}/${COURSES_PREFIX}/${courseId}/${SECTIONS_PREFIX}/${sectionId}`;
	return {
		self: url,
		course: `${API_V1_BASE_URL}/${COURSES_PREFIX}/${courseId}`,
	};
};

const getSectionsPaginated = async (req: Request, res: Response): Promise<void> => {
	const limit: number = req.query.limit !== undefined ? Number(req.query.limit as string) : DEFAULT_LIMIT;
	const offset: number = req.query.offset !== undefined ? Number(req.query.offset as string) : DEFAULT_OFFSET;

	const course: string = req.params.course;
	const sections: Section[] = await sectionRepository.getAllSectionsByCourse(course);
	const paginatedSections = sections.slice(offset, offset + limit);
	const paginatedSectionsWithLinks = await Promise.all(
		paginatedSections.map(async (section) => {
			const { courseId, ...rawSection } = section;
			const links = await getSectionLinks(courseId, section.id);
			return { ...rawSection, links };
		})
	);
	const response = {
		items: paginatedSectionsWithLinks,
		total: sections.length,
		limit: limit,
		offset: offset,
	};
	res.status(StatusCodes.OK).json(response);
};

const getSectionById = async (req: Request, res: Response): Promise<void> => {
	const course: string = req.params.course;
	const id: string = req.params.section;
	const section: Section | null = await sectionRepository.getSectionByIdFromCourse(course, id);
	if (section) {
		const { courseId, ...rawSection } = section;
		const links = await getSectionLinks(courseId, section.id);
		const sectionWithLinks = { ...rawSection, links };
		res.status(StatusCodes.OK).json(sectionWithLinks);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("section", id));
	}
};

const putSection = async (req: Request, res: Response): Promise<void> => {
	const course: string = req.params.course;
	const id: string = req.params.section;
	const sectionData: Section = { ...req.body, id, courseId: course };
	const result = await sectionRepository.addUpdateSectionInCourse(sectionData);
	if (!result) {
		res.status(StatusCodes.NO_CONTENT).send();
	} else {
		const { courseId, ...rawSection } = result;
		const links = await getSectionLinks(courseId, result.id);
		const resultWithLinks = { ...rawSection, links };
		res.status(StatusCodes.CREATED).json(resultWithLinks);
	}
};

const deleteSection = async (req: Request, res: Response): Promise<void> => {
	const course: string = req.params.course;
	const id: string = req.params.section;
	const deletedSection: Section | null = await sectionRepository.deleteSectionFromCourse(course, id);
	if (deletedSection) {
		const { courseId, ...rawSection } = deletedSection;
		res.status(StatusCodes.OK).json(rawSection);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("section", id));
	}
};

export { getSectionsPaginated, getSectionById, putSection, deleteSection };
