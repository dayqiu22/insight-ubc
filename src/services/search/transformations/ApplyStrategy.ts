// TODO: refactor APPLY transformations to implement the Strategy pattern
export interface ApplyStrategy {
	calculate<Type>(validItems: Type[], field: keyof Type): number;
}
