import fs from "fs/promises";
import { expect } from "chai";
import type { RawCourse } from "../../src/models/course";
import type { Section } from "../../src/models/section";
import { CourseRepository } from "../../src/repositories/courseRepository";
import { SectionRepository } from "../../src/repositories/sectionRepository";
import { applyCourseOfferingsIngest } from "../../src/services/upload/applyCourseOfferingsIngest";
import { NormalizedOffering } from "../../src/services/upload/types";

const datadir = "./data" as const;

const createOffering = (overrides?: {
	course?: Partial<NormalizedOffering["course"]>;
	section?: Partial<NormalizedOffering["section"]>;
}): NormalizedOffering => {
	const base: NormalizedOffering = {
		course: {
			id: "cpsc310",
			title: "Introduction to Software Engineering",
			dept: "CPSC",
			code: "310",
		},
		section: {
			id: "21w201",
			courseId: "cpsc310",
			instructor: "holmes, reid",
			year: 2021,
			avg: 76.4,
			pass: 167,
			fail: 3,
			audit: 1,
		},
	};

	return {
		course: {
			...base.course,
			...overrides?.course,
		},
		section: {
			...base.section,
			...overrides?.section,
		},
	};
};

const seedData = async (courses: RawCourse[], sections: Section[]): Promise<void> => {
	const courseRepository = new CourseRepository();
	const sectionRepository = new SectionRepository();
	await courseRepository.replaceAllCourses(courses);
	await sectionRepository.replaceAllSections(sections);
};

const readData = async (): Promise<{ courses: RawCourse[]; sections: Section[] }> => {
	const courseRepository = new CourseRepository();
	const sectionRepository = new SectionRepository();
	return {
		courses: await courseRepository.getAllCourses(),
		sections: await sectionRepository.getAllSections(),
	};
};

describe("applyCourseOfferingsIngest", function () {
	beforeEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	afterEach(async () => {
		await fs.rm(datadir, { recursive: true, force: true });
	});

	it("returns zero stats for empty offerings and does not create resources", async () => {
		const stats = await applyCourseOfferingsIngest([]);
		expect(stats).to.deep.equal({
			courses_seen: 0,
			courses_added: 0,
			courses_modified: 0,
			sections_seen: 0,
			sections_added: 0,
			sections_modified: 0,
		});

		const { courses, sections } = await readData();
		expect(courses).to.deep.equal([]);
		expect(sections).to.deep.equal([]);
	});

	it("adds a course and section when datastore is empty", async () => {
		const offering = createOffering();
		const stats = await applyCourseOfferingsIngest([offering]);

		expect(stats).to.deep.equal({
			courses_seen: 1,
			courses_added: 1,
			courses_modified: 0,
			sections_seen: 1,
			sections_added: 1,
			sections_modified: 0,
		});

		const { courses, sections } = await readData();
		expect(courses).to.deep.equal([offering.course]);
		expect(sections).to.deep.equal([offering.section]);
	});

	it("does not modify resources when incoming offerings are identical", async () => {
		const offering = createOffering();
		await seedData([offering.course], [offering.section]);

		const stats = await applyCourseOfferingsIngest([offering]);
		expect(stats).to.deep.equal({
			courses_seen: 1,
			courses_added: 0,
			courses_modified: 0,
			sections_seen: 1,
			sections_added: 0,
			sections_modified: 0,
		});

		const { courses, sections } = await readData();
		expect(courses).to.deep.equal([offering.course]);
		expect(sections).to.deep.equal([offering.section]);
	});

	it("increments courses_modified when mapped course fields differ", async () => {
		const offering = createOffering();
		await seedData(
			[
				{
					...offering.course,
					title: "Old Title",
				},
			],
			[offering.section]
		);

		const stats = await applyCourseOfferingsIngest([offering]);
		expect(stats).to.deep.equal({
			courses_seen: 1,
			courses_added: 0,
			courses_modified: 1,
			sections_seen: 1,
			sections_added: 0,
			sections_modified: 0,
		});

		const { courses } = await readData();
		expect(courses).to.deep.equal([offering.course]);
	});

	it("increments sections_modified when mapped section fields differ", async () => {
		const offering = createOffering();
		await seedData(
			[offering.course],
			[
				{
					...offering.section,
					avg: 60,
				},
			]
		);

		const stats = await applyCourseOfferingsIngest([offering]);
		expect(stats).to.deep.equal({
			courses_seen: 1,
			courses_added: 0,
			courses_modified: 0,
			sections_seen: 1,
			sections_added: 0,
			sections_modified: 1,
		});

		const { sections } = await readData();
		expect(sections).to.deep.equal([offering.section]);
	});

	it("tracks mixed add and modify counts across multiple offerings", async () => {
		const modified = createOffering();
		const added = createOffering({
			course: { id: "math200", title: "Calculus III", dept: "MATH", code: "200" },
			section: {
				id: "22w101",
				courseId: "math200",
				instructor: "newton, isaac",
				year: 2022,
				avg: 82.2,
				pass: 120,
				fail: 2,
				audit: 0,
			},
		});

		await seedData(
			[
				{
					...modified.course,
					title: "Stale Title",
				},
			],
			[
				{
					...modified.section,
					pass: 10,
				},
			]
		);

		const stats = await applyCourseOfferingsIngest([modified, added]);
		expect(stats).to.deep.equal({
			courses_seen: 2,
			courses_added: 1,
			courses_modified: 1,
			sections_seen: 2,
			sections_added: 1,
			sections_modified: 1,
		});

		const { courses, sections } = await readData();
		expect(courses).to.have.deep.members([modified.course, added.course]);
		expect(sections).to.have.deep.members([modified.section, added.section]);
	});

	it("deduplicates incoming resources and applies last occurrence wins", async () => {
		const first = createOffering({
			course: { title: "Old Incoming Title" },
			section: { avg: 70 },
		});
		const second = createOffering({
			course: { title: "Latest Incoming Title" },
			section: { avg: 88.5 },
		});

		const stats = await applyCourseOfferingsIngest([first, second]);
		expect(stats).to.deep.equal({
			courses_seen: 1,
			courses_added: 1,
			courses_modified: 0,
			sections_seen: 1,
			sections_added: 1,
			sections_modified: 0,
		});

		const { courses, sections } = await readData();
		expect(courses).to.deep.equal([second.course]);
		expect(sections).to.deep.equal([second.section]);
	});

	it("processes courses before sections so a new section can be created with a new course", async () => {
		const newOffering = createOffering({
			course: { id: "phys101", title: "Physics I", dept: "PHYS", code: "101" },
			section: {
				id: "20w101",
				courseId: "phys101",
				instructor: "feynman, richard",
				year: 2020,
				avg: 85,
				pass: 200,
				fail: 1,
				audit: 2,
			},
		});

		const stats = await applyCourseOfferingsIngest([newOffering]);
		expect(stats).to.deep.equal({
			courses_seen: 1,
			courses_added: 1,
			courses_modified: 0,
			sections_seen: 1,
			sections_added: 1,
			sections_modified: 0,
		});

		const { courses, sections } = await readData();
		expect(courses).to.deep.equal([newOffering.course]);
		expect(sections).to.deep.equal([newOffering.section]);
		expect(sections[0].courseId).to.equal(courses[0].id);
	});
});
