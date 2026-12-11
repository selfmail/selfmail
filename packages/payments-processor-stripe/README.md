# Payments

Payments in selfmail are managed via stripe. The payment packages provides functionality with effect to increase and decrease seats, change payment methods, create invoices, manage subscriptions, upgrade or degrade plans, as well as more.

This package uses [Effect](https://effect.website) in order to scale efficiently and provide secure error management for high risk operations. It abstracts the stripe SDK and provides a more user friendly interface for the operations that selfmail needs to perform. It does not have anything to do with database checks, and other business logic, for that the payment package is intendet.
