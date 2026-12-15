# 0009 — Row-level security reads the member's companies once per query

Date: 2026-12-10 (spec 103).

## Decision

A company table's policy is written `org_id in (select struo_member_orgs())`, never
`struo_is_member(org_id)`.

## Why

`struo_is_member` is a security-definer function: PostgreSQL cannot inline it and ran it, with its
sub-query on `member`, once per row read. Under load it was the application's ceiling (about 80 ms
of database CPU per office page). `(select struo_member_orgs())` is evaluated once per query, then
each row is a lookup. The meaning is the same: a member reaches only the companies they belong to.

## Consequence

New tables follow this form in the migration that creates them (constitution III unchanged).
`struo_is_member` stays for code that checks one company at a time.
