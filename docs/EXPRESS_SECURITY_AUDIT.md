# Express Template Security Audit

**Scope:** Static review of the Express template on `development` after the security-pipeline PR was merged.  
**Review type:** Source-level review; no runtime penetration test or dependency audit was performed.  
**Purpose:** Identify concrete hardening opportunities and define security acceptance criteria before production release.

## Executive summary

The generated application already enables Helmet, validates the configured port, and has centralized not-found and error middleware. These are useful baseline controls.

The template is a starter application, not a complete production security configuration. In particular, CORS currently allows every origin, request logging uses the development format in every environment, and error/404 responses include request-derived details. These should be addressed before describing the template as production-ready.

No OWASP compliance claim is made by this audit. OWASP Top 10 is a risk-awareness framework; coverage depends on the features and deployment context of each generated application.

## Findings

### SEC-01 — CORS allows every origin by default

**Severity:** Medium (configuration-dependent)  
**File:** `src/app.js`

The template calls `cors()` without an origin policy. The middleware therefore permits cross-origin browser requests from any origin.

**Risk:** Applications that later add cookie-based authentication or expose sensitive browser-accessible APIs may unintentionally allow untrusted websites to make cross-origin requests. CORS is not authentication or authorization.

**Recommendation:**
- Make the allowed-origin policy explicit and configurable through environment variables.
- Default to a restrictive policy when an origin is not configured, or clearly document an intentional public-API default.
- Do not enable credentialed CORS with a wildcard origin.
- Add tests for allowed, disallowed, and absent origins.

### SEC-02 — Development request logging is enabled in every environment

**Severity:** Medium  
**File:** `src/app.js`

The template always uses `morgan('dev')`.

**Risk:** Request logs can contain URLs and operational metadata. Development-oriented logging in production can create noisy logs and may record sensitive query parameters if applications later place credentials or personal data in URLs.

**Recommendation:**
- Select a production-appropriate logging format or configurable logging policy.
- Avoid logging authorization headers, cookies, request bodies, or secrets.
- Review whether request paths containing query strings should be redacted.
- Test that production logging does not expose query-string values.

### SEC-03 — 404 response echoes the full requested URL

**Severity:** Low to Medium  
**File:** `src/middlewares/not-found.middleware.js`

The 404 response includes `req.originalUrl`, which can include query-string values.

**Risk:** A client or intermediary may receive values that should not be reflected, such as accidental tokens or personal information supplied in a URL.

**Recommendation:** Return a generic not-found message and keep detailed request context in appropriately redacted server-side logs.

### SEC-04 — Error responses trust custom status and message fields

**Severity:** Medium  
**File:** `src/middlewares/error.middleware.js`

The handler uses `err.statusCode` and returns `err.message` for responses below status 500.

**Risk:** A future route or dependency may attach an unsafe status code or sensitive internal message to an error. The handler currently has no explicit allowlist for client-safe errors.

**Recommendation:**
- Validate status codes as integers in the 400–499 range before exposing a client message.
- Return a generic message for unexpected errors.
- Use an explicit, safe client-error type or allowlist.
- Keep detailed diagnostic data server-side and redact secrets.
- Add tests for malformed status codes, internal errors, and safe client errors.

### SEC-05 — Request parser limits and policy are implicit

**Severity:** Low  
**File:** `src/app.js`

The template enables JSON and URL-encoded parsers without specifying explicit size limits or a URL-encoded parameter policy.

**Risk:** Defaults can change or be misunderstood, and a starter should make resource limits visible and intentional.

**Recommendation:**
- Set explicit request-body size limits appropriate for a generic API.
- Set `extended` according to the intended request format; do not enable nested parsing without a need.
- Add tests for oversized payloads and malformed bodies.
- Document how users can adjust limits for legitimate larger uploads.

### SEC-06 — Health endpoint reveals deployment environment

**Severity:** Low  
**File:** `src/controllers/health.controller.js`

The health response includes `req.app.get('env')`.

**Risk:** This reveals a small amount of deployment metadata without being necessary for a basic liveness response.

