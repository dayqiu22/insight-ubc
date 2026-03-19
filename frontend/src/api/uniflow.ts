import type {
	Course,
	Section,
	PaginatedList,
	DatasetAcceptedResponse,
	DatasetJob,
	DatasetKind,
	CourseOfferingsDatasetStats,
	FacilitiesDatasetStats,
} from "../types";

const API_V1_BASE = "/api/v1";
const API_V2_BASE = "/api/v2";

type StringMap = Record<string, string>;
type JsonObject = Record<string, unknown>;

type ApiError = {
	error: string;
	message: string;
	fields?: StringMap;
	params?: StringMap;
};

type PaginationParams = {
	limit?: number;
	offset?: number;
};

export type CoursePayload = {
	title: string;
	dept: string;
	code: string;
};

export type SectionPayload = {
	instructor: string;
	year: number;
	avg: number;
	pass: number;
	fail: number;
	audit: number;
};

export type SearchResultValue = string | number;
export type SearchResultRecord = Record<string, SearchResultValue>;

function asObject(value: unknown): JsonObject | null {
	if (typeof value === "object" && value !== null && !Array.isArray(value)) {
		return value as JsonObject;
	}
	return null;
}

function asString(value: unknown, fallback = ""): string {
	return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
	if (typeof value === "number" && Number.isFinite(value)) {
		return value;
	}

	if (typeof value === "string" && value.trim().length > 0) {
		const parsed = Number(value);
		if (Number.isFinite(parsed)) {
			return parsed;
		}
	}

	return fallback;
}

function toStringMap(value: unknown): StringMap | undefined {
	const raw = asObject(value);
	if (!raw) {
		return undefined;
	}

	const mapped: StringMap = {};
	for (const [key, mapValue] of Object.entries(raw)) {
		mapped[key] = asString(mapValue, String(mapValue));
	}

	return mapped;
}

async function readErrorPayload(response: Response): Promise<unknown> {
	const clone = response.clone();

	try {
		return await response.json();
	} catch {
		try {
			const text = await clone.text();
			if (text.length > 0) {
				return { message: text };
			}
		} catch {
			// Ignore parse errors and fallback below.
		}
	}

	return null;
}

async function handleResponse(response: Response): Promise<unknown> {
	if (!response.ok) {
		const payload = asObject(await readErrorPayload(response));
		const error: ApiError = {
			error: asString(payload?.error, "Request failed"),
			message: asString(payload?.message, asString(payload?.error, `Request failed (${response.status})`)),
		};

		const fields = toStringMap(payload?.fields);
		if (fields) {
			error.fields = fields;
		}

		const params = toStringMap(payload?.params);
		if (params) {
			error.params = params;
		}

		throw error;
	}

	if (response.status === 204) {
		return null;
	}

	try {
		return await response.json();
	} catch {
		return null;
	}
}

function normalizeCourse(value: unknown): Course {
	const raw = asObject(value) ?? {};
	const links = asObject(raw.links) ?? {};
	const id = asString(raw.id);
	const defaultSelf = `${API_V1_BASE}/courses/${id}`;

	return {
		id,
		title: asString(raw.title),
		dept: asString(raw.dept),
		code: asString(raw.code),
		links: {
			self: asString(links.self, defaultSelf),
			sections: asString(links.sections, `${defaultSelf}/sections`),
		},
	};
}

function normalizeSection(value: unknown, fallbackCourseId: string): Section {
	const raw = asObject(value) ?? {};
	const links = asObject(raw.links) ?? {};
	const id = asString(raw.id);
	const courseLink = asString(links.course, `${API_V1_BASE}/courses/${fallbackCourseId}`);
	const defaultSelf = `${courseLink}/sections/${id}`;

	return {
		id,
		instructor: asString(raw.instructor),
		year: asNumber(raw.year),
		avg: asNumber(raw.avg),
		pass: asNumber(raw.pass),
		fail: asNumber(raw.fail),
		audit: asNumber(raw.audit),
		links: {
			self: asString(links.self, defaultSelf),
			course: courseLink,
		},
	};
}

