# 0002 Price categories are editable in the CMS

Date: 2026-12-20. Status: accepted.

## Context

The brief lists "add, edit and remove prices" and says everything else is not
editable. Prices are grouped by category (Damen, Herren, Farbe, ...). Fixed
categories in code were proposed; the owner chose editable categories instead.

## Decision

- The CMS can add, rename and delete price categories and change their order.
- Deleting a category deletes its prices. The confirmation page says how many.
- Prices inside a category have no manual order: they appear in the order entered.

## Alternatives considered

- Fixed categories in code: simpler, but every new category needs a developer.

## Consequences

- The category order on the public page is the order set in the CMS.
- Removing the mock data must not delete a mock category that now holds real prices.
