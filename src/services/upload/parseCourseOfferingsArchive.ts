import JSZip from "jszip";
import { IngestParseResult, IngestParseStats, NormalizedCourse, NormalizedOffering, NormalizedSection } from "./types";
import { DATASET_INVALID_ZIP_MESSAGE, DATASET_MISSING_COURSES_ROOT_MESSAGE } from "../../helpers/reqResConstsHelpers";

const INVALID_ZIP_MESSAGE = DATASET_INVALID_ZIP_MESSAGE;
const MISSING_COURSES_ROOT_MESSAGE = DATASET_MISSING_COURSES_ROOT_MESSAGE;
const OVERALL_SECTION_YEAR = 1900;

interface NormalizedRecordsResult {
	recordsSeen: number;
	recordsNormalized: number;
	recordsSkipped: number;
	offerings: NormalizedOffering[];
}

interface CourseFileParseResult {
	fileProcessed: boolean;
	fileSkipped: boolean;
	records: NormalizedRecordsResult;
}

interface ParsedCourseRecordFields {
	subject: string;
	courseCode: string;
	title: string;
	professor: string;
	sectionName: string;
	offeringId: string | number;
}

const zeroStats = (): IngestParseStats => {
	return {
		filesTotal: 0,
		filesProcessed: 0,
		filesSkipped: 0,
		recordsSeen: 0,
		recordsNormalized: 0,
		recordsSkipped: 0,
	};
};

const asObject = (value: unknown): Record<string, unknown> | null => {
	if (typeof value === "object" && value !== null && !Array.isArray(value)) {
		return value as Record<string, unknown>;
	}
	return null;
};

const asString = (value: unknown): string | null => {
	if (typeof value !== "string") {
		return null;
	}
	return value;
};

const asNumber = (value: unknown): number | null => {
	if (typeof value === "number" && Number.isFinite(value)) {
		return value;
	}

	if (typeof value === "string" && value.trim().length > 0) {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) {
			return parsed;
		}
	}

	return null;
};

const parseRequiredCourseRecordFields = (raw: Record<string, unknown>): ParsedCourseRecordFields | null => {
	const subject = asString(raw.Subject);
	const courseCode = asString(raw.Course);
	const title = asString(raw.Title);
	const professor = asString(raw.Professor);
	const sectionName = asString(raw.Section);

	if (subject === null || courseCode === null || title === null || professor === null || sectionName === null) {
		return null;
	}

	const offeringId = raw.id;
	if (typeof offeringId !== "string" && typeof offeringId !== "number") {
		return null;
	}

	return { subject, courseCode, title, professor, sectionName, offeringId };
};

const parseYear = (raw: Record<string, unknown>, sectionName: string): number | null => {
	const isOverall = sectionName.toLowerCase() === "overall";
	return isOverall ? OVERALL_SECTION_YEAR : asNumber(raw.Year);
};

const parseSectionMetrics = (
	raw: Record<string, unknown>,
	sectionName: string
): Pick<NormalizedSection, "year" | "avg" | "pass" | "fail" | "audit"> | null => {
	const year = parseYear(raw, sectionName);
	const avg = asNumber(raw.Avg);
	const pass = asNumber(raw.Pass);
	const fail = asNumber(raw.Fail);
	const audit = asNumber(raw.Audit);

	if (year === null || avg === null || pass === null || fail === null || audit === null) {
		return null;
	}

	return { year, avg, pass, fail, audit };
};

const normalizeOffering = (record: unknown): NormalizedOffering | null => {
	const raw = asObject(record);
	if (!raw) {
		return null;
	}

	const parsedRecordFields = parseRequiredCourseRecordFields(raw);
	if (!parsedRecordFields) {
		return null;
	}

	const sectionMetrics = parseSectionMetrics(raw, parsedRecordFields.sectionName);
	if (!sectionMetrics) {
		return null;
	}

	const courseId = `${parsedRecordFields.subject}${parsedRecordFields.courseCode}`;
	const course: NormalizedCourse = createNormalizedCourse(parsedRecordFields, courseId);
	const section: NormalizedSection = createNormalizedSection(parsedRecordFields, sectionMetrics, courseId);
	return { course, section };
};

const createNormalizedCourse = (parsedRecordFields: ParsedCourseRecordFields, courseId: string): NormalizedCourse => {
	return {
		id: courseId,
		title: parsedRecordFields.title,
		dept: parsedRecordFields.subject,
		code: parsedRecordFields.courseCode,
	};
};

