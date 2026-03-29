// TODO: refactor WHERE filters to implement the Strategy pattern
export interface FilterStrategy {
	evaluate<Type>(filter: any, resources: Type[]): Type[];
}
