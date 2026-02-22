import fs from "fs/promises";
import path from "path";

export interface RawCourse {
	id: string;
	title: string;
	dept: string;
	code: string;
}

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "courses.json");

export class Courses {
	private async loadCourses(): Promise<RawCourse[]> {
		try {
			const data = await fs.readFile(DATA_FILE, "utf-8");
			return JSON.parse(data) as RawCourse[];
		} catch {
			return [];
		}
	}

	private async writeCourses(courses: RawCourse[]): Promise<void> {
		const dir = path.dirname(DATA_FILE);
		try {
			await fs.access(dir, fs.constants.F_OK);
		} catch {
			await fs.mkdir(dir, { recursive: true });
		}
		await fs.writeFile(DATA_FILE, JSON.stringify(courses, null, 2));
	}

	public async getAllCourses(): Promise<RawCourse[]> {
		const courses = await this.loadCourses();
		const sortedIdCourses = courses.sort((a, b) => a.id.localeCompare(b.id));
		return sortedIdCourses;
	}

	public async replaceAllCourses(courses: RawCourse[]): Promise<void> {
		await this.writeCourses(courses);
	}

	public async getCourseById(id: string): Promise<RawCourse | null> {
		const courses = await this.loadCourses();
		const course = courses.find((c) => c.id === id);
		return course || null;
	}

	public async deleteCourse(id: string): Promise<RawCourse | null> {
		const courses = await this.loadCourses();
		const index = courses.findIndex((course) => course.id === id);
		if (index === -1) {
			return null;
		}
		const deletedCourse = courses.splice(index, 1)[0];
		await this.writeCourses(courses);
		return deletedCourse;
	}

	public async addUpdateCourse(newCourse: RawCourse): Promise<RawCourse | void> {
		const courses = await this.loadCourses();
		const index = courses.findIndex((course) => course.id === newCourse.id);
		if (index === -1) {
			courses.push(newCourse);
			await this.writeCourses(courses);
			return newCourse;
		}
		const course = courses[index];
		const updatedCourse = { ...course, ...newCourse };
		courses[index] = updatedCourse;
		await this.writeCourses(courses);
		return;
	}

	public async getCoursesBySField(sfield: keyof RawCourse, svalue: string): Promise<RawCourse[]> {
		const courses = await this.loadCourses();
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
	}
}
