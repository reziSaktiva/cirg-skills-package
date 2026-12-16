# 0006. Testing and release

Status: accepted

CLI unit tests use recorded API responses (no live calls in CI). Before a release, a manual smoke run uses a test Notion copy and one WordPress draft that is deleted afterwards. Releases are tagged; `init` installs the matching `cirg` version into the admin's folder, so skills and CLI change together. How it is installed and pinned is now ADR 0026 (a release file, `cirg update`).

Rejected: manual-only (regressions go unnoticed); live end-to-end in CI (test accounts and CI secrets).
