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
export type DatasetKind = "course_offerings";

export interface DatasetStats {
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

export interface DatasetJob {
	id: string;
	status: DatasetStatus;
	kind: DatasetKind;
	stats: DatasetStats;
	message: string;
}

export interface DatasetAcceptedResponse {
	id: string;
	status: DatasetStatus;
	kind: DatasetKind;
	message: string;
}
