import { Migration } from "@mikro-orm/migrations";

/** Why a payment was taken back. */
export class PaymentCancelReason extends Migration {
  override up(): void {
    this.addSql(`
      alter table organizations.payments add column cancel_reason text
        constraint payments_cancel_reason_check check (char_length(cancel_reason) <= 500);
      comment on column organizations.payments.cancel_reason is 'What a super admin wrote when they took it back';
    `);
  }
}
