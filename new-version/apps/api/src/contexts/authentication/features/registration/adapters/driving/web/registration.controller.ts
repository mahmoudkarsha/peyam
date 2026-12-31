import { Controller, Get, Query } from "@nestjs/common";
import { Public } from "@/shared/authentication/marks.js";
import {
  type Offer,
  RegistrationService,
} from "../../../application/registration.service.js";
import { RegistrationQuery } from "./invitation.requests.js";

/** What the sign-up forms may offer. The doors themselves are checked when somebody signs up. */
@Controller("v1/registration")
export class RegistrationController {
  constructor(private readonly registration: RegistrationService) {}

  @Public()
  @Get()
  async get(@Query() { inviteToken }: RegistrationQuery): Promise<Offer> {
    return this.registration.offer(inviteToken);
  }
}
