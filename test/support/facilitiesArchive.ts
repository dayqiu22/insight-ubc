import JSZip from "jszip";

interface BuildingRowOptions {
	shortname: string;
	fullname: string;
	address: string;
	link?: string;
	includeCodeCell?: boolean;
	includeTitleCell?: boolean;
	includeAddressCell?: boolean;
	includeTitleLink?: boolean;
}

interface RoomRowOptions {
	number: string;
	seats: string;
	furniture: string;
	type: string;
	href?: string;
	includeNumberCell?: boolean;
	includeSeatsCell?: boolean;
	includeFurnitureCell?: boolean;
	includeTypeCell?: boolean;
	includeHrefCell?: boolean;
}

const defaultBuildingLink = (shortname: string): string => {
	return `./campus/discover/buildings-and-classrooms/${shortname}.htm`;
};

const defaultRoomHref = (number: string): string => {
	return `http://students.ubc.ca/campus/discover/buildings-and-classrooms/room/${number}`;
};

const renderCell = (className: string, contents: string): string => {
	return `<td class="views-field ${className}">${contents}</td>`;
};

export const buildZipBuffer = async (files: Array<{ path: string; contents: string }>): Promise<Buffer> => {
	const zip = new JSZip();
	files.forEach((file) => {
		zip.file(file.path, file.contents);
	});
	return zip.generateAsync({ type: "nodebuffer" });
};

export const createBuildingIndexRow = (options: BuildingRowOptions): string => {
	const link = options.link ?? defaultBuildingLink(options.shortname);
	const cells: string[] = [];

	if (options.includeCodeCell !== false) {
		cells.push(renderCell("views-field-field-building-code", options.shortname));
	}
	if (options.includeTitleCell !== false) {
		const titleContents =
			options.includeTitleLink === false
				? options.fullname
				: `<a href="${link}" title="Building Details and Map">${options.fullname}</a>`;
		cells.push(renderCell("views-field-title", titleContents));
	}
	if (options.includeAddressCell !== false) {
		cells.push(renderCell("views-field-field-building-address", options.address));
	}

	return `<tr>${cells.join("")}</tr>`;
};

export const createRoomRow = (options: RoomRowOptions): string => {
	const href = options.href ?? defaultRoomHref(options.number);
	const cells: string[] = [];

	if (options.includeNumberCell !== false) {
		cells.push(
			renderCell("views-field-field-room-number", `<a href="${href}" title="Room Details">${options.number}</a>`)
		);
	}
	if (options.includeSeatsCell !== false) {
		cells.push(renderCell("views-field-field-room-capacity", options.seats));
	}
	if (options.includeFurnitureCell !== false) {
		cells.push(renderCell("views-field-field-room-furniture", options.furniture));
	}
	if (options.includeTypeCell !== false) {
		cells.push(renderCell("views-field-field-room-type", options.type));
	}
	if (options.includeHrefCell !== false) {
		cells.push(renderCell("views-field-nothing", `<a href="${href}">More info</a>`));
	}

	return `<tr>${cells.join("")}</tr>`;
};

export const createIndexHtml = (rows: string): string => {
	return [
		'<!doctype html><html><body><table class="views-table cols-5 table"><tbody>',
		rows,
		"</tbody></table></body></html>",
	].join("");
};

export const createBuildingPageHtml = (rows: string): string => {
	return [
		'<!doctype html><html><body><table class="views-table cols-5 table"><tbody>',
		rows,
		"</tbody></table></body></html>",
	].join("");
};
