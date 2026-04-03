## Graded area: v2/search
This area should be refactored first because it is the heart of our "insights". There will no doubt be more kinds of resources and operators added if a data "insight" application for an organization as large as UBC were to be robust. We want to reduce the risk of shotgun surgery by addressing OCP during refactoring (e.g. utilizing Strategy and Template Method patterns). Through refactoring, we will remove the long switch/if/else statements on resource "kind" and operator types (FilterType or ApplyToken). We also want to improve the testability and avoid divergent changes by debulking the monolithic search controller. The search controller currently contains query validation methods, query orchestration logic, and error handling logic; we will improve the modularity by extracting these into their own modules.


## Architecture Overview
Our application's architecture employs a per-layer organization, distinguishing between routing, middleware, controllers, services, and repositories. This hierarchy establishes clear boundaries, ensuring the control flow is predictable and easy to trace. The core business logic of v2/search resides within services/search. To adhere to OCP and mitigate shotgun surgery, this layer utilizes Strategy and Factory patterns to handle different datasets, filters, and transformations. Query evaluation is decoupled into specific, extensible sub-modules: datasets/ for resource kinds, filters/ for matching constraints, and transformations/ for aggregation logic. For data access, the services directly access repository imports. While creating tight coupling, this simple, zero-dependency approach maximizes code readability and is sufficient for our use-case. Request translation prioritizes modularity: per-route validation allows endpoints to own their validation rules, supplementing the baseline middleware suite. When exceptions occur, the system throws custom Errors. A unified searchErrorHandler middleware catches these domain errors and maps them to the correct HTTP codes, reducing localized and repetitive error-catching inside controllers.

```
src/
	App.ts
	routes/
		searchRoute.ts
		…  others omitted
	controllers/
		searchController.ts
		… others omitted
	services/
		… others omitted
		search/
			evaluateQuery.ts
			--- filterByField.ts 			→ absorbed into FilterStrategy.ts
			+++ validateQuery.ts 			→ extract query validation out of searchController
			+++ searchConsts.ts				→ consts from searchConstHelpers.ts
			+++ searchErrors.ts				→ new error subclasses and messages from searchConstHelpers.ts
			+++ datasets/ 					→ interface and concrete classes to handle different resource kinds
				+++ DatasetHandler.ts
				+++ DatasetHandlerFactory.ts
				+++ CourseOfferingHandler.ts
				+++ FacilitiesHandler.ts
			+++ filters/ 					→ interface and classes to handle different filters
				+++ FilterStrategy.ts
				+++ FilterStrategyFactory.ts
				+++ LogicFilter.ts
				+++ CompareFilter.ts
				+++ StringFilter.ts
			+++ transformations/ 			→ interface and concrete classes to handle different apply tokens
				+++ ApplyStrategy.ts
				+++ ApplyStrategyFactory.ts
				+++ AggregationStrategies.ts
	repositories/							→ originally named models
		… omitted
	models/
		+++ search.ts						→ interfaces/types/enums from searchConstHelpers.ts
		… others omitted
	middleware/
		requestValidation.ts
		+++ searchErrorHandler.ts			→ catches and handles Error subtypes
		+++ searchValidation.ts				→ extract search-specific request validation from requestValidation.ts
	helpers/
		--- searchConstHelpers.ts 			→ extract and relocate to services/search
		reqResConstsHelpers.ts				→ extract related error message functions to searchError
		resourceValidation.ts
```

## Design Decisions

1. How will services access repositories?
Direct imports. We are keeping direct imports because it is simple to implement without external libraries and easily readable. A tradeoff is that it can be difficult to mock/test and now the services are tightly coupled to the implementation of the repositories.

2. How will you structure validation?
Per-route schema modules. The search endpoint owns most of its validation rules because it is more modular and some validation steps cannot be done in middleware. It is easier to track down errors and changes to route-specific validation-schema are more localized. A tradeoff is that app-wide validation changes may become scattered. Though, we will keep our current middleware validation suite since it was more efficient to validate certain parts of an HTTP request before it even reached the controller.

3. How will you represent domain errors?
Throw custom Error subclasses; callers use try/catch. By using subclass errors with messages, we allow a top-level error handler to map specific error types to correct HTTP status codes. This keeps our controllers clean by removing the need for repetitive error checks on every function call. A trade-off is that the control flow can be less explicit and it may be harder to track down where an error was thrown.

4. How will you organize your modules?
Per-layer. We are keeping the per-layer architecture because it enforces a clear hierarchy with boundaries, which makes the control flow easy to follow and for developers to locate files by layer. A tradeoff is that the code involved in a feature can be spread across multiple folders and make it difficult to see the full scope all at once.

## Request flow
```
Client Request
    ↓
Route
    ↓
Validation middleware
    ↓
Controller
   ↓
Service
    ↓
Repository
    ↓
Data files
 
If something fails:
Service throws domain error
    ↓
Controllers catches and forwards to Middleware
    ↓
Middleware maps it to HTTP response
```

## Before and After

Before:\
https://github.students.cs.ubc.ca/CPSC310-2025W-T2/project_team085/blob/e541641646c2a2d8a2fc4bfe3e6a7f98987a4779/src/controllers/searchController.ts#L44-L133

After:\
**Dataset Handlers (Strategy/Abstract Factory)**: Introduced an abstract DatasetHandler base class and concrete implementations (e.g. CourseOfferingsHandler, FacilitiesHandler).\
https://github.students.cs.ubc.ca/CPSC310-2025W-T2/project_team085/blob/a0e374dde70595f5615cc01a2aaedf61e26d2503/src/services/search/datasets/DatasetHandlerFactory.ts#L7-L25

https://github.students.cs.ubc.ca/CPSC310-2025W-T2/project_team085/blob/a0e374dde70595f5615cc01a2aaedf61e26d2503/src/services/search/datasets/DatasetHandler.ts#L2-L31

**Query Validation**: Moved to validateQuery.ts and use DatasetHandlerFactory to dynamically validate columns/fields from the injected handler rather than checking hardcoded "kind".\
**Service Layer Extraction**: Abstracted the step-by-step query execution algorithm out of the controller and into a unified performSearch method in evaluateQuery.ts\
https://github.students.cs.ubc.ca/CPSC310-2025W-T2/project_team085/blob/a0e374dde70595f5615cc01a2aaedf61e26d2503/src/controllers/searchController.ts#L6-L16

This refactor cleanly separates the HTTP request handling, business logic, and validation logic. The Strategy + Factory pattern was chosen for the datasets because it eliminates branching (if/else) logic for kind, meaning adding a brand-new dataset to the project tomorrow requires zero changes to the core validation or controller logic — only registering a new handler class. Query evaluation "steps" and validation logic were relocated to strengthen adherence to SRP, allowing the controller to focus solely on HTTP request and response handling.

## Remaining Tech Debt
1. Dataset bulk uploads contain switch-on-type logic and should instead implement the Strategy + Factory pattern to reduce duplicate code and strengthen adherence to OCP.
2. helpers/reqResConstHelpers.ts and middleware/requestValidation.ts are still shared dumping grounds for other areas of our application. Will need to extract and relocate domain specific items to increase modularity and adherence to SRP.
3. Generic Errors still exist across other areas of the application and will need to be converted into custom domain specific Error subtypes to increase testability and reduce dependency on specific error messages.
