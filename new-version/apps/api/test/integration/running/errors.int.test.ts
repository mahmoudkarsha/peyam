import { Body, Controller, Get, Module, Post } from "@nestjs/common";
import { IsInt, IsString, Max } from "class-validator";
import { afterAll, beforeAll, expect, it } from "vitest";
import { AnyUser } from "@/shared/authorization/authorization.guard.js";
import { Public } from "@/shared/authentication/marks.js";
import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { startApp, type TestApp } from "../../support/app.js";
import { WEB } from "../../support/requests.js";

class InUseError extends DomainError {
  constructor(private readonly notes: readonly { id: string }[]) {
    super(ErrorCode.CONCURRENT_CHANGE, "Two notes use it.");
  }

  override get extensions() {
    return { notes: this.notes };
  }
}

class ExampleRequest {
  @IsString()
  name!: string;

  @IsInt()
  @Max(3)
  size!: number;
}

@Controller("v1/example")
class ExampleController {
  @Public()
  @Get("in-use")
  inUse(): never {
    throw new InUseError([{ id: "note-1" }, { id: "note-2" }]);
  }

  @Public()
  @Get("broken")
  broken(): never {
    throw new Error("password=secret at 10.0.0.3");
  }

  @Public()
  @Post()
  create(@Body() request: ExampleRequest): ExampleRequest {
    return request;
  }

  @Get("forgotten")
  forgotten(): object {
    return {};
  }

  @AnyUser()
  @Get("any-user")
  anyUser(): object {
    return {};
  }
}

@Module({ controllers: [ExampleController] })
class ExampleModule {}

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ imports: [ExampleModule] });
});
afterAll(async () => test.app.close());

it("answers an expected error with its code, and what the error adds", async () => {
  const answer = await test.stranger().get("/v1/example/in-use?secret=1");

  expect(answer.type).toBe("application/problem+json");
  expect(answer.body).toEqual({
    type: "about:blank",
    title: expect.any(String) as string,
    status: 409,
    code: "CONCURRENT_CHANGE",
    detail: "Two notes use it.",
    instance: "/v1/example/in-use",
    notes: [{ id: "note-1" }, { id: "note-2" }],
  });
});

it("says nothing about an unexpected error", async () => {
  const answer = await test.stranger().get("/v1/example/broken");

  expect(answer.body).toMatchObject({ status: 500, code: "INTERNAL_ERROR" });
  expect(answer.text).not.toMatch(/secret|10\.0/);
});

it("names every field that is wrong", async () => {
  const answer = await test
    .stranger({ Origin: WEB })
    .post("/v1/example", { size: 7, extra: true });

  expect(answer.status).toBe(400);
  const { code, errors } = answer.body as {
    code: string;
    errors: { field: string }[];
  };
  expect(code).toBe("VALIDATION_FAILED");
  expect(errors.map(({ field }) => field).toSorted()).toEqual([
    "extra",
    "name",
    "size",
  ]);
});

it("refuses a body that is broken, too large or compressed", async () => {
  const send = (body: string, headers = {}) =>
    test
      .stranger({ "Content-Type": "application/json", ...headers })
      .post("/v1/example")
      .send(body);

  const answers = [
    await send("{ broken"),
    await send(JSON.stringify({ name: "x".repeat(1_320_000), size: 1 })),
    await send("{}", { "Content-Encoding": "gzip" }),
  ];

  expect(answers.map(({ status }) => status)).toEqual([400, 413, 400]);
});

it("answers an address that doesn't exist, and a forgotten permission, with a refusal", async () => {
  const person = await test.people.person();

  await person.get("/v1/nothing").expect(404);
  await person.get("/v1/example/any-user").expect(200);
  await person.get("/v1/example/forgotten").expect(403);
});
