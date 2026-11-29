_This project is open source and developed alongside other projects or during free time. Contributions are greatly appreciated!_

Check out the contribution guidelines [here.](https://abap2ui5.github.io/docs/resources/contribution.html)

## Before opening a pull request

```bash
npm ci
npx playwright install chromium   # the render gate needs a browser
npm run check                     # what every pull request must pass: npm test
                                  # plus every generated file in sync
npm run generate                  # after adding a rule: rewrite the generated files
npm test                          # node --test test/run.mjs - the whole suite alone
node --test-name-pattern=fix test/run.mjs   # just one section, while iterating
```

`npm test` also gates the generated artefacts, so run `npm run generate-schema`,
`npm run generate-rules-page` and `npm run generate-rule-map` after adding or rewording a rule, and
`npm run generate-compat` after a version bump or a mirror sync
(`-- --local <abap2UI5 checkout>`), and commit what they write. [AGENTS.md](AGENTS.md) is the contract — the commands, how a rule is added and
the rules a change has to keep — and points into `docs/agents/` for what the
linter can and cannot see and what a change owes the downstream consumers.
