// TODO: debulk controller and implement handler for "kind"
export abstract class DatasetHandler<P extends { id: string }, C> {
	protected abstract validColumns: string[];
	protected abstract model: any;

	public abstract generateResources(): Promise<any[]>;
	public getValidColumns(): string[] { return this.validColumns; }
}
