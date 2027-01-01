# Organization chooser

Chooses the organization to work in, for people in more than one.

## Responsibilities

- The list of the organizations
- What somebody in none reads

## Public API

| Name                        | Kind   | Purpose            |
| --------------------------- | ------ | ------------------ |
| `OrganizationChooserScreen` | screen | Used by the router |

## Business rules

1. People in one organization never see it: it becomes the active one by itself.

## Data

The organizations of the signed-in person.

Personal data: Names of organizations, in memory only (SEC-PII-02).

## Dependencies

`data/repositories/session`.
