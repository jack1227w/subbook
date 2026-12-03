# Security

SubBook stores personal finance data. Please treat security reports seriously and privately.

## Reporting

Use GitHub Security Advisories ("Report a vulnerability") on this repository.
Do not open a public issue for a vulnerability.

Include: affected version/commit, steps to reproduce, impact, and any suggested fix.

## Scope

- Authentication and session handling
- Sync authorization and data isolation between accounts
- SQL injection / path traversal / request smuggling
- Secrets or tokens committed to the repository
- Docker image and dependency issues

## Practices

- Passwords are hashed with a memory-hard KDF; tokens are stored hashed.
- The server binds to `127.0.0.1` by default.
- Self-hosting behind the public internet requires HTTPS.
- No analytics or telemetry is enabled by default.

## Supported versions

The project is pre-1.0; only the latest `main` is supported.
