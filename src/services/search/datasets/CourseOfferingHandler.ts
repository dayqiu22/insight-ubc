import { NestedDatasetHandler } from "./DatasetHandler";
import { Courses, RawCourse } from "../../../models/courses";
import { Sections, Section } from "../../../models/sections";
import { CourseSection, COURSE_FIELDS, SECTION_FIELDS } from "../searchTypes";

export class CourseOfferingsHandler extends NestedDatasetHandler<RawCourse, Section, CourseSection> {
	protected validColumns = [...COURSE_FIELDS, ...SECTION_FIELDS];
	protected model = new Courses();
	protected childModel = new Sections();

	protected async parentGetAll(): Promise<RawCourse[]> {
		return this.model.getAllCourses();
	}

	protected async childGetAllByParentId(parentId: string): Promise<Section[]> {
		return this.childModel.getAllSectionsByCourse(parentId);
	}

	protected combineParentAndChild(parent: RawCourse, child: Section): CourseSection {
		const { id: courseId, ...courseNoId } = parent ?? {
			id: "",
			title: "",
			dept: "",
			code: "",
		};
		const { id: sectionId, courseId: sectionCourseId, ...sectionNoId } = child;
		return { id: `${courseId}_${sectionId}`, ...courseNoId, ...sectionNoId };
	}
}
