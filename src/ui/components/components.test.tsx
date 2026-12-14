// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { stubBrowserApis } from "../browser-stubs.test-utils.js";
import { ThemeProvider, useTheme, type ThemeMode } from "../theme/index.js";
import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Separator,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  Sidebar,
  SidebarContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableRow,
  Textarea,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  toast,
  useForm,
} from "./index.js";

beforeAll(stubBrowserApis);
afterEach(cleanup);

function SignupForm(): ReactNode {
  const form = useForm<{ name: string }>({ defaultValues: { name: "" } });
  return (
    <Form {...form}>
      <form onSubmit={(event) => void form.handleSubmit(() => undefined)(event)}>
        <FormField
          control={form.control}
          name="name"
          rules={{ required: "Enter your name." }}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Send</Button>
      </form>
    </Form>
  );
}

/** Each case renders one component and returns the element to check. */
const cases: readonly [string, () => ReactElement, () => HTMLElement][] = [
  ["Button", () => <Button>Save</Button>, () => screen.getByRole("button", { name: "Save" })],
  [
    "Input",
    () => <Input aria-label="Search" />,
    () => screen.getByRole("textbox", { name: "Search" }),
  ],
  [
    "Textarea",
    () => <Textarea aria-label="Notes" />,
    () => screen.getByRole("textbox", { name: "Notes" }),
  ],
  [
    "Label",
    () => (
      <>
        <Label htmlFor="label-input">Email</Label>
        <Input id="label-input" />
      </>
    ),
    () => screen.getByRole("textbox", { name: "Email" }),
  ],
  [
    "Select",
    () => (
      <Select defaultValue="editor">
        <SelectTrigger aria-label="Role">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="admin">Admin</SelectItem>
          <SelectItem value="editor">Editor</SelectItem>
        </SelectContent>
      </Select>
    ),
    () => screen.getByRole("combobox", { name: "Role" }),
  ],
  [
    "Checkbox",
    () => <Checkbox aria-label="Remember me" />,
    () => screen.getByRole("checkbox", { name: "Remember me" }),
  ],
  [
    "Switch",
    () => <Switch aria-label="Notifications" />,
    () => screen.getByRole("switch", { name: "Notifications" }),
  ],
  [
    "Card",
    () => (
      <Card>
        <CardHeader>
          <CardTitle>Plan</CardTitle>
        </CardHeader>
        <CardContent>Team</CardContent>
      </Card>
    ),
    () => screen.getByText("Plan"),
  ],
  [
    "Table",
    () => (
      <Table>
        <TableCaption>Users</TableCaption>
        <TableBody>
          <TableRow>
            <TableCell>Ada</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    ),
    () => screen.getByRole("table", { name: "Users" }),
  ],
  ["Badge", () => <Badge>New</Badge>, () => screen.getByText("New")],
  [
    "Avatar",
    () => (
      <Avatar>
        <AvatarFallback>AL</AvatarFallback>
      </Avatar>
    ),
    () => screen.getByText("AL"),
  ],
  [
    "Separator",
    () => <Separator decorative={false} />,
    () => screen.getByRole("separator"),
  ],
  [
    "Skeleton",
    () => <Skeleton data-testid="skeleton" />,
    () => screen.getByTestId("skeleton"),
  ],
  [
    "Dialog",
    () => (
      <Dialog open>
        <DialogContent>
          <DialogTitle>Delete project</DialogTitle>
          <DialogDescription>You cannot undo this action.</DialogDescription>
        </DialogContent>
      </Dialog>
    ),
    () => screen.getByRole("dialog", { name: "Delete project" }),
  ],
  [
    "Sheet",
    () => (
      <Sheet open>
        <SheetContent>
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription>Choose the filters.</SheetDescription>
        </SheetContent>
      </Sheet>
    ),
    () => screen.getByRole("dialog", { name: "Filters" }),
  ],
  [
    "Tooltip",
    () => (
      <TooltipProvider>
        <Tooltip open>
          <TooltipTrigger>Help</TooltipTrigger>
          <TooltipContent>A short help text</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    ),
    () => screen.getByRole("tooltip"),
  ],
  [
    "Sidebar",
    () => (
      <SidebarProvider>
        <Sidebar>
          <SidebarContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive>Home</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarContent>
        </Sidebar>
        <SidebarTrigger />
      </SidebarProvider>
    ),
    () => screen.getByRole("button", { name: "Home" }),
  ],
  ["Form", () => <SignupForm />, () => screen.getByRole("textbox", { name: "Name" })],
];

