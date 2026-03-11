import { RawCourse } from "../../models/courses";
import { Section } from "../../models/sections";

export const getCoursesBySField = (sfield: keyof RawCourse, svalue: string, courses: RawCourse[]): RawCourse[] => {
	if (svalue.startsWith("*") && svalue.endsWith("*")) {
		const substring = svalue.slice(1, -1);
		return courses.filter((course) => {
			if (typeof course[sfield] !== "string") {
				return false;
			}
			return course[sfield].includes(substring);
		});
	} else if (svalue.startsWith("*")) {
		const suffix = svalue.slice(1);
		return courses.filter((course) => {
			if (typeof course[sfield] !== "string") {
				return false;
			}
			return course[sfield].endsWith(suffix);
		});
	} else if (svalue.endsWith("*")) {
		const prefix = svalue.slice(0, -1);
		return courses.filter((course) => {
			if (typeof course[sfield] !== "string") {
				return false;
			}
			return course[sfield].startsWith(prefix);
		});
	} else {
		return courses.filter((course) => {
			return course[sfield] === svalue;
		});
	}
};

export const getSectionsBySField = (sfield: keyof Section, svalue: string, sections: Section[]): Section[] => {
	if (svalue.startsWith("*") && svalue.endsWith("*")) {
		const substring = svalue.slice(1, -1);
		return sections.filter((section) => {
			if (typeof section[sfield] !== "string") {
				return false;
			}
			return section[sfield].includes(substring);
		});
	} else if (svalue.startsWith("*")) {
		const suffix = svalue.slice(1);
		return sections.filter((section) => {
			if (typeof section[sfield] !== "string") {
				return false;
			}
			return section[sfield].endsWith(suffix);
		});
	} else if (svalue.endsWith("*")) {
		const prefix = svalue.slice(0, -1);
		return sections.filter((section) => {
			if (typeof section[sfield] !== "string") {
				return false;
			}
			return section[sfield].startsWith(prefix);
		});
	} else {
		return sections.filter((section) => {
			return section[sfield] === svalue;
		});
	}
};

export const getSectionsByMField = (
	mfield: keyof Section,
	mvalue: Number,
	operator: "LT" | "GT" | "EQ",
	sections: Section[]
): Section[] => {
	if (operator === "LT") {
		return sections.filter((section) => {
			if (section[mfield] === undefined) {
				return false;
			}
			return section[mfield] < mvalue;
		});
	} else if (operator === "GT") {
		return sections.filter((section) => {
			if (section[mfield] === undefined) {
				return false;
			}
			return section[mfield] > mvalue;
		});
	} else {
		return sections.filter((section) => {
			if (section[mfield] === undefined) {
				return false;
			}
			return section[mfield] === mvalue;
		});
	}
};
