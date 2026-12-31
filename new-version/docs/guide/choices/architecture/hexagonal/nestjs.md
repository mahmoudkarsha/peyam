# Hexagonal Architecture: NestJS

Part of [hexagonal architecture](index.md). Applies with the stack-wide rules in
[choices/stack/nestjs.md](../../stack/nestjs.md).

## NEST-HEX-01 Feature folder

```
src/features/orders/
├── orders.module.ts                        # wiring: binds every port to its adapter
├── index.ts                                # public entry: module + exported services and types
├── README.md
├── domain/
│   ├── order.ts                            # entity with business rules
│   ├── order-id.ts                         # value object
│   ├── order-pricing.ts                    # domain service
│   ├── order.errors.ts
│   └── order.events.ts
├── application/
│   ├── order.service.ts                    # one method per use case = driving port
│   ├── order.service.test.ts
│   └── ports/
│       ├── order.repository.ts             # abstract class
│       ├── payment-gateway.ts              # abstract class
│       └── event-publisher.ts              # abstract class
└── adapters/
    ├── driving/
    │   ├── web/
    │   │   ├── order.controller.ts
    │   │   ├── create-order.request.ts
    │   │   └── order.response.ts
    │   └── events/
    │       └── payment-completed.listener.ts   # @OnEvent → orderService.markPaid()
    └── driven/
        ├── persistence/
        │   ├── order.orm-model.ts
        │   ├── order.mapper.ts
        │   └── db-order.repository.ts
        ├── payment/
        │   └── stripe-payment-gateway.ts
        └── events/
            └── emitter-event-publisher.ts  # wraps @nestjs/event-emitter
```

## NEST-HEX-02 Ports are abstract classes

Ports are abstract classes, so they work as DI tokens (NEST-STR-02). `orders.module.ts` binds
each one: `{ provide: PaymentGateway, useClass: StripePaymentGateway }`.

## NEST-HEX-03 A driven adapter translates errors

```ts
@Injectable()
export class StripePaymentGateway extends PaymentGateway {
  constructor(private readonly stripe: Stripe) {
    super();
  }

  async charge(orderId: OrderId, amount: Money): Promise<PaymentId> {
    try {
      const intent = await this.stripe.paymentIntents.create({
        amount: amount.minorUnits,
        currency: amount.currency,
        metadata: { orderId: orderId.value },
        confirm: true,
      });
      return PaymentId.of(intent.id);
    } catch (error) {
      if (error instanceof Stripe.errors.StripeCardError) {
        throw new PaymentDeclinedError(orderId, { cause: error });
      }
      throw error; // unexpected: reaches the global handler
    }
  }
}
```

## NEST-HEX-04 Transactions and events

Transactions work as in the layered architecture, through `UnitOfWork` from `shared/database/`
(NEST-LAY-02). Events are published through the `EventPublisher` port
(DES-HEX-06a).

## NEST-HEX-05 Enforcement

`eslint-plugin-boundaries` (v7) checks DES-HEX-02 and STR-08, and `no-restricted-imports` keeps
`domain/` free of frameworks, as in NEST-LAY-05. Only the elements and
policies differ:

```ts
const sameFeature = { feature: "{{from.element.captured.feature}}" };
const own = (type: string) => ({ element: { type, captured: sameFeature } });
const sameAdapter = (type: string) => ({
  element: { type, captured: { ...sameFeature, adapter: "{{from.element.captured.adapter}}" } },
});

// settings
"boundaries/elements": [
  { type: "domain", pattern: "src/features/*/domain", capture: ["feature"] },
  { type: "application", pattern: "src/features/*/application", capture: ["feature"] },
  { type: "driving", pattern: "src/features/*/adapters/driving/*", capture: ["feature", "adapter"] },
  { type: "driven", pattern: "src/features/*/adapters/driven/*", capture: ["feature", "adapter"] },
  { type: "entry", pattern: "src/features/*", capture: ["feature"] }, // feature root: listed after the layers
  { type: "shared", pattern: "src/shared" },
  { type: "config", pattern: "src/config" },
],

// rules
"boundaries/dependencies": ["error", {
  default: "disallow",
  policies: [
    { from: { element: { type: "domain" } }, allow: { to: [own("domain")] } },
    { from: { element: { type: "application" } },
      allow: { to: [own("application"), own("domain"), { element: { type: "entry" } }] } },
    { from: { element: { type: "driving" } },
      allow: { to: [sameAdapter("driving"), own("application"), own("domain")] } },
    { from: { element: { type: "driven" } },
      allow: { to: [sameAdapter("driven"), own("application"), own("domain")] } },
    { from: { element: { type: "entry" } },
      allow: { to: [own("domain"), own("application"), own("driving"), own("driven"),
                    { element: { type: "entry" } }] } },
    { from: { element: { type: ["application", "driving", "driven", "entry", "config"] } },
      allow: { to: { element: { type: ["shared", "config"] } } } },
    { from: { element: { type: "domain" } },
      allow: { to: { element: { type: "shared" } } } },
    { from: { element: { type: "shared" } },
      allow: { to: { element: { type: ["shared", "config"] } } } },
    { from: { element: { type: "config" } }, allow: { to: { element: { type: "entry" } } } },
  ],
}],
```

Tested with oxlint 1.99 and eslint-plugin-boundaries 7.4 on a sample project: a valid feature passes,
and every import the rules forbid is reported.