const createNormalizedSection = (
	parsedRecordFields: ParsedCourseRecordFields,
	sectionMetrics: Pick<NormalizedSection, "year" | "avg" | "pass" | "fail" | "audit">,
	courseId: string
): NormalizedSection => {
	return {
		id: `${parsedRecordFields.offeringId}`,
		courseId,
		instructor: parsedRecordFields.professor,
		...sectionMetrics,
	};
};

const getSortedCourseFilePaths = (zip: JSZip): string[] => {
	return Object.values(zip.files)
		.filter((entry) => {
			return !entry.dir && entry.name.startsWith("courses/");
		})
		.map((entry) => entry.name)
		.sort((left, right) => left.localeCompare(right));
};

const hasCoursesRootDirectory = (zip: JSZip): boolean => {
	return Object.keys(zip.files).some((path) => {
		return path === "courses/" || path.startsWith("courses/");
	});
};

const parseRecords = (records: unknown[]): NormalizedRecordsResult => {
	const offerings: NormalizedOffering[] = [];
	let recordsSeen = 0;
	let recordsNormalized = 0;
	let recordsSkipped = 0;

	for (const record of records) {
		recordsSeen += 1;
		const normalized = normalizeOffering(record);
		if (!normalized) {
			recordsSkipped += 1;
			continue;
		}
		offerings.push(normalized);
		recordsNormalized += 1;
	}

	return { recordsSeen, recordsNormalized, recordsSkipped, offerings };
};

const skippedFileResult = (): CourseFileParseResult => {
	return { fileProcessed: false, fileSkipped: true, records: parseRecords([]) };
};

const parseCourseFile = async (zip: JSZip, path: string): Promise<CourseFileParseResult> => {
	const entry = zip.file(path);
	if (!entry) {
		return skippedFileResult();
	}

	let parsedJson: unknown;
	try {
		const text = await entry.async("text");
		parsedJson = JSON.parse(text) as unknown;
	} catch {
		return skippedFileResult();
	}

	const parsedObject = asObject(parsedJson);
	const resultArray = parsedObject?.result;
	if (!Array.isArray(resultArray)) {
		return skippedFileResult();
	}

	return {
		fileProcessed: true,
		fileSkipped: false,
		records: parseRecords(resultArray),
	};
};

const parseArchiveZip = async (archiveBuffer: Buffer): Promise<JSZip | null> => {
	let zip: JSZip;
	try {
		zip = await JSZip.loadAsync(archiveBuffer);
	} catch {
		return null;
	}
	return zip;
};

const aggregateCourseFileResults = (
	fileResults: CourseFileParseResult[]
): { stats: IngestParseStats; offerings: NormalizedOffering[] } => {
	const stats = zeroStats();
	const offerings: NormalizedOffering[] = [];

	for (const fileResult of fileResults) {
		if (fileResult.fileProcessed) {
			stats.filesProcessed += 1;
		}
		if (fileResult.fileSkipped) {
			stats.filesSkipped += 1;
		}
		stats.recordsSeen += fileResult.records.recordsSeen;
		stats.recordsNormalized += fileResult.records.recordsNormalized;
		stats.recordsSkipped += fileResult.records.recordsSkipped;
		offerings.push(...fileResult.records.offerings);
	}

	return { stats, offerings };
};

export const parseCourseOfferingsArchive = async (archiveBuffer: Buffer): Promise<IngestParseResult> => {
	const zip = await parseArchiveZip(archiveBuffer);
	if (!zip) {
		return { ok: false, error: { code: "INVALID_ZIP", message: INVALID_ZIP_MESSAGE }, stats: zeroStats() };
	}
	if (!hasCoursesRootDirectory(zip)) {
		return {
			ok: false,
			error: { code: "MISSING_COURSES_ROOT", message: MISSING_COURSES_ROOT_MESSAGE },
			stats: zeroStats(),
		};
	}

	const courseFilePaths = getSortedCourseFilePaths(zip);
	const fileParsePromises = courseFilePaths.map(async (path): Promise<CourseFileParseResult> => {
		return parseCourseFile(zip, path);
	});
	const fileResults = await Promise.all(fileParsePromises);
	const aggregated = aggregateCourseFileResults(fileResults);
	aggregated.stats.filesTotal = courseFilePaths.length;
	return { ok: true, stats: aggregated.stats, offerings: aggregated.offerings };
};
