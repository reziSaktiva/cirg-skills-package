# 0006. Testing and release

Status: accepted

CLI unit tests use recorded API responses (no live calls in CI). Before a release, a manual smoke run uses a test Notion copy and one WordPress draft that is deleted afterwards. Releases are tagged; each SKILL.md pins its `cirg` version so a skill changes only when its pin does.

Rejected: manual-only (regressions go unnoticed); live end-to-end in CI (test accounts and CI secrets).
