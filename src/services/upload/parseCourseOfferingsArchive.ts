import JSZip from "jszip";
import { IngestParseResult, IngestParseStats, NormalizedCourse, NormalizedOffering, NormalizedSection } from "./types";

const INVALID_ZIP_MESSAGE = "Data is not in a valid zip format";
const MISSING_COURSES_ROOT_MESSAGE = "Missing root courses directory";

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

const normalizeOffering = (record: unknown): NormalizedOffering | null => {
	const raw = asObject(record);
	if (!raw) {
		return null;
	}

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

	const isOverall = sectionName.toLowerCase() === "overall";
	const year = isOverall ? 1900 : asNumber(raw.Year);
	const avg = asNumber(raw.Avg);
	const pass = asNumber(raw.Pass);
	const fail = asNumber(raw.Fail);
	const audit = asNumber(raw.Audit);

	if (year === null || avg === null || pass === null || fail === null || audit === null) {
		return null;
	}

	const courseId = `${subject}${courseCode}`;

	const course: NormalizedCourse = {
		id: courseId,
		title,
		dept: subject,
		code: courseCode,
	};

	const section: NormalizedSection = {
		id: `${offeringId}`,
		courseId,
		instructor: professor,
		year,
		avg,
		pass,
		fail,
		audit,
	};

	return { course, section };
};

const getSortedCourseFilePaths = (zip: JSZip): string[] => {
	return Object.values(zip.files)
		.filter((entry) => {
			return !entry.dir && entry.name.startsWith("courses/");
		})
		.map((entry) => entry.name)
		.sort((left, right) => left.localeCompare(right));
};

export const parseCourseOfferingsArchive = async (archiveBuffer: Buffer): Promise<IngestParseResult> => {
	let zip: JSZip;
	try {
		zip = await JSZip.loadAsync(archiveBuffer);
	} catch {
		return {
			ok: false,
			error: { code: "INVALID_ZIP", message: INVALID_ZIP_MESSAGE },
			stats: zeroStats(),
		};
	}

	const hasCoursesRoot = Object.keys(zip.files).some((path) => {
		return path === "courses/" || path.startsWith("courses/");
	});

	if (!hasCoursesRoot) {
		return {
			ok: false,
			error: { code: "MISSING_COURSES_ROOT", message: MISSING_COURSES_ROOT_MESSAGE },
			stats: zeroStats(),
		};
	}

	const stats = zeroStats();
	const offerings: NormalizedOffering[] = [];
	const courseFilePaths = getSortedCourseFilePaths(zip);
	stats.filesTotal = courseFilePaths.length;

	for (const path of courseFilePaths) {
		const entry = zip.file(path);
		if (!entry) {
			stats.filesSkipped += 1;
			continue;
		}

		let parsedJson: unknown;
		try {
			const text = await entry.async("text");
			parsedJson = JSON.parse(text) as unknown;
		} catch {
			stats.filesSkipped += 1;
			continue;
		}

		const parsedObject = asObject(parsedJson);
		const resultArray = parsedObject?.result;
		if (!Array.isArray(resultArray)) {
			stats.filesSkipped += 1;
			continue;
		}

		stats.filesProcessed += 1;
		for (const record of resultArray) {
			stats.recordsSeen += 1;
			const normalized = normalizeOffering(record);
			if (!normalized) {
				stats.recordsSkipped += 1;
				continue;
			}

			offerings.push(normalized);
			stats.recordsNormalized += 1;
		}
	}

	return {
		ok: true,
		stats,
		offerings,
	};
};
