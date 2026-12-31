import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ExampleDataOwner } from "./example-data-owner.js";
import { NotesModule } from "./features/notes/index.js";

/** The example area. It exports only what other areas may ask: here nothing. */
@Module({
  imports: [NotesModule, OrganizationsAreaModule],
  providers: [ExampleDataOwner],
})
export class ExampleAreaModule {}
