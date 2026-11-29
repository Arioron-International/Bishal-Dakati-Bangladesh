# Security Policy

## Supported versions

Only the latest commit on `main` is supported. Fixes are not backported.

## Reporting a vulnerability

Please report vulnerabilities privately, through GitHub's
[private vulnerability reporting](https://github.com/Arioron-International/Bishal-Dakati-Bangladesh/security/advisories/new)
(the **Report a vulnerability** button on the repository's Security tab). Don't open a public issue or pull request
for a security problem.

Include what you found, how to reproduce it (the steps, the URL or the file involved) and what an attacker could do
with it. You should get a reply within 7 days. Once a fix is ready, we will agree with you on a disclosure date and
credit you in the advisory unless you would rather stay anonymous.

## Scope

The game runs entirely in the browser and has no server, accounts or payments. Relevant reports include:
cross-site scripting or code execution through the game, its map data or its build tools; vulnerable
dependencies (npm packages and GitHub Actions); and secrets committed to the repository.
