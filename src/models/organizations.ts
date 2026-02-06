import fs from "fs/promises";
import path from "path";

export interface Organization {
	id: string;
	name: string;
}

const DATA_DIRECTORY = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "organizations.json");

export class Organizations {
	private async loadOrganizations(): Promise<Organization[]> {
		try {
			const data = await fs.readFile(DATA_FILE, "utf-8");
			return JSON.parse(data) as Organization[];
		} catch {
			return [];
		}
	}

	private async writeOrganizations(orgs: Organization[]): Promise<void> {
		const dir = path.dirname(DATA_FILE);
		try {
			await fs.access(dir, fs.constants.F_OK);
		} catch {
			await fs.mkdir(dir, { recursive: true });
		}
		await fs.writeFile(DATA_FILE, JSON.stringify(orgs, null, 2));
	}

	public async getAllOrganizations(): Promise<Organization[]> {
		return this.loadOrganizations();
	}

	public async getOrganizationById(id: string): Promise<Organization | null> {
		const orgs = await this.loadOrganizations();
		const org = orgs.find((o) => o.id === id);
		return org || null;
	}

	public async deleteOrganization(id: string): Promise<Organization | null> {
		const orgs = await this.loadOrganizations();
		const index = orgs.findIndex((org) => org.id === id);
		if (index === -1) {
			return null;
		}
		const deletedOrg = orgs.splice(index, 1)[0];
		await this.writeOrganizations(orgs);
		return deletedOrg;
	}

	public async addUpdateOrganization(newOrg: Organization): Promise<Organization | void> {
		const orgs = await this.loadOrganizations();
		const index = orgs.findIndex((org) => org.id === newOrg.id);
		if (index === -1) {
			orgs.push(newOrg);
			await this.writeOrganizations(orgs);
			return newOrg;
		}
		const org = orgs[index];
		const updatedOrg = { ...org, ...newOrg };
		orgs[index] = updatedOrg;
		await this.writeOrganizations(orgs);
		return;
	}
}