describe.each<ThemeMode>(["light", "dark"])("in the %s theme", (mode) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ThemeProvider defaultMode={mode}>{children}</ThemeProvider>
  );

  it.each(cases)("renders %s", (_name, element, find) => {
    render(element(), { wrapper });
    expect(find()).toBeTruthy();
    expect(document.documentElement.classList.contains("dark")).toBe(mode === "dark");
  });

  it("renders a toast in the Toaster", async () => {
    render(<Toaster />, { wrapper });
    toast("Saved");
    expect(await screen.findByText("Saved")).toBeTruthy();
    const toaster = document.querySelector("[data-sonner-toaster]");
    expect(toaster?.getAttribute("data-sonner-theme")).toBe(mode);
  });
});

describe("Form", () => {
  it("shows the message of a failed rule", async () => {
    render(<SignupForm />);
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Enter your name.")).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Name" }).getAttribute("aria-invalid")).toBe("true");
  });
});

describe("Button", () => {
  it("applies the classes of its variant", () => {
    render(<Button variant="destructive">Delete</Button>);
    expect(screen.getByRole("button", { name: "Delete" }).className).toContain("bg-destructive");
  });
});

describe("ThemeProvider", () => {
  it("toggles the dark class on the html element", () => {
    const { result, rerender } = renderHook(() => useTheme(), {
      wrapper: ({ children }: { children: ReactNode }) => <ThemeProvider>{children}</ThemeProvider>,
    });
    expect(result.current.mode).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    act(() => {
      result.current.toggleMode();
    });
    rerender();
    expect(result.current.mode).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    act(() => {
      result.current.setMode("light");
    });
    rerender();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("removes the dark class when it unmounts", () => {
    const { unmount } = render(<ThemeProvider defaultMode="dark" />);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    unmount();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("uses the sketch theme by default", () => {
    render(<ThemeProvider />);
    expect(document.documentElement.classList.contains("theme-neutral")).toBe(false);
  });

  it("puts the theme-neutral class on the html element for the neutral theme", () => {
    const { rerender, unmount } = render(<ThemeProvider theme="neutral" defaultMode="dark" />);
    const classes = document.documentElement.classList;
    expect(classes.contains("theme-neutral")).toBe(true);
    expect(classes.contains("dark")).toBe(true);
    rerender(<ThemeProvider theme="sketch" defaultMode="dark" />);
    expect(classes.contains("theme-neutral")).toBe(false);
    rerender(<ThemeProvider theme="neutral" defaultMode="dark" />);
    unmount();
    expect(classes.contains("theme-neutral")).toBe(false);
  });

  it("keeps a theme-neutral class that the prototype set itself", () => {
    const classes = document.documentElement.classList;
    classes.add("theme-neutral");
    try {
      const { unmount } = render(<ThemeProvider />);
      expect(classes.contains("theme-neutral")).toBe(true);
      unmount();
      expect(classes.contains("theme-neutral")).toBe(true);
    } finally {
      classes.remove("theme-neutral");
    }
  });

  it("makes useTheme() throw outside a provider", () => {
    expect(() => renderHook(() => useTheme())).toThrow(/ThemeProvider/);
  });

  it("lets the components render without a provider", async () => {
    render(
      <>
        <Button>Save</Button>
        <Toaster />
      </>,
    );
    toast("Done");
    expect(await screen.findByText("Done")).toBeTruthy();
    expect(document.querySelector("[data-sonner-toaster]")?.getAttribute("data-sonner-theme")).toBe(
      "light",
    );
  });
});
