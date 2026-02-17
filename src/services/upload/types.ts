export type IngestErrorCode = "INVALID_ZIP" | "MISSING_COURSES_ROOT";

export interface IngestError {
	code: IngestErrorCode;
	message: string;
}

export interface NormalizedCourse {
	id: string;
	title: string;
	dept: string;
	code: string;
}

export interface NormalizedSection {
	id: string;
	courseId: string;
	instructor: string;
	year: number;
	avg: number;
	pass: number;
	fail: number;
	audit: number;
}

export interface NormalizedOffering {
	course: NormalizedCourse;
	section: NormalizedSection;
}

export interface IngestParseStats {
	filesTotal: number;
	filesProcessed: number;
	filesSkipped: number;
	recordsSeen: number;
	recordsNormalized: number;
	recordsSkipped: number;
}

export interface IngestParseSuccess {
	ok: true;
	stats: IngestParseStats;
	offerings: NormalizedOffering[];
}

export interface IngestParseFailure {
	ok: false;
	error: IngestError;
	stats: IngestParseStats;
}

export type IngestParseResult = IngestParseSuccess | IngestParseFailure;