function normalizePaginatedList<T>(payload: unknown, normalizeItem: (item: unknown) => T): PaginatedList<T> {
	if (Array.isArray(payload)) {
		const items = payload.map((item) => normalizeItem(item));
		return {
			total: items.length,
			limit: items.length,
			offset: 0,
			items,
		};
	}

	const raw = asObject(payload);
	if (!raw) {
		return { total: 0, limit: 0, offset: 0, items: [] };
	}

	const rawItems = Array.isArray(raw.items) ? raw.items : [];
	const items = rawItems.map((item) => normalizeItem(item));

	return {
		total: asNumber(raw.total, items.length),
		limit: asNumber(raw.limit, items.length),
		offset: asNumber(raw.offset, 0),
		items,
	};
}

function normalizeCourseOfferingsDatasetStats(value: unknown): CourseOfferingsDatasetStats {
	const raw = asObject(value) ?? {};
	return {
		files_total: asNumber(raw.files_total),
		files_processed: asNumber(raw.files_processed),
		files_skipped: asNumber(raw.files_skipped),
		courses_seen: asNumber(raw.courses_seen),
		courses_added: asNumber(raw.courses_added),
		courses_modified: asNumber(raw.courses_modified),
		sections_seen: asNumber(raw.sections_seen),
		sections_added: asNumber(raw.sections_added),
		sections_modified: asNumber(raw.sections_modified),
	};
}

function normalizeFacilitiesDatasetStats(value: unknown): FacilitiesDatasetStats {
	const raw = asObject(value) ?? {};
	return {
		buildings_added: asNumber(raw.buildings_added),
		buildings_modified: asNumber(raw.buildings_modified),
		rooms_added: asNumber(raw.rooms_added),
		rooms_modified: asNumber(raw.rooms_modified),
	};
}

function normalizeDatasetKind(value: unknown, fallback: DatasetKind = "course_offerings"): DatasetKind {
	const kind = asString(value, fallback);
	return kind === "facilities" ? "facilities" : "course_offerings";
}

function normalizeDatasetAcceptedResponse(value: unknown): DatasetAcceptedResponse {
	const raw = asObject(value) ?? {};
	const status = asString(raw.status, "processing");
	const kind = normalizeDatasetKind(raw.kind);

	if (kind === "facilities") {
		return {
			id: asString(raw.id),
			status: status === "completed" || status === "failed" ? status : "processing",
			kind,
			message: asString(raw.message),
		};
	}

	return {
		id: asString(raw.id),
		status: status === "completed" || status === "failed" ? status : "processing",
		kind,
		message: asString(raw.message),
	};
}

function normalizeDatasetJob(value: unknown): DatasetJob {
	const raw = asObject(value) ?? {};
	const status = asString(raw.status, "processing");
	const kind = normalizeDatasetKind(raw.kind);

	if (kind === "facilities") {
		return {
			id: asString(raw.id),
			status: status === "completed" || status === "failed" ? status : "processing",
			kind,
			stats: normalizeFacilitiesDatasetStats(raw.stats),
			message: asString(raw.message),
		};
	}

	return {
		id: asString(raw.id),
		status: status === "completed" || status === "failed" ? status : "processing",
		kind,
		stats: normalizeCourseOfferingsDatasetStats(raw.stats),
		message: asString(raw.message),
	};
}

function buildPaginationQuery(params?: PaginationParams): string {
	const searchParams = new URLSearchParams();
	if (typeof params?.limit === "number") {
		searchParams.set("limit", `${params.limit}`);
	}
	if (typeof params?.offset === "number") {
		searchParams.set("offset", `${params.offset}`);
	}

	const query = searchParams.toString();
	return query.length > 0 ? `?${query}` : "";
}

function normalizeSearchRecord(value: unknown): SearchResultRecord {
	const raw = asObject(value) ?? {};
	const normalized: SearchResultRecord = {};

	for (const [key, recordValue] of Object.entries(raw)) {
		if (typeof recordValue === "number" && Number.isFinite(recordValue)) {
			normalized[key] = recordValue;
			continue;
		}

		if (typeof recordValue === "string") {
			normalized[key] = recordValue;
			continue;
		}

		normalized[key] = JSON.stringify(recordValue ?? "");
	}

	return normalized;
}

