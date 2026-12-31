# CPX — Complexity and size

| ID | Rule | Limit | Enforcement |
|---|---|---|---|
| CPX-1 | Cognitive complexity per function, as defined below. Callbacks count toward the enclosing function. | ≤ 15 | eslint `keel/cognitive-complexity` |
| CPX-2 | Nesting depth of blocks. | ≤ 3 | eslint `max-depth` |
| CPX-3 | Parameters per function; use an options object beyond that. | ≤ 4 | eslint `max-params` |
| CPX-4 | Lines per function (`.ts`/`.js`). | ≤ 60 | eslint `max-lines-per-function` |
| CPX-5 | Lines per component function (`.tsx`/`.jsx`). | ≤ 150 | eslint |
| CPX-6 | Lines per file (excluding blanks and comments). | ≤ 400 | eslint `max-lines` |
| CPX-7 | Nested callbacks. | ≤ 3 | eslint `max-nested-callbacks` |
| CPX-8 | Identical function bodies: extract one shared function or component and reuse it. | 0 | eslint `keel/no-identical-functions` |

Limits are the same for humans and agents. `eslint-disable` for these rules is
**not allowed**; if a limit truly cannot be met, write an ADR and configure the
exception for that path in `eslint.config.mjs`, where reviewers can see it.

## How cognitive complexity is counted

The metric follows the public idea of cognitive complexity: code is harder to follow each time the reading flow breaks, and harder still when the break is nested. `keel/cognitive-complexity` counts:

| Construct | Cost |
|---|---|
| `if`, ternary, `switch`, every loop, `catch` | 1, plus 1 for each level it is nested in |
| `else if`, `else` | 1 |
| A run of the same `&&` or `\|\|` | 1; each change of operator starts a new run |
| `break` or `continue` to a label | 1 |
| A function inside another | its body is one level deeper and counts toward the outer function |

A function without any flow of its own, such as a component or a `describe` block, only declares others: each inner function is scored alone. `??`, `?.`, `try`, `finally`, early returns and conditional markup (`{ready && <List />}`) are free.

## Techniques, in order of preference

1. **Guard clauses and early return** instead of nested `if`.
2. **Named predicates**: `canEditNote(user, note)` instead of a long condition.
3. **Split by responsibility**: one function per phase; the caller becomes a linear pipeline.
4. **Declarative tables**: a map `{ key → handler }` or a list of extractors instead of `if/else` chains.
5. **Schemas** (e.g. Zod with `transform`) for input normalization instead of manual branches.

## Refactoring rules

- **CPX-R1** Pure refactoring: no behaviour change in the same commit. A bug found while refactoring gets its own commit and test.
- **CPX-R2** Net first: if the function has no tests, write a characterization test (snapshot of current outputs on realistic inputs) and commit it before refactoring.
- **CPX-R3** No complexity laundering: moving logic into an inline callback or a helper that is itself over the limit does not count.
- **CPX-R4** Public signatures (exports, API contracts, component props) do not change during a refactoring unless the plan says so.
- **CPX-R5** Commit message: `refactor(<area>): reduce complexity of <function> (<before> → <after>)`.

The `refactor-complexity` skill implements this procedure.
