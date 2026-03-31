import type { Query } from "../../src/services/search/searchTypes";

const { expect } = require("chai") as typeof import("chai");
const { COURSE_OFFERINGS_KIND, FACILITIES_KIND } =
	require("../../src/helpers/reqResConstsHelpers") as typeof import("../../src/helpers/reqResConstsHelpers");
const { InvalidQueryError, QueryError } =
	require("../../src/services/search/searchErrors") as typeof import("../../src/services/search/searchErrors");
const { ApplyToken, SortDirection } =
	require("../../src/services/search/searchTypes") as typeof import("../../src/services/search/searchTypes");
const { validateQuery } =
	require("../../src/services/search/validateQuery") as typeof import("../../src/services/search/validateQuery");

describe("validateQuery", () => {
	it("accepts a valid v1 course_offerings query", () => {
		const query: Query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code", "avg"],
				ORDER: "avg",
			},
		};

		expect(() => validateQuery(query, COURSE_OFFERINGS_KIND, true)).to.not.throw();
	});

	it("accepts a valid v2 facilities transformations query", () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["type", "maxSeats"],
				ORDER: { dir: SortDirection.UP, keys: ["maxSeats"] },
			},
			TRANSFORMATIONS: {
				GROUP: ["type"],
				APPLY: [{ maxSeats: { [ApplyToken.MAX]: "seats" } }],
			},
		} as unknown as Query;

		expect(() => validateQuery(query, FACILITIES_KIND, false)).to.not.throw();
	});

	it("rejects mixed course_offerings and facilities columns in v2", () => {
		const query: Query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "instructor"],
			},
		};

		expect(() => validateQuery(query, FACILITIES_KIND, false)).to.throw(
			InvalidQueryError,
			QueryError.CANNOT_MIX_FIELDS
		);
	});

	it("rejects invalid v2 sort direction", () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["name", "type"],
				ORDER: { dir: "SIDEWAYS", keys: ["name"] },
			},
		} as unknown as Query;

		expect(() => validateQuery(query, FACILITIES_KIND, false)).to.throw(
			InvalidQueryError,
			QueryError.INVALID_SORT_DIRECTION
		);
	});

	it("rejects invalid APPLY token", () => {
		const query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["type", "badApply"],
			},
			TRANSFORMATIONS: {
				GROUP: ["type"],
				APPLY: [{ badApply: { WRONG: "seats" } }],
			},
		} as unknown as Query;

		expect(() => validateQuery(query, FACILITIES_KIND, false)).to.throw(
			InvalidQueryError,
			QueryError.INVALID_APPLYTOKEN
		);
	});

	it("rejects object ORDER in v1 queries", () => {
		const query: Query = {
			WHERE: {},
			OPTIONS: {
				COLUMNS: ["dept", "code"],
				ORDER: { dir: SortDirection.UP, keys: ["dept"] },
			},
		};

		expect(() => validateQuery(query, COURSE_OFFERINGS_KIND, true)).to.throw(
			InvalidQueryError,
			QueryError.ORDER_KEY_NOT_IN_COLUMNS
		);
	});
});
