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
	orgId: string;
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

	public async getAllSectionsByCourse(orgId: string, courseId: string): Promise<Section[]> {
		const sections = await this.loadSections();
		return sections.filter((section) => section.courseId === courseId && section.orgId === orgId);
	}

	public async getSectionByIdFromCourse(orgId: string, courseId: string, id: string): Promise<Section | null> {
		const sections = await this.loadSections();
		const section = sections.find((s) => s.id === id && s.courseId === courseId && s.orgId === orgId);
		return section || null;
	}

	public async deleteSectionFromCourse(orgId: string, courseId: string, id: string): Promise<Section | null> {
		const sections = await this.loadSections();
		const index = sections.findIndex(
			(section) => section.id === id && section.courseId === courseId && section.orgId === orgId
		);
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
			if (section.id === newSection.id) {
				if (section.courseId === newSection.courseId) {
					if (section.orgId === newSection.orgId) {
						return true;
					}
				}
			}
			return false;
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

	public async deleteAllSectionsFromCourse(orgId: string, courseId: string): Promise<void> {
		const sections = await this.loadSections();
		const filteredSections = sections.filter((section) => {
			return !(section.courseId === courseId && section.orgId === orgId);
		});
		await this.writeSections(filteredSections);
	}
}
