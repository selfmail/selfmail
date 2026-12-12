# Payment-Processing Queue

Basically gets jobs over Redis from the api and processes them with the payments package.

## On a high level:

Api -> Redis -> Queue Worker -> Payments Package -> Stripe-Payment-Processor Package
