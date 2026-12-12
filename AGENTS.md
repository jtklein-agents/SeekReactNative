# Agent rules

Rules no tool checks. Run `npm run check` before you commit; lint, the type-check and the tests own everything not written here.

## Name things in the domain language

Issues, tests and code use the terms in `GLOSSARY.md`.

## Boundaries

Three modules own the outside world. New code that crosses a boundary goes in the module, as a domain operation (for example "observations for year", not a query):

- **API module** (`api/`): iNaturalist API calls and the JSON web token, returning parsed, typed results. Some calls still live in `utility/` and components; add new ones to `api/`.
- **Local collection module** (`localCollection/`): the only code that opens Realm, returning plain values, not Realm objects. Some Realm access still lives in `utility/` and components; add new operations to `localCollection/`.
- **Device settings module** (`utility/deviceSettings.ts`).

Add a seam only at one of these boundaries or for a native module.

## Tests

Test behaviour a user sees and what crosses a boundary. Styles and layout get no test of their own.

The seam for a new test is the rendered app: a screen or the navigator rendered with `render` from `tests/jest-utils.tsx`, with the real providers. Assert on what the user sees or what crosses a boundary, not on hook internals or mock calls. Fake only below the three boundary modules and native modules.

Test a module directly only when its input space is large (property tests on pure domain logic: dates, EXIF, challenge progress, badge awards, parsers) or it is the boundary itself (API contracts, local collection model).

## Repo-wide changes

Make a change that touches many files with a syntax-tree codemod run through `npx` (jscodeshift or ts-morph), not by hand or with regex. Commit the codemod only if it will be reused.
