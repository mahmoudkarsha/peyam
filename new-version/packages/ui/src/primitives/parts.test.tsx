import { act, screen } from "@testing-library/react";
import { toast } from "sonner";
import { describe, expect, it } from "vitest";
import { expectAccessible } from "../../test/support/expect-accessible.ts";
import { show } from "../../test/support/render.tsx";
import { Avatar, AvatarFallback, AvatarImage } from "./avatar";
import { Badge } from "./badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./card";
import { ScrollArea } from "./scroll-area";
import { Separator } from "./separator";
import { Toaster } from "./sonner";
import { Table, TableBody, TableCell, TableFooter, TableRow } from "./table";
import { Textarea } from "./textarea";

describe("the parts that only show something", () => {
  it("are read in order and have no mistakes that axe finds", async () => {
    show(
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>Usage</h1>
          </CardTitle>
          <CardDescription>This month</CardDescription>
        </CardHeader>
        <CardContent>
          <Avatar>
            <AvatarImage src="/a.png" alt="Ada" />
            <AvatarFallback>AL</AvatarFallback>
          </Avatar>
          <Badge variant="secondary">Owner</Badge>
          <Separator />
          <ScrollArea>rows</ScrollArea>
          <Textarea aria-label="Prompt" />
        </CardContent>
        <CardFooter>12 runs</CardFooter>
      </Card>,
    );

    expect(screen.getByText("AL")).toBeInTheDocument();
    await expectAccessible();
  });

  it("frames a table unless it is plain", () => {
    show(
      <>
        <Table aria-label="framed">
          <TableBody />
        </Table>
        <Table aria-label="plain" variant="plain">
          <TableBody />
          <TableFooter>
            <TableRow>
              <TableCell>sum</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </>,
    );

    const frame = (name: string) =>
      screen.getByRole("table", { name }).parentElement;
    expect(frame("framed")).toHaveClass("border");
    expect(frame("plain")).not.toHaveClass("border");
  });

  it("says a toast to screen readers", async () => {
    show(<Toaster />);

    act(() => {
      toast.success("Saved");
    });

    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: /^Notifications/ }),
    ).toBeInTheDocument();
  });
});
