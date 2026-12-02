# Bond Trader

React and Vite frontend for the REMIC deal directory and desk calculators.

## Routes

- `/` and `/cashflow` — Monthly Interest, Floater Reset, and Accrued Interest
- `/waterfall` — Pass-Through Strip, Sequential Block, and Balance Factor
- `/prepayment` — CPR to SMM, Scheduled Principal, and Asset Principal
- `/deals` — Search the live deal directory

Calculator deal, group, and class selections are populated from the backend.
Selecting a deal loads its groups and classes; available formula defaults are
filled from the selected deal context. Calculator results are requested from
the matching backend formula endpoint.

## Local development

```sh
npm ci
npm run dev
```

Vite proxies `/REMIC/api/*` to `http://20.41.220.186`, so API requests use the
same origin as the development app.

## Production with Nginx

Build and run the included Nginx container:

```sh
docker build -t bond-trader .
docker run --rm -p 8080:80 bond-trader
```

Open `http://localhost:8080`. Nginx serves the built React app, proxies
`/REMIC/api/*` to the backend, and falls back to `index.html` for client routes.