**Recommendation:** Return only the minimum health status by default. Add detailed diagnostics only behind an authenticated operational endpoint if required.

### SEC-07 — Dependency and runtime support need a release-time verification policy

**Severity:** Medium  
**Files:** `templates/express/package.json`, root `package.json`

The generated template uses semver ranges and does not include a committed lockfile. The root package declares Node.js `>=18`, which should be checked against the currently supported Node.js release policy before each release.

**Risk:** Fresh generated projects may resolve different transitive dependency versions over time. Unsupported runtimes may receive less security maintenance.

**Recommendation:**
- Run dependency vulnerability checks against both the CLI package and generated template dependencies.
- Review direct and transitive updates before accepting them.
- Define and document a supported Node.js LTS policy.
- Consider a template lockfile or another reproducibility strategy, with a clear maintenance policy.
- Do not blindly auto-merge dependency updates.

### SEC-08 — Production environment configuration needs explicit guidance

**Severity:** Low to Medium  
**File:** `src/config/env.js`

The template loads dotenv and validates the port, but does not validate `NODE_ENV` against known values or document deployment expectations.

**Risk:** Developers may deploy with accidental defaults or inconsistent environment settings.

**Recommendation:**
- Validate supported `NODE_ENV` values or document the accepted values.
- Document that secrets must be supplied by the deployment environment or secret manager and never committed.
- Keep `.env` out of version control.
- Do not add sample secrets to the generated template.

## OWASP Top 10 mapping

This mapping identifies relevant areas for this minimal starter; it does not mean every category is applicable or fully tested.

| OWASP area | Relevant review item |
|---|---|
| A01 Broken Access Control | No authentication/authorization feature is generated; document that routes must add authorization where needed |
| A02 Cryptographic Failures | Secret handling and deployment configuration guidance |
| A03 Injection | Validate future route inputs and avoid unsafe query/command construction |
| A04 Insecure Design | Threat model and safe defaults for future generated features |
| A05 Security Misconfiguration | CORS, logging, parser policy, environment configuration |
| A06 Vulnerable Components | Dependency audit and update policy |
| A07 Identification and Authentication Failures | No authentication is generated; do not imply the starter provides it |
| A08 Software and Data Integrity Failures | Protected CI/release workflow, provenance and dependency integrity |
| A09 Security Logging and Monitoring Failures | Production logging policy and redaction |
| A10 Server-Side Request Forgery | No outbound URL-fetching feature is present in the reviewed template; reassess if one is added |

## Recommended implementation order

1. **Security defaults:** Explicit CORS policy, safe 404 response, safe error response, explicit body limits, minimal health output.
2. **Logging:** Environment-aware logging and sensitive query-value redaction.
3. **Configuration:** Validate/document environment settings and secret handling.
4. **Tests:** Add middleware tests for CORS, errors, 404s, parser limits, and production logging.
5. **Dependency assurance:** Add an audit/check workflow for root and generated-template dependencies and define supported Node.js versions.
6. **Release validation:** Run all tests, package checks, generated-app smoke tests, and security checks before a production tag is approved.

## Non-goals and limitations

- This is not a penetration test, dynamic application security test, or formal OWASP certification.
- No dependencies were installed or audited during this source review.
- No application code was changed by this audit document.
- Authentication, authorization, database access, file uploads, and outbound HTTP clients are not present in the reviewed starter template; their security must be assessed if added later.

## Acceptance criteria for the first hardening implementation PR

- CORS behavior is explicit, documented, and tested.
- 404 responses do not echo query strings.
- Unexpected errors never expose internal messages or stack traces to clients.
- Only intentionally safe client errors can expose a message.
- Body size limits and URL-encoded parsing policy are explicit and tested.
- Health output reveals no unnecessary environment metadata.
- Production logging avoids exposing query-string secrets.
- Existing CLI generation behavior and health route success behavior remain compatible.
- All tests pass on the supported Node.js matrix.
- No secrets or credentials are introduced into the template.
