import { expect } from "chai";
import {
	performSearch,
	projectResources,
	orderResources,
	filterResources,
	sortResources,
	groupAndTransform,
} from "../../src/services/search/evaluateQuery";
import { MAX_RESULT_LIMIT } from "../../src/services/search/searchConsts";
import { InvalidQueryError, QueryError, TooManyResultsError } from "../../src/services/search/searchErrors";
import { DatasetHandlerFactory } from "../../src/services/search/datasets/DatasetHandlerFactory";
import { COURSE_OFFERINGS_KIND } from "../../src/helpers/reqResConstsHelpers";
import { CourseSection, SortDirection, ApplyToken } from "../../src/models/search";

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
			const result = projectResources(dummyData, columns);
			expect(result).to.deep.equal([
				{ title: "Math", avg: 90 },
				{ title: "Science", avg: 85 },
				{ title: "English", avg: 95 },
				{ title: "English", avg: 95 },
			]);
		});

		it("should ignore columns that are not in the object", () => {
			const columns = ["dept", "nonexistent"];
			const result = projectResources(dummyData, columns);
			expect(result).to.deep.equal([{ dept: "math" }, { dept: "sci" }, { dept: "eng" }, { dept: "eng" }]);
		});

		it("should return empty objects if no valid columns are provided", () => {
			const columns: string[] = [];
			const result = projectResources(dummyData, columns);
			expect(result).to.deep.equal([{}, {}, {}, {}]);
		});
	});

	describe("orderCourseSections", () => {
		it("should order course sections based on a numeric column ascending", () => {
			const dataToOrder = [...dummyData];
			const result = orderResources(dataToOrder, "avg");
			expect(result.map((r) => r.id)).to.deep.equal([
				"course2_sec1", // 85
				"course1_sec1", // 90
				"course3_sec1", // 95
				"course3_sec2", // 95
			]);
		});

		it("should order course sections based on a string column ascending", () => {
			const dataToOrder = [...dummyData];
			const result = orderResources(dataToOrder, "dept");
			expect(result.map((r) => r.id)).to.deep.equal([
				"course3_sec1", // eng
				"course3_sec2", // eng
				"course1_sec1", // math
				"course2_sec1", // sci
			]);
		});
	});

	describe("sortCourseSections", () => {
		it("should order course sections ascending by two keys", () => {
			const dataToOrder = [...dummyData];
			const result = sortResources(dataToOrder, { dir: SortDirection.UP, keys: ["avg", "pass"] });
			expect(result.map((r) => r.id)).to.deep.equal([
				"course2_sec1", // avg: 85
				"course1_sec1", // avg: 90
				"course3_sec2", // avg: 95, pass: 150
				"course3_sec1", // avg: 95, pass: 200
			]);
		});

		it("should order course sections descending by two keys", () => {
			const dataToOrder = [...dummyData];
			const result = sortResources(dataToOrder, { dir: SortDirection.DOWN, keys: ["avg", "pass"] });
			expect(result.map((r) => r.id)).to.deep.equal([
				"course3_sec1", // avg: 95, pass: 200
				"course3_sec2", // avg: 95, pass: 150
				"course1_sec1", // avg: 90
				"course2_sec1", // avg: 85
			]);
		});
	});

	describe("filterCourseSections", () => {
		const filterData: CourseSection[] = [
			{
				id: "c1_s1",
				title: "C1",
				dept: "dept1",
				code: "100",
				instructor: "Instr",
				year: 2020,
				avg: 90,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c1_s2",
				title: "C1",
				dept: "dept1",
				code: "100",
				instructor: "Other",
				year: 2020,
				avg: 80,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c1_s3",
				title: "C1",
				dept: "dept1",
				code: "100",
				instructor: "Inst",
				year: 2020,
				avg: 80,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c1_s4",
				title: "C1",
				dept: "dept1",
				code: "100",
				instructor: "Instr",
				year: 2020,
				avg: 100,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c1_s5",
				title: "C1",
				dept: "dept1",
				code: "100",
				instructor: "Instr",
				year: 2020,
				avg: 95,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c1_s6",
				title: "C1",
				dept: "dept1",
				code: "100",
				instructor: "Instr2",
				year: 2020,
				avg: 80,
				pass: 5,
				fail: 0,
				audit: 0,
			},
			{
				id: "c2_s1",
				title: "C2",
				dept: "dept2",
				code: "200",
				instructor: "Instr",
				year: 2021,
				avg: 70,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c2_s2",
				title: "C2",
				dept: "dept2",
				code: "200",
				instructor: "Instr",
				year: 2021,
				avg: 85,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c2_s3",
				title: "C2",
				dept: "dept2",
				code: "200",
				instructor: "Instr",
				year: 2021,
				avg: 80,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c2_s4",
				title: "C2",
				dept: "dept2",
				code: "200",
				instructor: "Instr",
				year: 2020,
				avg: 90,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c2_s5",
				title: "C2",
				dept: "dept2",
				code: "200",
				instructor: "Instr",
				year: 2020,
				avg: 95,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c2_s6",
				title: "C2",
				dept: "dept2",
				code: "200",
				instructor: "Instr2",
				year: 2020,
				avg: 85,
				pass: 15,
				fail: 5,
				audit: 0,
			},
			{
				id: "c3_s1",
				title: "C3",
				dept: "dept3",
				code: "300",
				instructor: "Instr",
				year: 2021,
				avg: 85,
				pass: 9,
				fail: 0,
				audit: 0,
			},
			{
				id: "c3_s2",
				title: "C3",
				dept: "dept3",
				code: "300",
				instructor: "Instr",
				year: 2021,
				avg: 85,
				pass: 11,
				fail: 0,
				audit: 0,
			},
			{
				id: "c3_s3",
				title: "C3",
				dept: "dept3",
				code: "300",
				instructor: "Instr",
				year: 2021,
				avg: 85,
				pass: 10,
				fail: 0,
				audit: 0,
			},
			{
				id: "c3_s4",
				title: "C3",
				dept: "dept3",
				code: "300",
				instructor: "Instr3",
				year: 2020,
				avg: 95,
				pass: 20,
				fail: 10,
				audit: 0,
			},
		];

		it("should return all combined course sections when WHERE is empty", async () => {
			const result = await filterResources({}, filterData);
			expect(result).to.have.lengthOf(16);
			expect(result[0].id).to.equal("c1_s1");
			expect(result[1].id).to.equal("c1_s2");
			expect(result[2].id).to.equal("c1_s3");
			expect(result[3].id).to.equal("c1_s4");
			expect(result[4].id).to.equal("c1_s5");
			expect(result[5].id).to.equal("c1_s6");
			expect(result[6].id).to.equal("c2_s1");
			expect(result[7].id).to.equal("c2_s2");
			expect(result[8].id).to.equal("c2_s3");
			expect(result[9].id).to.equal("c2_s4");
			expect(result[10].id).to.equal("c2_s5");
			expect(result[11].id).to.equal("c2_s6");
			expect(result[12].id).to.equal("c3_s1");
			expect(result[13].id).to.equal("c3_s2");
			expect(result[14].id).to.equal("c3_s3");
			expect(result[15].id).to.equal("c3_s4");
		});

		it("should filter sections based on IS", async () => {
			let filter = { IS: { instructor: "Instr2" } };
			let result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(2);
			expect(result[0].id).to.equal("c1_s6");
			expect(result[1].id).to.equal("c2_s6");

			// Wildcard exact match tests
			filter = { IS: { instructor: "*th*" } };
			result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(1);
			const ids = result.map((r: any) => r.id);
			expect(ids).to.include("c1_s2");

			filter = { IS: { instructor: "O*" } };
			result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(1);
			const prefixIds = result.map((r: any) => r.id);
			expect(prefixIds).to.include("c1_s2");

			filter = { IS: { instructor: "*3" } };
			result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(1);
			const suffixIds = result.map((r: any) => r.id);
			expect(suffixIds).to.include("c3_s4");
		});

		it("should filter sections based on LT", async () => {
			const filter = { LT: { avg: 75 } };
			const result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c2_s1");
		});

		it("should filter sections based on GT", async () => {
			const filter = { GT: { avg: 96 } };
			const result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c1_s4");
		});

		it("should filter sections based on EQ", async () => {
			const filter = { EQ: { pass: 11 } };
			const result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c3_s2");
		});

		it("should filter sections based on AND", async () => {
			const filter = { AND: [{ IS: { dept: "dept1" } }, { EQ: { pass: 10 } }, { EQ: { avg: 90 } }] };
			const result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(1);
			expect(result[0].id).to.equal("c1_s1");
		});

		it("should filter sections based on OR", async () => {
			const filter = { OR: [{ EQ: { pass: 9 } }, { EQ: { fail: 10 } }] };
			const result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(2);
			const expectedIds = ["c3_s1", "c3_s4"];
			expect(expectedIds.includes(result[0].id)).to.be.true;
			expect(expectedIds.includes(result[1].id)).to.be.true;
		});

		it("should filter sections based on NOT", async () => {
			const filter = { NOT: { IS: { instructor: "Instr" } } };
			const result = await filterResources(filter, filterData);
			expect(result).to.have.lengthOf(5);
			expect(result[0].id).to.equal("c1_s2");
			expect(result[1].id).to.equal("c1_s3");
			expect(result[2].id).to.equal("c1_s6");
			expect(result[3].id).to.equal("c2_s6");
			expect(result[4].id).to.equal("c3_s4");
		});
	});

	describe("filterCourseSections errors", () => {
		const emptyData: CourseSection[] = [];
		it("should throw an error for invalid WHERE filter format", async () => {
			const filter = { INVALID: { avg: 90 } };
			const result = filterResources(filter, emptyData);
			await expectToReject(result, InvalidQueryError, QueryError.INVALID_WHERE_FORMAT);
		});

		it("should throw an error for invalid AND array", async () => {
			await expectToReject(
				filterResources({ AND: { IS: { dept: "math" } } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_AND_ARRAY
			);
			await expectToReject(
				filterResources(
					{
						AND: [],
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_AND_ARRAY
			);
			await expectToReject(
				filterResources({ AND: [{ INVALID: { avg: 90 } }] }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_AND_ARRAY
			);
		});

		it("should throw an error for invalid OR array", async () => {
			await expectToReject(
				filterResources({ OR: { IS: { dept: "math" } } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_OR_ARRAY
			);
			await expectToReject(
				filterResources(
					{
						OR: [],
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_OR_ARRAY
			);
			await expectToReject(
				filterResources({ OR: [{ INVALID: { avg: 90 } }] }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_OR_ARRAY
			);
		});

		it("should throw an error for invalid NOT format", async () => {
			await expectToReject(
				filterResources({ NOT: "invalid" }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_NOT_FORMAT
			);
			await expectToReject(
				filterResources(
					{
						NOT: [],
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_NOT_FORMAT
			);
			await expectToReject(
				filterResources({ NOT: { IS: { dept: "math" }, EQ: { avg: 90 } } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_NOT_FORMAT
			);
			await expectToReject(
				filterResources({ NOT: { INVALID: { avg: 90 } } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_NOT_FORMAT
			);
		});

		it("should throw an error for invalid LT format", async () => {
			await expectToReject(
				filterResources({ LT: { avg: "90" } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_LT_FORMAT
			);
			await expectToReject(
				filterResources(
					{
						LT: { invalidField: 90 },
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_LT_FORMAT
			);
			await expectToReject(
				filterResources(
					{
						LT: { avg: 90, year: 2020 },
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_LT_FORMAT
			);
		});

		it("should throw an error for invalid GT format", async () => {
			await expectToReject(
				filterResources({ GT: { avg: "90" } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_GT_FORMAT
			);
			await expectToReject(
				filterResources(
					{
						GT: { invalidField: 90 },
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_GT_FORMAT
			);
			await expectToReject(
				filterResources(
					{
						GT: { avg: 90, year: 2020 },
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_GT_FORMAT
			);
		});

		it("should throw an error for invalid EQ format", async () => {
			await expectToReject(
				filterResources({ EQ: { avg: "90" } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_EQ_FORMAT
			);
			await expectToReject(
				filterResources(
					{
						EQ: { invalidField: 90 },
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_EQ_FORMAT
			);
			await expectToReject(
				filterResources(
					{
						EQ: { avg: 90, year: 2020 },
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_EQ_FORMAT
			);
		});

		it("should throw an error for invalid IS format", async () => {
			await expectToReject(
				filterResources(
					{
						IS: { dept: 100 },
					},
					emptyData
				),
				InvalidQueryError,
				QueryError.INVALID_IS_FORMAT
			);
			await expectToReject(
				filterResources({ IS: { invalidField: "math" } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_IS_FORMAT
			);
			await expectToReject(
				filterResources({ IS: { dept: "math", title: "calculus" } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_IS_FORMAT
			);
		});

		it("should throw an error for invalid asterisk placement", async () => {
			await expectToReject(
				filterResources({ IS: { dept: "m*th" } }, emptyData),
				InvalidQueryError,
				QueryError.INVALID_ASTERISK_PLACEMENT
			);
		});
	});

	describe("groupAndTransform", () => {
		const aggregateData: CourseSection[] = [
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
				id: "course1_sec2",
				title: "Math",
				dept: "math",
				code: "101",
				avg: 80,
				year: 2020,
				pass: 50,
				fail: 10,
				audit: 0,
				instructor: "Bob",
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
				avg: 85,
				year: 2019,
				pass: 150,
				fail: 2,
				audit: 3,
				instructor: "Alice",
			},
		];

		it("should group by 1 column and apply all aggregates", () => {
			const transformations: any = {
				GROUP: ["dept"],
				APPLY: [
					{ maxAvg: { [ApplyToken.MAX]: "avg" } },
					{ minAvg: { [ApplyToken.MIN]: "avg" } },
					{ sumPass: { [ApplyToken.SUM]: "pass" } },
					{ avgFail: { [ApplyToken.AVG]: "fail" } },
					{ countInstructor: { [ApplyToken.COUNT]: "instructor" } },
				],
			};
			const result = groupAndTransform(aggregateData, transformations);
			expect(result).to.deep.equal([
				{
					dept: "eng",
					maxAvg: 95,
					minAvg: 85,
					sumPass: 350,
					avgFail: 1.5,
					countInstructor: 2,
				},
				{
					dept: "math",
					maxAvg: 90,
					minAvg: 80,
					sumPass: 150,
					avgFail: 7.5,
					countInstructor: 2,
				},
				{
					dept: "sci",
					maxAvg: 85,
					minAvg: 85,
					sumPass: 50,
					avgFail: 10,
					countInstructor: 1,
				},
			]);
		});

		it("should group by 2 columns and apply MAX aggregate", () => {
			const transformations: any = {
				GROUP: ["instructor", "year"],
				APPLY: [{ maxAvg: { [ApplyToken.MAX]: "avg" } }],
			};
			const result = groupAndTransform(aggregateData, transformations);
			expect(result).to.deep.equal([
				{ instructor: "Alice", year: 2019, maxAvg: 85 },
				{ instructor: "Alice", year: 2020, maxAvg: 90 },
				{ instructor: "Bob", year: 2020, maxAvg: 80 },
				{ instructor: "Bob", year: 2021, maxAvg: 85 },
				{ instructor: "Charlie", year: 2019, maxAvg: 95 },
			]);
		});
	});

	describe("performSearch", () => {
		it("throws TooManyResultsError when the result exceeds the max limit", async () => {
			const handlers = (DatasetHandlerFactory as any).handlers;
			const originalCourseHandler = handlers[COURSE_OFFERINGS_KIND];
			handlers[COURSE_OFFERINGS_KIND] = {
				getValidColumns: (): string[] => ["title", "dept", "code"],
				generateResources: async (): Promise<any[]> =>
					Array.from({ length: MAX_RESULT_LIMIT + 1 }, (_, index) => ({
						id: `course_${index}`,
						title: "Test Course",
						dept: "cpsc",
						code: `${index}`,
					})),
			};

			const query = {
				WHERE: {},
				OPTIONS: {
					COLUMNS: ["title", "dept", "code"],
				},
			};

			try {
				await expectToReject(
					performSearch(query, COURSE_OFFERINGS_KIND, true),
					TooManyResultsError,
					`Query would return more than ${MAX_RESULT_LIMIT} results`
				);
			} finally {
				handlers[COURSE_OFFERINGS_KIND] = originalCourseHandler;
			}
		});
	});
});
