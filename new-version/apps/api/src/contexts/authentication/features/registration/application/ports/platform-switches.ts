/** What is switched on for sign-up. */
export interface SignUpSwitches {
  readonly registrationEnabled: boolean;
}

/** Reads the switches of the sign-up. */
export abstract class PlatformSwitches {
  abstract signUp(): Promise<SignUpSwitches>;
}
