export interface RawSection {
	id: string;
	instructor: string;
	year: Number;
	avg: Number;
	pass: Number;
	fail: Number;
	audit: Number;
}

export interface Section extends RawSection {
	courseId: string;
}
