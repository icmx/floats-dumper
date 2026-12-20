# Floats Dumper

Static backend for [Floats](https://github.com/icmx/floats): a daily script that fetches exchange rates from an external source and publishes them as CSV files.

Successor to a [similar draft project](https://github.com/icmx/asteroid-dumper-draft).

Uses [Frankfurter API v2](https://frankfurter.dev/).

## How It Works

1. A Cloudflare Worker runs once a day and starts the workflow in GitHub Actions
2. The workflow runs a Node.js script that fetches rates from Frankfurter
3. Then the workflow commits and pushes the changes

## Data

Rates are stored in this repository with EUR as the base currency, one pair per file, for 135 quote currencies:

- `data/v1/EUR/{quote}.csv` — historical rates
- `data/v1/EUR/{quote}.latest.csv` — latest rate only

Floats reads them from `https://raw.githubusercontent.com/icmx/floats-dumper/refs/heads/master/data/v1`.

See also: [Floats: Specs. General Contract](https://github.com/icmx/floats/blob/develop/docs/SPECS.md#general-contract).

## Development

Requirements:

- Node.js 24+

Install dependencies:

```sh
npm install
```

Check types:

```sh
npm run typecheck
```

Run tests:

```sh
npm test
```

Update the last 35 days of existing data files from API:

```sh
npm start
```

Deploy the trigger worker:

```sh
cd worker
npm install
npm run deploy
```
