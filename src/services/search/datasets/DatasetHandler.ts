// TODO: debulk controller and implement handler for "kind"
export abstract class DatasetHandler {
	protected abstract validColumns: string[];
	protected abstract model: any;

	public abstract generateResources(): Promise<any[]>;
	public getValidColumns(): string[] {
		return this.validColumns;
	}
}

export abstract class NestedDatasetHandler<P extends { id: string }, C, M> extends DatasetHandler {
	protected abstract childModel: any;

	public async generateResources(): Promise<M[]> {
		const allOuterResource = await this.parentGetAll();
		const allResources: M[] = (
			await Promise.all(
				allOuterResource.map(async (outerResource: P): Promise<M[]> => {
					const child: C[] = await this.childGetAllByParentId(outerResource.id);
					if (child.length === 0) {
						return [outerResource as unknown as M];
					}
					return child.map((c) => this.combineParentAndChild(outerResource, c));
				})
			)
		).flat();
		return allResources;
	}

	protected abstract parentGetAll(): Promise<P[]>;
	protected abstract childGetAllByParentId(parentId: string): Promise<C[]>;
	protected abstract combineParentAndChild(parent: P, child: C): any;
}
