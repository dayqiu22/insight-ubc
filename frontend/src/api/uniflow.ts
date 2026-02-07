import type { Organization, Course, Section } from "../types";

const API_BASE = "/api/v1";

type StringMap = Record<string, string>;
type JsonObject = Record<string, unknown>;
type ApiError = {
	error: string;
	message: string;
	fields?: StringMap;
};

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

function asStringArray(value: unknown): string[] {
	if (!Array.isArray(value)) {
		return [];
	}

	return value.filter((item): item is string => typeof item === "string");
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

function normalizeOrganization(value: unknown): Organization {
	const raw = asObject(value) ?? {};
	const links = asObject(raw.links) ?? {};
	const id = asString(raw.id);
	const defaultSelf = `${API_BASE}/orgs/${id}`;

	return {
		id,
		name: asString(raw.name),
		links: {
			self: asString(links.self, defaultSelf),
			courses: asStringArray(links.courses),
		},
	};
}

function normalizeCourse(value: unknown, fallbackOrgId: string): Course {
	const raw = asObject(value) ?? {};
	const links = asObject(raw.links) ?? {};
	const id = asString(raw.id);
	const orgLink = asString(links.org, `${API_BASE}/orgs/${fallbackOrgId}`);
	const defaultSelf = `${orgLink}/courses/${id}`;

	return {
		id,
		title: asString(raw.title),
		dept: asString(raw.dept),
		code: asString(raw.code),
		links: {
			self: asString(links.self, defaultSelf),
			org: orgLink,
			sections: asStringArray(links.sections),
		},
	};
}

function normalizeSection(value: unknown, fallbackOrgId: string, fallbackCourseId: string): Section {
	const raw = asObject(value) ?? {};
	const links = asObject(raw.links) ?? {};
	const id = asString(raw.id);
	const courseLink = asString(links.course, `${API_BASE}/orgs/${fallbackOrgId}/courses/${fallbackCourseId}`);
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

// ORGANIZATION API

export async function getOrganizations(): Promise<Organization[]> {
	const response = await fetch(`${API_BASE}/orgs`);
	const payload = await handleResponse(response);
	if (!Array.isArray(payload)) {
		return [];
	}
	return payload.map((item) => normalizeOrganization(item));
}

export async function getOrganization(orgId: string): Promise<Organization> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}`);
	const payload = await handleResponse(response);
	return normalizeOrganization(payload);
}

export async function createOrganization(orgId: string, name: string): Promise<Organization> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ name }),
	});
	const payload = await handleResponse(response);
	return normalizeOrganization(payload);
}

export async function updateOrganization(orgId: string, name: string): Promise<void> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ name }),
	});
	await handleResponse(response);
}

export async function deleteOrganization(orgId: string): Promise<void> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}`, {
		method: "DELETE",
	});
	await handleResponse(response);
}

// COURSE API

export async function getCourses(orgId: string): Promise<Course[]> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses`);
	const payload = await handleResponse(response);
	if (!Array.isArray(payload)) {
		return [];
	}
	return payload.map((item) => normalizeCourse(item, orgId));
}

export async function getCourse(orgId: string, courseId: string): Promise<Course> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}`);
	const payload = await handleResponse(response);
	return normalizeCourse(payload, orgId);
}

export async function createCourse(
	orgId: string,
	courseId: string,
	data: { title: string; dept: string; code: string }
): Promise<Course> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	const payload = await handleResponse(response);
	return normalizeCourse(payload, orgId);
}

export async function updateCourse(
	orgId: string,
	courseId: string,
	data: { title: string; dept: string; code: string }
): Promise<void> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	await handleResponse(response);
}

export async function deleteCourse(orgId: string, courseId: string): Promise<void> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}`, {
		method: "DELETE",
	});
	await handleResponse(response);
}

// SECTION API

export async function getSections(orgId: string, courseId: string): Promise<Section[]> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}/sections`);
	const payload = await handleResponse(response);
	if (!Array.isArray(payload)) {
		return [];
	}
	return payload.map((item) => normalizeSection(item, orgId, courseId));
}

export async function getSection(orgId: string, courseId: string, sectionId: string): Promise<Section> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}/sections/${sectionId}`);
	const payload = await handleResponse(response);
	return normalizeSection(payload, orgId, courseId);
}

export async function createSection(
	orgId: string,
	courseId: string,
	sectionId: string,
	data: {
		instructor: string;
		year: number;
		avg: number;
		pass: number;
		fail: number;
		audit: number;
	}
): Promise<Section> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}/sections/${sectionId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	const payload = await handleResponse(response);
	return normalizeSection(payload, orgId, courseId);
}

export async function updateSection(
	orgId: string,
	courseId: string,
	sectionId: string,
	data: {
		instructor: string;
		year: number;
		avg: number;
		pass: number;
		fail: number;
		audit: number;
	}
): Promise<void> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}/sections/${sectionId}`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(data),
	});
	await handleResponse(response);
}

export async function deleteSection(orgId: string, courseId: string, sectionId: string): Promise<void> {
	const response = await fetch(`${API_BASE}/orgs/${orgId}/courses/${courseId}/sections/${sectionId}`, {
		method: "DELETE",
	});
	await handleResponse(response);
}
