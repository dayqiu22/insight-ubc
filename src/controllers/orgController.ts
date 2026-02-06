import { Request, Response } from "express";
import { Organization, Organizations } from "../models/organizations";
import { Course, Courses, RawCourse } from "../models/courses";
import { Section, Sections, RawSection } from "../models/sections";
import { API_BASE_URL, ORGS_PREFIX, COURSES_PREFIX, notFoundResponse } from "../helpers/constantsAndHelpers";
import { StatusCodes } from "http-status-codes";

const orgModel = new Organizations();
const courseModel = new Courses();
const sectionModel = new Sections();

const getOrgLinks = async (orgId: string): Promise<{ self: string; courses: string[] }> => {
	const url = `${API_BASE_URL}/${ORGS_PREFIX}/${orgId}`;
	const courses = await courseModel.getAllCoursesByOrg(orgId);
	const courseLinks = courses.map((course) => `${url}/${COURSES_PREFIX}/${course.id}`);
	return {
		self: url,
		courses: courseLinks,
	};
};

const getAllOrgs = async (req: Request, res: Response): Promise<void> => {
	const orgs: Organization[] = await orgModel.getAllOrganizations();
	const orgsWithLinks = await Promise.all(
		orgs.map(async (org) => {
			const links = await getOrgLinks(org.id);
			return { ...org, links };
		})
	);
	res.status(StatusCodes.OK).json(orgsWithLinks);
};

const getOrgById = async (req: Request, res: Response): Promise<void> => {
	const id: string = req.params.org;
	const org: Organization | null = await orgModel.getOrganizationById(id);
	if (org) {
		const links = await getOrgLinks(org.id);
		const orgWithLinks = { ...org, links };
		res.status(StatusCodes.OK).json(orgWithLinks);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("org", id));
	}
};

const putOrg = async (req: Request, res: Response): Promise<void> => {
	const id: string = req.params.org;
	const orgData: Organization = { ...req.body, id };
	const result = await orgModel.addUpdateOrganization(orgData);
	if (!result) {
		res.status(StatusCodes.NO_CONTENT).send();
	} else {
		const links = await getOrgLinks(result.id);
		const resultWithLinks = { ...result, links };
		res.status(StatusCodes.CREATED).json(resultWithLinks);
	}
};

const deleteOrg = async (req: Request, res: Response): Promise<void> => {
	const id: string = req.params.org;
	const deletedOrg: Organization | null = await orgModel.deleteOrganization(id);
	if (deletedOrg) {
		// get courses to be deleted for the org
		const courses: Course[] = await courseModel.getAllCoursesByOrg(id);
		const rawCourses: RawCourse[] = courses.map((course) => {
			const { orgId, ...rawCourse } = course;
			return rawCourse;
		});

		// get sections to be deleted for each course in the org
		const coursesWithSections = await Promise.all(
			rawCourses.map(async (course) => {
				const sections: Section[] = await sectionModel.getAllSectionsByCourse(id, course.id);
				const rawSections: RawSection[] = sections.map((section) => {
					const { orgId, courseId, ...rawSection } = section;
					return rawSection;
				});
				return { ...course, sections: rawSections };
			})
		);

		await Promise.all(
			rawCourses.map(async (course) => {
				await sectionModel.deleteAllSectionsFromCourse(id, course.id);
			})
		);
		await courseModel.deleteAllCoursesFromOrg(id);
		const orgWithCoursesAndSections = { ...deletedOrg, courses: coursesWithSections };
		res.status(StatusCodes.OK).json(orgWithCoursesAndSections);
	} else {
		res.status(StatusCodes.NOT_FOUND).json(notFoundResponse("org", id));
	}
};

export { getAllOrgs, getOrgById, putOrg, deleteOrg };
