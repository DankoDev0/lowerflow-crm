# Screenshot Guide

Use screenshots to make the repository easy to evaluate without cloning it.

## What To Capture

1. `landing.png`
   - Open `http://localhost:3000`.
   - Capture the first screen with the LowerFlow CRM headline and public lead form.

2. `dashboard.png`
   - Log in with `demo@lowerflow.dev / demo1234`.
   - Capture the dashboard metrics and latest leads.

3. `leads.png`
   - Open the Leads view.
   - Select a lead so the detail panel, status control and timeline are visible.

4. `integrations.png`
   - Open the Integrations view.
   - Capture the webhook form and endpoint list.

## Where To Put Files

Create this folder:

```bash
mkdir -p docs/screenshots
```

Save the screenshots here:

```text
docs/screenshots/landing.png
docs/screenshots/dashboard.png
docs/screenshots/leads.png
docs/screenshots/integrations.png
```

## How To Add Them To README

Place this block near the top of `README.md`, after the opening description:

```md
## Preview

![Landing page](docs/screenshots/landing.png)
![Dashboard](docs/screenshots/dashboard.png)
![Lead details](docs/screenshots/leads.png)
![Integrations](docs/screenshots/integrations.png)
```

Keep images around 1400px wide or smaller so GitHub loads them quickly.
