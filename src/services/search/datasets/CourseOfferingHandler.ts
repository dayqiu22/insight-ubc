import { NestedDatasetHandler } from "./DatasetHandler";
import type { RawCourse } from "../../../models/course";
import type { Section } from "../../../models/section";
import { CourseRepository } from "../../../repositories/courseRepository";
import { SectionRepository } from "../../../repositories/sectionRepository";
import { CourseSection } from "../../../models/search";
import { COURSE_FIELDS, SECTION_FIELDS } from "../searchConsts";

export class CourseOfferingsHandler extends NestedDatasetHandler<RawCourse, Section, CourseSection> {
	protected validColumns = [...COURSE_FIELDS, ...SECTION_FIELDS];
	private readonly parentRepository = new CourseRepository();
	private readonly childRepository = new SectionRepository();

	protected async parentGetAll(): Promise<RawCourse[]> {
		return this.parentRepository.getAllCourses();
	}

	protected async childGetAllByParentId(parentId: string): Promise<Section[]> {
		return this.childRepository.getAllSectionsByCourse(parentId);
	}

	protected combineParentAndChild(parent: RawCourse, child: Section): CourseSection {
		const { id: courseId, ...courseNoId } = parent ?? {
			id: "",
			title: "",
			dept: "",
			code: "",
		};
		const sectionId = child.id;
		const sectionNoId = {
			instructor: child.instructor,
			year: child.year,
			avg: child.avg,
			pass: child.pass,
			fail: child.fail,
			audit: child.audit,
		};
		return { id: `${courseId}_${sectionId}`, ...courseNoId, ...sectionNoId };
	}
}
