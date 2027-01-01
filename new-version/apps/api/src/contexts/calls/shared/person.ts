/** Somebody as others see them (`Person` in the contract). */
export interface Person {
  readonly userId: string;
  readonly name: string;
  readonly handle?: string | undefined;
  readonly pictureFileId?: string | undefined;
}
