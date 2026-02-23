import fs from "fs/promises";
import path from "path";

export interface RawSection {
	id: string;
	instructor: string;
	year: Number;
	avg: Number;
	pass: Number;
	fail: Number;
	audit: Number;
}

export interface Section extends RawSection {
	courseId: string;
}

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "sections.json");

export class Sections {
	private async loadSections(): Promise<Section[]> {
		try {
			const data = await fs.readFile(DATA_FILE, "utf-8");
			return JSON.parse(data) as Section[];
		} catch {
			return [];
		}
	}
	private async writeSections(sections: Section[]): Promise<void> {
		const dir = path.dirname(DATA_FILE);
		try {
			await fs.access(dir, fs.constants.F_OK);
		} catch {
			await fs.mkdir(dir, { recursive: true });
		}
		await fs.writeFile(DATA_FILE, JSON.stringify(sections, null, 2));
	}

	public async getAllSections(): Promise<Section[]> {
		return this.loadSections();
	}

	public async getAllSectionsByCourse(courseId: string): Promise<Section[]> {
		const sections = await this.loadSections();
		const sectionsInCourse = sections.filter((section) => section.courseId === courseId);
		const sortedIdSections = sectionsInCourse.sort((a, b) => a.id.localeCompare(b.id));
		return sortedIdSections;
	}

	public async replaceAllSections(sections: Section[]): Promise<void> {
		await this.writeSections(sections);
	}

	public async getSectionByIdFromCourse(courseId: string, id: string): Promise<Section | null> {
		const sections = await this.loadSections();
		const section = sections.find((s) => s.id === id && s.courseId === courseId);
		return section || null;
	}

	public async deleteSectionFromCourse(courseId: string, id: string): Promise<Section | null> {
		const sections = await this.loadSections();
		const index = sections.findIndex((section) => section.id === id && section.courseId === courseId);
		if (index === -1) {
			return null;
		}
		const deletedSection = sections.splice(index, 1)[0];
		await this.writeSections(sections);
		return deletedSection;
	}

	public async addUpdateSectionInCourse(newSection: Section): Promise<Section | void> {
		const sections = await this.loadSections();
		const index = sections.findIndex((section) => {
			return section.id === newSection.id && section.courseId === newSection.courseId;
		});
		if (index === -1) {
			sections.push(newSection);
			await this.writeSections(sections);
			return newSection;
		}
		const section = sections[index];
		const updatedSection = { ...section, ...newSection };
		sections[index] = updatedSection;
		await this.writeSections(sections);
		return;
	}

	public async deleteAllSectionsFromCourse(courseId: string): Promise<number> {
		const sections = await this.loadSections();
		const filteredSections = sections.filter((section) => {
			return !(section.courseId === courseId);
		});
		await this.writeSections(filteredSections);

		const sectionsCount = sections.length;
		const deletedCount = sectionsCount - filteredSections.length;
		return deletedCount;
	}

	public async getSectionsByMField(
		mfield: keyof Section,
		mvalue: Number,
		operator: "LT" | "GT" | "EQ"
	): Promise<Section[]> {
		const sections = await this.loadSections();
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
	}

	public async getSectionsBySField(sfield: keyof Section, svalue: string): Promise<Section[]> {
		const sections = await this.loadSections();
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
	}
}
