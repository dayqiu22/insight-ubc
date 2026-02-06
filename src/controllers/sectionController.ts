import { Request, Response } from "express";
import { Section, Sections } from "../models/sections";
import {
	API_BASE_URL,
	ORGS_PREFIX,
	COURSES_PREFIX,
	SECTIONS_PREFIX,
	notFoundResponse,
} from "../helpers/constantsAndHelpers";
import { StatusCodes } from "http-status-codes";

const sectionModel = new Sections();

const getSectionLinks = async (
	orgId: string,
	courseId: string,
	sectionId: string
): Promise<{ self: string; course: string }> => {
	const url = `${API_BASE_URL}/${ORGS_PREFIX}/${orgId}/${COURSES_PREFIX}/${courseId}/${SECTIONS_PREFIX}/${sectionId}`;
	return {
		self: url,
		course: `${API_BASE_URL}/${ORGS_PREFIX}/${orgId}/${COURSES_PREFIX}/${courseId}`,
	};
};

const getAllSections = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const course: string = req.params.course;
	const sections: Section[] = await sectionModel.getAllSectionsByCourse(org, course);
	const sectionsWithLinks = await Promise.all(
		sections.map(async (section) => {
			const { orgId, courseId, ...rawSection } = section;
			const links = await getSectionLinks(orgId, courseId, section.id);
			return { ...rawSection, links };
		})
	);
	res.status(StatusCodes.OK).json(sectionsWithLinks);
};

const getSectionById = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const course: string = req.params.course;
	const id: string = req.params.section;
	const section: Section | null = await sectionModel.getSectionByIdFromCourse(org, course, id);
	if (section) {
		const { orgId, courseId, ...rawSection } = section;
		const links = await getSectionLinks(orgId, courseId, section.id);
		const sectionWithLinks = { ...rawSection, links };
		res.status(StatusCodes.OK).json(sectionWithLinks);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("section", id));
	}
};

const putSection = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const course: string = req.params.course;
	const id: string = req.params.section;
	const sectionData: Section = { ...req.body, id, courseId: course, orgId: org };
	const result = await sectionModel.addUpdateSectionInCourse(sectionData);
	if (!result) {
		res.status(StatusCodes.NO_CONTENT).send();
	} else {
		const { orgId, courseId, ...rawSection } = result;
		const links = await getSectionLinks(orgId, courseId, result.id);
		const resultWithLinks = { ...rawSection, links };
		res.status(StatusCodes.CREATED).json(resultWithLinks);
	}
};

const deleteSection = async (req: Request, res: Response): Promise<void> => {
	const org: string = req.params.org;
	const course: string = req.params.course;
	const id: string = req.params.section;
	const deletedSection: Section | null = await sectionModel.deleteSectionFromCourse(org, course, id);
	if (deletedSection) {
		const { courseId, orgId, ...rawSection } = deletedSection;
		res.status(StatusCodes.OK).json(rawSection);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("section", id));
	}
};

export { getAllSections, getSectionById, putSection, deleteSection };
