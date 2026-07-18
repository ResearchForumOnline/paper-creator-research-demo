# Security

## Reporting

Do not open a public issue for a suspected vulnerability or accidental data exposure. Contact the repository owner privately and include:

- the affected file or route;
- steps to reproduce;
- expected and observed behavior;
- whether any credential, private source, or personal data may be involved.

## Data Handling

The baseline stores the current project in the browser's local storage and processes analysis requests in memory. It does not include a database, user accounts, analytics, or third-party requests.

Do not use confidential paper drafts or restricted full text on a shared machine. Clear the project from the browser after a demonstration if the source notes should not persist locally.

## Secret Rules

- Never commit `.env` files.
- Never add provider keys to browser JavaScript.
- Never paste production configuration, server addresses, tokens, cookies, or private prompts into issues.
- Revoke and rotate any credential immediately if it is committed.

## Supported Versions

Security fixes are applied to the latest `main` branch during the active academic collaboration.
