import { expect } from "chai";
import {
	projectCourseSections,
	orderCourseSections,
	filterCourseSections,
} from "../../src/services/search/evaluateQuery";
import { CourseSection, QueryError } from "../../src/helpers/searchConstHelpers";
import { RawCourse, Courses } from "../../src/models/courses";
import { Section, Sections } from "../../src/models/sections";

const expectToReject = async (promise: Promise<any>, errorType: any, errorMessage?: string): Promise<void> => {
	let caught = false;
	try {
		await promise;
	} catch (error: any) {
		caught = true;
		expect(error).to.be.instanceOf(errorType);
		if (errorMessage) {
			expect(error.message).to.equal(errorMessage);
		}
	}
	if (!caught) {
		expect.fail("Expected promise to be rejected");
	}
};

describe("evaluateQuery methods", () => {
	const dummyData: CourseSection[] = [
		{
			id: "course1_sec1",
			title: "Math",
			dept: "math",
			code: "101",
			avg: 90,
			year: 2020,
			pass: 100,
			fail: 5,
			audit: 2,
			instructor: "Alice",
		},
		{
			id: "course2_sec1",
			title: "Science",
			dept: "sci",
			code: "102",
			avg: 85,
			year: 2021,
			pass: 50,
			fail: 10,
			audit: 0,
			instructor: "Bob",
		},
		{
			id: "course3_sec1",
			title: "English",
			dept: "eng",
			code: "103",
			avg: 95,
			year: 2019,
			pass: 200,
			fail: 1,
			audit: 5,
			instructor: "Charlie",
		},
		{
			id: "course3_sec2",
			title: "English",
			dept: "eng",
			code: "103",
			avg: 95,
			year: 2019,
			pass: 150,
			fail: 2,
			audit: 3,
			instructor: "Alice",
		},
	];

	describe("projectCourseSections", () => {
		it("should project only the requested columns", () => {
			const columns = ["title", "avg"];
			const result = projectCourseSections(dummyData, columns);
			expect(result).to.deep.equal([
				{ title: "Math", avg: 90 },
				{ title: "Science", avg: 85 },
				{ title: "English", avg: 95 },
				{ title: "English", avg: 95 },
			]);
		});

		it("should ignore columns that are not in the object", () => {
			const columns = ["dept", "nonexistent"];
			const result = projectCourseSections(dummyData, columns);
			expect(result).to.deep.equal([{ dept: "math" }, { dept: "sci" }, { dept: "eng" }, { dept: "eng" }]);
		});

		it("should return empty objects if no valid columns are provided", () => {
			const columns: string[] = [];
			const result = projectCourseSections(dummyData, columns);
			expect(result).to.deep.equal([{}, {}, {}, {}]);
		});
	});

	describe("orderCourseSections", () => {
		it("should order course sections based on a numeric column ascending", () => {
			const dataToOrder = [...dummyData];
			const result = orderCourseSections(dataToOrder, "avg");
			expect(result.map((r) => r.id)).to.deep.equal([
				"course2_sec1", // 85
				"course1_sec1", // 90
				"course3_sec1", // 95
				"course3_sec2", // 95
			]);
		});

		it("should order course sections based on a string column ascending", () => {
			const dataToOrder = [...dummyData];
			const result = orderCourseSections(dataToOrder, "dept");
			expect(result.map((r) => r.id)).to.deep.equal([
				"course3_sec1", // eng
				"course3_sec2", // eng
				"course1_sec1", // math
				"course2_sec1", // sci
			]);
		});
	});

	describe("filterCourseSections", () => {
		let originalGetAllCourses: any;
		let originalGetAllSectionsByCourse: any;
		let originalGetAllSections: any;
		let originalGetCourseById: any;

		before(() => {
			originalGetAllCourses = Courses.prototype.getAllCourses;
			originalGetAllSectionsByCourse = Sections.prototype.getAllSectionsByCourse;
			originalGetAllSections = Sections.prototype.getAllSections;
			originalGetCourseById = Courses.prototype.getCourseById;
		});

		after(() => {
			Courses.prototype.getAllCourses = originalGetAllCourses;
			Sections.prototype.getAllSectionsByCourse = originalGetAllSectionsByCourse;
			Sections.prototype.getAllSections = originalGetAllSections;
			Courses.prototype.getCourseById = originalGetCourseById;
		});

		it("should return all combined course sections when WHERE is empty", async () => {
			Courses.prototype.getAllCourses = async (): Promise<RawCourse[]> => [
				{ id: "c1", title: "C1", dept: "dept1", code: "100" },
				{ id: "c2", title: "C2", dept: "dept2", code: "200" },
			];
			Sections.prototype.getAllSectionsByCourse = async (courseId: string): Promise<Section[]> => {
				if (courseId === "c1") {
					return [{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 }];
				}
				if (courseId === "c2") {
					return [{ id: "s2", courseId: "c2", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 }];
				}
				return [];
			};

			const result = await filterCourseSections({});
			expect(result).to.have.lengthOf(2);
			expect(result[0].id).to.equal("c1_s1");
			expect(result[1].id).to.equal("c2_s2");
		});

		it("should filter sections based on IS", async () => {
			Sections.prototype.getAllSections = async (): Promise<Section[]> => {
				return [
					{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 },
					{ id: "s2", courseId: "c1", instructor: "Other", year: 2020, avg: 80, pass: 10, fail: 0, audit: 0 },
					{ id: "s3", courseId: "c1", instructor: "Inst", year: 2020, avg: 80, pass: 10, fail: 0, audit: 0 },
				];
			};
			Courses.prototype.getCourseById = async (courseId: string): Promise<RawCourse | null> => {
				if (courseId === "c1") {
					return { id: "c1", title: "C1", dept: "dept1", code: "100" };
				}
				return null;
			};

			let filter = { IS: { instructor: "Instr" } };
			let result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c1_s1");
			expect(result[0].instructor).to.equal("Instr");

			// Wildcard exact match tests
			filter = { IS: { instructor: "*st*" } };
			result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(2);
			const ids = result.map((r) => r.id);
			expect(ids).to.include("c1_s1");
			expect(ids).to.include("c1_s3");

			filter = { IS: { instructor: "Inst*" } };
			result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(2);
			const prefixIds = result.map((r) => r.id);
			expect(prefixIds).to.include("c1_s1");
			expect(prefixIds).to.include("c1_s3");

			filter = { IS: { instructor: "*r" } };
			result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(2);
			const suffixIds = result.map((r) => r.id);
			expect(suffixIds).to.include("c1_s1");
			expect(suffixIds).to.include("c1_s2");
		});

		it("should filter sections based on LT", async () => {
			Sections.prototype.getAllSections = async (): Promise<Section[]> => {
				return [
					{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 },
					{ id: "s2", courseId: "c1", instructor: "Instr", year: 2020, avg: 100, pass: 10, fail: 0, audit: 0 },
					{ id: "s3", courseId: "c1", instructor: "Instr", year: 2020, avg: 95, pass: 10, fail: 0, audit: 0 },
				];
			};
			Courses.prototype.getCourseById = async (courseId: string): Promise<RawCourse | null> => {
				if (courseId === "c1") {
					return { id: "c1", title: "C1", dept: "dept1", code: "100" };
				}
				return null;
			};

			const filter = { LT: { avg: 95 } };
			const result = await filterCourseSections(filter);
			// Ensures 95 is excluded
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c1_s1");
		});

		it("should filter sections based on GT", async () => {
			Sections.prototype.getAllSections = async (): Promise<Section[]> => {
				return [
					{ id: "s1", courseId: "c2", instructor: "Instr", year: 2021, avg: 70, pass: 10, fail: 0, audit: 0 },
					{ id: "s2", courseId: "c2", instructor: "Instr", year: 2021, avg: 85, pass: 10, fail: 0, audit: 0 },
					{ id: "s3", courseId: "c2", instructor: "Instr", year: 2021, avg: 80, pass: 10, fail: 0, audit: 0 },
				];
			};
			Courses.prototype.getCourseById = async (courseId: string): Promise<RawCourse | null> => {
				if (courseId === "c2") {
					return { id: "c2", title: "C2", dept: "dept2", code: "200" };
				}
				return null;
			};

			const filter = { GT: { avg: 80 } };
			const result = await filterCourseSections(filter);
			// Ensures 80 is excluded
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c2_s2");
		});

		it("should filter sections based on EQ", async () => {
			Sections.prototype.getAllSections = async (): Promise<Section[]> => {
				return [
					{ id: "s1", courseId: "c3", instructor: "Instr", year: 2021, avg: 85, pass: 9, fail: 0, audit: 0 },
					{ id: "s2", courseId: "c3", instructor: "Instr", year: 2021, avg: 85, pass: 11, fail: 0, audit: 0 },
					{ id: "s3", courseId: "c3", instructor: "Instr", year: 2021, avg: 85, pass: 10, fail: 0, audit: 0 },
				];
			};
			Courses.prototype.getCourseById = async (courseId: string): Promise<RawCourse | null> => {
				if (courseId === "c3") {
					return { id: "c3", title: "C3", dept: "dept3", code: "300" };
				}
				return null;
			};

			const filter = { EQ: { pass: 10 } };
			const result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c3_s3");
		});

		it("should filter sections based on AND", async () => {
			Courses.prototype.getAllCourses = async (): Promise<RawCourse[]> => {
				return [
					{ id: "c1", title: "C1", dept: "dept1", code: "100" },
					{ id: "c2", title: "C2", dept: "dept2", code: "200" },
				];
			};
			Sections.prototype.getAllSectionsByCourse = async (courseId: string): Promise<Section[]> => {
				if (courseId === "c1") {
					return [
						{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 },
						{ id: "s2", courseId: "c1", instructor: "Instr2", year: 2020, avg: 80, pass: 5, fail: 0, audit: 0 },
					];
				}
				return [];
			};
			Sections.prototype.getAllSections = async (): Promise<Section[]> => {
				return [
					{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 },
					{ id: "s2", courseId: "c1", instructor: "Instr2", year: 2020, avg: 80, pass: 5, fail: 0, audit: 0 },
				];
			};
			Courses.prototype.getCourseById = async (courseId: string): Promise<RawCourse | null> => {
				if (courseId === "c1") {
					return { id: "c1", title: "C1", dept: "dept1", code: "100" };
				}
				return null;
			};

			const filter = { AND: [{ IS: { dept: "dept1" } }, { EQ: { pass: 10 } }] };
			const result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c1_s1");
		});

		it("should filter sections based on OR", async () => {
			Sections.prototype.getAllSections = async (): Promise<Section[]> => {
				return [
					{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 },
					{ id: "s2", courseId: "c2", instructor: "Instr2", year: 2020, avg: 85, pass: 15, fail: 5, audit: 0 },
					{ id: "s3", courseId: "c3", instructor: "Instr3", year: 2020, avg: 95, pass: 20, fail: 10, audit: 0 },
				];
			};
			Courses.prototype.getCourseById = async (courseId: string): Promise<RawCourse | null> => {
				if (courseId === "c1") return { id: "c1", title: "C1", dept: "dept1", code: "100" };
				if (courseId === "c2") return { id: "c2", title: "C2", dept: "dept2", code: "200" };
				return null;
			};
			const filter = { OR: [{ EQ: { pass: 10 } }, { EQ: { fail: 5 } }] };
			const result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(2);
			const expectedIds = ["c1_s1", "c2_s2"];
			expect(expectedIds.includes(result[0].id)).to.be.true;
			expect(expectedIds.includes(result[1].id)).to.be.true;
		});

		it("should filter sections based on NOT", async () => {
			Courses.prototype.getAllCourses = async (): Promise<RawCourse[]> => [
				{ id: "c1", title: "C1", dept: "dept1", code: "100" },
				{ id: "c2", title: "C2", dept: "dept2", code: "200" },
			];
			Sections.prototype.getAllSectionsByCourse = async (courseId: string): Promise<Section[]> => {
				if (courseId === "c1")
					return [{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 }];
				if (courseId === "c2")
					return [{ id: "s2", courseId: "c2", instructor: "Instr", year: 2020, avg: 95, pass: 10, fail: 0, audit: 0 }];
				return [];
			};
			Sections.prototype.getAllSections = async (): Promise<Section[]> => {
				return [
					{ id: "s1", courseId: "c1", instructor: "Instr", year: 2020, avg: 90, pass: 10, fail: 0, audit: 0 },
					{ id: "s2", courseId: "c2", instructor: "Instr", year: 2020, avg: 95, pass: 10, fail: 0, audit: 0 },
				];
			};
			Courses.prototype.getCourseById = async (courseId: string): Promise<RawCourse | null> => {
				if (courseId === "c1") return { id: "c1", title: "C1", dept: "dept1", code: "100" };
				if (courseId === "c2") return { id: "c2", title: "C2", dept: "dept2", code: "200" };
				return null;
			};

			const filter = { NOT: { EQ: { avg: 90 } } };
			const result = await filterCourseSections(filter);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c2_s2");
		});
	});

	describe("filterCourseSections errors", () => {
		it("should throw an error for invalid WHERE filter format", async () => {
			const filter = { INVALID: { avg: 90 } };
			await expectToReject(filterCourseSections(filter), Error, QueryError.INVALID_WHERE_FORMAT);
		});

		it("should throw an error for invalid AND array", async () => {
			await expectToReject(
				filterCourseSections({ AND: { IS: { dept: "math" } } }),
				Error,
				QueryError.INVALID_AND_ARRAY
			);
			await expectToReject(filterCourseSections({ AND: [] }), Error, QueryError.INVALID_AND_ARRAY);
			await expectToReject(
				filterCourseSections({ AND: [{ INVALID: { avg: 90 } }] }),
				Error,
				QueryError.INVALID_AND_ARRAY
			);
		});

		it("should throw an error for invalid OR array", async () => {
			await expectToReject(filterCourseSections({ OR: { IS: { dept: "math" } } }), Error, QueryError.INVALID_OR_ARRAY);
			await expectToReject(filterCourseSections({ OR: [] }), Error, QueryError.INVALID_OR_ARRAY);
			await expectToReject(
				filterCourseSections({ OR: [{ INVALID: { avg: 90 } }] }),
				Error,
				QueryError.INVALID_OR_ARRAY
			);
		});

		it("should throw an error for invalid NOT format", async () => {
			await expectToReject(filterCourseSections({ NOT: "invalid" }), Error, QueryError.INVALID_NOT_FORMAT);
			await expectToReject(filterCourseSections({ NOT: [] }), Error, QueryError.INVALID_NOT_FORMAT);
			await expectToReject(
				filterCourseSections({ NOT: { IS: { dept: "math" }, EQ: { avg: 90 } } }),
				Error,
				QueryError.INVALID_NOT_FORMAT
			);
			await expectToReject(
				filterCourseSections({ NOT: { INVALID: { avg: 90 } } }),
				Error,
				QueryError.INVALID_NOT_FORMAT
			);
		});

		it("should throw an error for invalid LT format", async () => {
			await expectToReject(filterCourseSections({ LT: { avg: "90" } }), Error, QueryError.INVALID_LT_FORMAT);
			await expectToReject(
				filterCourseSections({
					LT: { invalidField: 90 },
				}),
				Error,
				QueryError.INVALID_LT_FORMAT
			);
			await expectToReject(
				filterCourseSections({
					LT: { avg: 90, year: 2020 },
				}),
				Error,
				QueryError.INVALID_LT_FORMAT
			);
		});

		it("should throw an error for invalid GT format", async () => {
			await expectToReject(filterCourseSections({ GT: { avg: "90" } }), Error, QueryError.INVALID_GT_FORMAT);
			await expectToReject(
				filterCourseSections({
					GT: { invalidField: 90 },
				}),
				Error,
				QueryError.INVALID_GT_FORMAT
			);
			await expectToReject(
				filterCourseSections({
					GT: { avg: 90, year: 2020 },
				}),
				Error,
				QueryError.INVALID_GT_FORMAT
			);
		});

		it("should throw an error for invalid EQ format", async () => {
			await expectToReject(filterCourseSections({ EQ: { avg: "90" } }), Error, QueryError.INVALID_EQ_FORMAT);
			await expectToReject(
				filterCourseSections({
					EQ: { invalidField: 90 },
				}),
				Error,
				QueryError.INVALID_EQ_FORMAT
			);
			await expectToReject(
				filterCourseSections({
					EQ: { avg: 90, year: 2020 },
				}),
				Error,
				QueryError.INVALID_EQ_FORMAT
			);
		});

		it("should throw an error for invalid IS format", async () => {
			await expectToReject(filterCourseSections({ IS: { dept: 100 } }), Error, QueryError.INVALID_IS_FORMAT);
			await expectToReject(filterCourseSections({ IS: { invalidField: "math" } }), Error, QueryError.INVALID_IS_FORMAT);
			await expectToReject(
				filterCourseSections({ IS: { dept: "math", title: "calculus" } }),
				Error,
				QueryError.INVALID_IS_FORMAT
			);
		});

		it("should throw an error for invalid asterisk placement", async () => {
			await expectToReject(
				filterCourseSections({ IS: { dept: "m*th" } }),
				Error,
				QueryError.INVALID_ASTERISK_PLACEMENT
			);
		});
	});
});