export async function getCourses(params?: PaginationParams): Promise<PaginatedList<Course>> {
	const response = await fetch(`${API_V1_BASE}/courses${buildPaginationQuery(params)}`);
	const payload = await handleResponse(response);
	return normalizePaginatedList(payload, normalizeCourse);
}

export async function getCourse(courseId: string): Promise<Course> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}`);
	const payload = await handleResponse(response);
	return normalizeCourse(payload);
}

export async function createCourse(courseId: string, data: CoursePayload): Promise<Course> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	const payload = await handleResponse(response);
	return normalizeCourse(payload);
}

export async function updateCourse(courseId: string, data: CoursePayload): Promise<void> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	await handleResponse(response);
}

export async function deleteCourse(courseId: string): Promise<void> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}`, {
		method: "DELETE",
	});
	await handleResponse(response);
}

export async function getSections(courseId: string, params?: PaginationParams): Promise<PaginatedList<Section>> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}/sections${buildPaginationQuery(params)}`);
	const payload = await handleResponse(response);
	return normalizePaginatedList(payload, (item) => normalizeSection(item, courseId));
}

export async function getSection(courseId: string, sectionId: string): Promise<Section> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}/sections/${sectionId}`);
	const payload = await handleResponse(response);
	return normalizeSection(payload, courseId);
}

export async function createSection(courseId: string, sectionId: string, data: SectionPayload): Promise<Section> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}/sections/${sectionId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	const payload = await handleResponse(response);
	return normalizeSection(payload, courseId);
}

export async function updateSection(courseId: string, sectionId: string, data: SectionPayload): Promise<void> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}/sections/${sectionId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	await handleResponse(response);
}

export async function deleteSection(courseId: string, sectionId: string): Promise<void> {
	const response = await fetch(`${API_V1_BASE}/courses/${courseId}/sections/${sectionId}`, {
		method: "DELETE",
	});
	await handleResponse(response);
}

export async function uploadDataset(file: File, kind: DatasetKind): Promise<DatasetAcceptedResponse> {
	const formData = new FormData();
	formData.append("kind", kind);
	formData.append("archive", file);

	const response = await fetch(`${API_V2_BASE}/datasets`, {
		method: "POST",
		body: formData,
	});
	const payload = await handleResponse(response);
	return normalizeDatasetAcceptedResponse(payload);
}

export async function getDatasetJob(id: string): Promise<DatasetJob> {
	const response = await fetch(`${API_V2_BASE}/datasets/${id}`);
	const payload = await handleResponse(response);
	return normalizeDatasetJob(payload);
}

export enum FilterType {
	AND = "AND",
	OR = "OR",
	NOT = "NOT",
	LT = "LT",
	GT = "GT",
	EQ = "EQ",
	IS = "IS",
}

export type SearchOrder =
	| string
	| {
			dir: "UP" | "DOWN";
			keys: string[];
	  };

export interface SearchQuery {
	WHERE: Record<string, unknown>;
	OPTIONS: {
		COLUMNS: string[];
		ORDER?: SearchOrder;
	};
	TRANSFORMATIONS?: Record<string, unknown>;
}

export interface SearchPayload {
	kind: "course_offerings";
	query: SearchQuery;
}

export interface SearchPayloadV2 {
	kind: DatasetKind;
	query: SearchQuery;
}

export async function executeSearch(payload: SearchPayload): Promise<SearchResultRecord[]> {
	const response = await fetch(`${API_V1_BASE}/search`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload),
	});

	const data = await handleResponse(response);
	return Array.isArray(data) ? data.map((record) => normalizeSearchRecord(record)) : [];
}

export async function executeSearchV2(payload: SearchPayloadV2): Promise<SearchResultRecord[]> {
	const response = await fetch(`${API_V2_BASE}/search`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload),
	});

	const data = await handleResponse(response);
	return Array.isArray(data) ? data.map((record) => normalizeSearchRecord(record)) : [];
}
