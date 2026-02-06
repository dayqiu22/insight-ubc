import fs from "fs/promises";
import path from "path";

export interface RawCourse {
	id: string;
	title: string;
	dept: string;
	code: string;
}

export interface Course extends RawCourse {
	orgId: string;
}

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "courses.json");

export class Courses {
	private async loadCourses(): Promise<Course[]> {
		try {
			const data = await fs.readFile(DATA_FILE, "utf-8");
			return JSON.parse(data) as Course[];
		} catch {
			return [];
		}
	}

	private async writeCourses(courses: Course[]): Promise<void> {
		const dir = path.dirname(DATA_FILE);
		try {
			await fs.access(dir, fs.constants.F_OK);
		} catch {
			await fs.mkdir(dir, { recursive: true });
		}
		await fs.writeFile(DATA_FILE, JSON.stringify(courses, null, 2));
	}

	public async getAllCoursesByOrg(orgId: string): Promise<Course[]> {
		const courses = await this.loadCourses();
		return courses.filter((course) => course.orgId === orgId);
	}

	public async getCourseByIdFromOrg(orgId: string, id: string): Promise<Course | null> {
		const courses = await this.loadCourses();
		const course = courses.find((c) => c.id === id && c.orgId === orgId);
		return course || null;
	}

	public async deleteCourseFromOrg(orgId: string, id: string): Promise<Course | null> {
		const courses = await this.loadCourses();
		const index = courses.findIndex((course) => course.id === id && course.orgId === orgId);
		if (index === -1) {
			return null;
		}
		const deletedCourse = courses.splice(index, 1)[0];
		await this.writeCourses(courses);
		return deletedCourse;
	}

	public async addUpdateCourseInOrg(newCourse: Course): Promise<Course | void> {
		const courses = await this.loadCourses();
		const index = courses.findIndex((course) => course.id === newCourse.id && course.orgId === newCourse.orgId);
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

	public async deleteAllCoursesFromOrg(orgId: string): Promise<void> {
		const courses = await this.loadCourses();
		const filteredCourses = courses.filter((course) => course.orgId !== orgId);
		await this.writeCourses(filteredCourses);
	}
}
