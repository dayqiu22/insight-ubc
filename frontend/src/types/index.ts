export interface Organization {
	id: string;
	name: string;
	links: {
		self: string;
		courses: string[];
	};
}

export interface Course {
	id: string;
	title: string;
	dept: string;
	code: string;
	links: {
		self: string;
		org: string;
		sections: string[];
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

export interface ValidationError {
	error: string;
	fields: Record<string, string>;
}

export interface NotFoundError {
	error: string;
	message: string;
}
