# Onboarding CLI

A configuration-driven system for managing country-specific user onboarding flows with step-by-step validation.

## Quick Start

```bash
npm install
npm run build
./onboard requirements.json < input.json > output.json
```

Requires Node >= 14.

## How It Works

The system matches users to onboarding flows based on their country, validates form submissions field-by-field, and tracks step completion. Flows are defined in `requirements.json` with country-specific conditions.

**Commands:**
- `get_flows` - List applicable flows for a user
- `submit` - Validate and process form data for a step

## Design Decisions

- **Validation at submission** - Collects all field errors at once instead of failing early (better UX)
- **Configuration-driven** - All flow logic in `requirements.json`, no code changes needed for new countries
- **Stateless** - User state passed between commands, no database
- **Strong typing** - TypeScript interfaces prevent common errors

## Testing

```bash
npm run test
```

Tests cover: flow matching, field validation, date formats, step progression, and error cases.

## Key Implementation Details

- **Date validation** - Strict YYYY-MM-DD format with leap year checking
- **Error collection** - All validation errors returned together, not just the first one
- **Step tracking** - A step is "done" when all required fields are present and valid
- **Flow matching** - User properties matched against flow conditions (e.g., country="US")
