# Floats Dumper

> [!WARNING]
> Work in progress: nothing below works yet, this README describes the intended design

Static backend for [Floats](https://github.com/icmx/floats): a scheduled script that fetches exchange rates from [Frankfurter API](https://frankfurter.dev/) and publishes them as CSV files.

Successor to a [similar draft project](https://github.com/icmx/asteroid-dumper-draft).

## Data

Rates are stored in this repository with EUR as the base currency, one pair per file:

- `data/v1/EUR/{quote}.csv` — historical rates
- `data/v1/EUR/{quote}.latest.csv` — latest rate only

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

Update the last 35 days of existing data files from Frankfurter API:

```sh
npm start
```
