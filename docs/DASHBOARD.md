# The PostHog dashboard (for later)

The owner chose to make this later. Nothing in the app waits for it. Analytics already works on the live site: in January 2027, all the
events below arrived in PostHog, and page views arrived in Google Analytics. PostHog's free plan keeps events for about a year.

PostHog's screens change often, so check [its help](https://posthog.com/docs/product-analytics/dashboards) before guiding
anyone, and go one step at a time.

## Make it

Open **Dashboards**, **New dashboard**, choose the blank one and name it `Hollyassist`. Then add four charts, which PostHog calls
"insights". Use the last 90 days for each.

| Chart | Kind | Settings |
| --- | --- | --- |
| From sign-up to settled | Funnel | `signed_up`, `trip_created`, `family_invited`, `expense_added`, `trip_settled`, in this order. Conversion window: 90 days |
| New trips each week | Trends | `trip_created`, total count, grouped by week |
| People who create a second trip | Funnel | `trip_created`, then `trip_created` again. Conversion window: 90 days |
| Invited people who create their own trip | Funnel | `invite_accepted`, then `trip_created`. Conversion window: 90 days |

The normal conversion window is 14 days, which is too short, because people plan holidays weeks ahead.

## Read it

- **From sign-up to settled:** each bar is the number of people who got that far. The biggest drop between two bars is the place to improve first.
- **New trips each week:** whether use is growing. Compare several weeks, because school holidays make single weeks jump.
- **People who create a second trip:** the second bar is the people who came back. This is the best sign that the app is useful.
- **Invited people who create their own trip:** the second bar is the people who arrived through a friend and then started a trip. This is how the
  app spreads by itself.

Only people who accepted analytics are counted, and some browsers block it, so the real numbers are higher. Look at the shape and the direction, not
the exact count. With fewer than about 30 people, one person can change a percentage a lot. The owner's own tests are in there too: two sign-ups and
three trips in January 2027.
