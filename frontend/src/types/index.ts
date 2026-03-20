export interface Course {
	id: string;
	title: string;
	dept: string;
	code: string;
	links: {
		self: string;
		sections: string;
	};
}

export interface Section {
	id: string;
	instructor: string;
	year: number;
	avg: number;
	pass: number;
	fail: number;
	audit: number;
	links: {
		self: string;
		course: string;
	};
}

export interface PaginatedList<T> {
	total: number;
	limit: number;
	offset: number;
	items: T[];
}

export interface ValidationError {
	error: string;
	fields: Record<string, string>;
}

export interface NotFoundError {
	error: string;
	message: string;
}

export type DatasetStatus = "processing" | "completed" | "failed";
export type DatasetKind = "course_offerings" | "facilities";

export interface CourseOfferingsDatasetStats {
	files_total: number;
	files_processed: number;
	files_skipped: number;
	courses_seen: number;
	courses_added: number;
	courses_modified: number;
	sections_seen: number;
	sections_added: number;
	sections_modified: number;
}

export interface FacilitiesDatasetStats {
	buildings_added: number;
	buildings_modified: number;
	rooms_added: number;
	rooms_modified: number;
}

export type DatasetStats = CourseOfferingsDatasetStats | FacilitiesDatasetStats;

interface BaseDatasetResponse {
	id: string;
	status: DatasetStatus;
	stats: DatasetStats;
	message: string;
}

export interface CourseOfferingsDatasetJob extends BaseDatasetResponse {
	kind: "course_offerings";
	stats: CourseOfferingsDatasetStats;
}

export interface FacilitiesDatasetJob extends BaseDatasetResponse {
	kind: "facilities";
	stats: FacilitiesDatasetStats;
}

export type DatasetJob = CourseOfferingsDatasetJob | FacilitiesDatasetJob;

interface BaseDatasetAcceptedResponse {
	id: string;
	status: DatasetStatus;
	message: string;
}

export interface CourseOfferingsDatasetAcceptedResponse extends BaseDatasetAcceptedResponse {
	kind: "course_offerings";
}

export interface FacilitiesDatasetAcceptedResponse extends BaseDatasetAcceptedResponse {
	kind: "facilities";
}

export type DatasetAcceptedResponse = CourseOfferingsDatasetAcceptedResponse | FacilitiesDatasetAcceptedResponse;

export interface CourseInsightRecord {
	dept: string;
	code: string;
	year: number;
	avg: number;
	pass: number;
	fail: number;
}

export interface FacilitiesInsightRecord {
	name: string;
	building: string;
	type: string;
	seats: number;
}
