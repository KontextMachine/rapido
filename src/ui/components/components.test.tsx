// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  AppShell,
  Avatar,
  Badge,
  Button,
  Card,
  Checkbox,
  FormField,
  Form,
  Input,
  Modal,
  Select,
  SideNav,
  Switch,
  Table,
  Textarea,
  ThemeProvider,
  ToastProvider,
  Tooltip,
  initials,
  useToast,
  type FormValues,
  type ThemeMode,
} from "../../index.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderIn(mode: ThemeMode, ui: ReactNode) {
  return render(<ThemeProvider defaultMode={mode}>{ui}</ThemeProvider>);
}

describe("component styles", () => {
  it("adds one style sheet for many components", () => {
    renderIn(
      "light",
      <>
        <Button>One</Button>
        <Button>Two</Button>
        <Badge>Three</Badge>
      </>,
    );
    const sheets = document.head.querySelectorAll('style[data-href~="rapido-components"]');
    expect(sheets).toHaveLength(1);
    expect(sheets[0]?.textContent).toContain("var(--rapido-color-primary)");
  });
});

describe.each<ThemeMode>(["light", "dark"])("in the %s theme", (mode) => {
  it("renders a Button with its variant and size", () => {
    const onClick = vi.fn();
    renderIn(
      mode,
      <Button variant="danger" size="sm" onClick={onClick}>
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button.dataset["variant"]).toBe("danger");
    expect(button.dataset["size"]).toBe("sm");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.closest("[data-rapido-theme]")?.getAttribute("data-rapido-theme")).toBe(mode);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("renders the text controls", () => {
    renderIn(
      mode,
      <>
        <Input aria-label="Name" invalid defaultValue="x" />
        <Textarea aria-label="Notes" />
        <Select aria-label="Role" placeholder="Choose" defaultValue="" options={["A", { value: "b", label: "B" }]} />
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Name" }).getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("textbox", { name: "Notes" }).tagName).toBe("TEXTAREA");
    const select = screen.getByRole("combobox", { name: "Role" });
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Choose",
      "A",
      "B",
    ]);
    fireEvent.change(select, { target: { value: "b" } });
    expect((select as HTMLSelectElement).value).toBe("b");
  });

  it("renders a Checkbox and a Switch that toggle", () => {
    renderIn(
      mode,
      <>
        <Checkbox label="Agree" />
        <Switch label="Dark" defaultChecked />
      </>,
    );
    const checkbox = screen.getByRole("checkbox", { name: "Agree" });
    fireEvent.click(screen.getByText("Agree"));
    expect((checkbox as HTMLInputElement).checked).toBe(true);
    const toggle = screen.getByRole("switch", { name: "Dark" });
    expect((toggle as HTMLInputElement).checked).toBe(true);
    fireEvent.click(toggle);
    expect((toggle as HTMLInputElement).checked).toBe(false);
  });

  it("renders a Card, a Badge and an Avatar", () => {
    renderIn(
      mode,
      <Card title="Profile">
        <Badge tone="success">Active</Badge>
        <Avatar name="Ada Lovelace" />
        <Avatar name="Alan Turing" src="https://example.com/a.png" />
      </Card>,
    );
    expect(screen.getByRole("heading", { name: "Profile" })).toBeTruthy();
    expect(screen.getByText("Active").dataset["tone"]).toBe("success");
    expect(screen.getByRole("img", { name: "Ada Lovelace" }).textContent).toBe("AL");
    const image = screen.getByRole("img", { name: "Alan Turing" });
    const img = image.querySelector("img");
    expect(img).not.toBeNull();
    if (img !== null) {
      fireEvent.error(img);
    }
    expect(image.textContent).toBe("AT");
  });

  it("renders a Table with custom cells and an empty state", () => {
    const rows = [
      { id: 1, name: "Ada", age: 36 },
      { id: 2, name: "Alan", age: 41 },
    ];
    const { rerender } = renderIn(
      mode,
      <Table
        caption="People"
        rowKey={(row) => row.id}
        rows={rows}
        columns={[
          { key: "name", header: "Name" },
          { key: "age", header: "Age", render: (row) => `${String(row.age)} years` },
        ]}
      />,
    );
    expect(screen.getByRole("table", { name: "People" })).toBeTruthy();
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Name",
      "Age",
    ]);
    expect(screen.getByText("41 years")).toBeTruthy();
    rerender(
      <ThemeProvider defaultMode={mode}>
        <Table rows={[]} columns={[{ key: "name", header: "Name" }]} empty="Nothing here" />
      </ThemeProvider>,
    );
    expect(screen.getByText("Nothing here")).toBeTruthy();
  });

  it("opens a Modal with the focus inside and closes it on Escape", () => {
    function Demo() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button
            onClick={() => {
              setOpen(true);
            }}
          >
            Open
          </Button>
          <Modal
            open={open}
            title="Confirm"
            onClose={() => {
              setOpen(false);
            }}
            footer={<Button>OK</Button>}
          >
            Body text
          </Modal>
        </>
      );
    }
    renderIn(mode, <Demo />);
    const opener = screen.getByRole("button", { name: "Open" });
    opener.focus();
    fireEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Confirm" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(dialog);
    const portalRoot = dialog.closest("[data-rapido-theme]");
    expect(portalRoot?.getAttribute("data-rapido-theme")).toBe(mode);
    expect((portalRoot as HTMLElement).style.getPropertyValue("--rapido-color-surface")).not.toBe("");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("closes a Modal on a click on the overlay", () => {
    const onClose = vi.fn();
    renderIn(
      mode,
      <Modal open onClose={onClose}>
        Body
      </Modal>,
    );
    const overlay = screen.getByRole("dialog").parentElement;
    expect(overlay).not.toBeNull();
    if (overlay !== null) {
      fireEvent.mouseDown(overlay);
    }
    expect(onClose).toHaveBeenCalledOnce();
    fireEvent.mouseDown(screen.getByText("Body"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows a Toast and closes it after its duration", () => {
    vi.useFakeTimers();
    function Demo() {
      const toast = useToast();
      return (
        <Button
          onClick={() => {
            toast.show({ title: "Saved", description: "All good", tone: "success", duration: 1000 });
          }}
        >
          Save
        </Button>
      );
    }
    renderIn(
      mode,
      <ToastProvider>
        <Demo />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    const status = screen.getByRole("status");
    expect(status.textContent).toContain("Saved");
    expect(status.closest("[data-rapido-theme]")?.getAttribute("data-rapido-theme")).toBe(mode);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText("Saved")).toBeNull();
  });

  it("closes a Toast with its close button", () => {
    function Demo() {
      const toast = useToast();
      return (
        <Button
          onClick={() => {
            toast.show({ description: "Sticky", duration: 0 });
          }}
        >
          Show
        </Button>
      );
    }
    renderIn(
      mode,
      <ToastProvider>
        <Demo />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Sticky")).toBeNull();
  });

  it("shows a Tooltip on focus and hides it on blur", () => {
    renderIn(
      mode,
      <Tooltip content="Help text">
        <Button>Info</Button>
      </Tooltip>,
    );
    const button = screen.getByRole("button", { name: "Info" });
    const tooltip = screen.getByRole("tooltip", { hidden: true });
    expect(tooltip.hidden).toBe(true);
    expect(button.getAttribute("aria-describedby")).toBe(tooltip.id);
    fireEvent.focus(button);
    expect(tooltip.hidden).toBe(false);
    fireEvent.blur(button);
    expect(tooltip.hidden).toBe(true);
    fireEvent.mouseEnter(button.parentElement as HTMLElement);
    expect(tooltip.hidden).toBe(false);
  });

  it("shows the validation messages of a Form and submits valid values", () => {
    const onSubmit = vi.fn<(values: FormValues) => void>();
    renderIn(
      mode,
      <Form
        validate={(values) => ({
          email: (values["email"] ?? "").includes("@") ? undefined : "Enter an email.",
        })}
        onSubmit={onSubmit}
      >
        <FormField label="Email" name="email" hint="Your work email." required>
          <Input />
        </FormField>
        <Button type="submit">Send</Button>
      </Form>,
    );
    const input = screen.getByRole("textbox", { name: /Email/ });
    expect(input.getAttribute("name")).toBe("email");
    expect(input.hasAttribute("required")).toBe(true);
    expect(screen.getByText("Your work email.").id).toBe(input.getAttribute("aria-describedby"));

    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).not.toHaveBeenCalled();
    const error = screen.getByRole("alert");
    expect(error.textContent).toBe("Enter an email.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toContain(error.id);
    expect(document.activeElement).toBe(input);

    fireEvent.change(input, { target: { value: "ada@example.com" } });
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]?.[0]).toEqual({ email: "ada@example.com" });
  });

  it("shows an error that a FormField gets as a prop", () => {
    renderIn(
      mode,
      <FormField label="Name" error="Too short.">
        <Input />
      </FormField>,
    );
    expect(screen.getByRole("alert").textContent).toBe("Too short.");
  });

  it("renders an AppShell with a header, a side navigation and content", () => {
    renderIn(
      mode,
      <AppShell
        title="My app"
        actions={<Button>Sign out</Button>}
        nav={
          <SideNav
            items={[
              { label: "Home", href: "/", active: true },
              { label: "Settings", href: "/settings" },
            ]}
          />
        }
      >
        <p>Page content</p>
      </AppShell>,
    );
    expect(screen.getByRole("banner").textContent).toContain("My app");
    expect(screen.getByRole("navigation", { name: "Main" })).toBeTruthy();
    expect(screen.getByRole("main").textContent).toBe("Page content");
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Settings" }).hasAttribute("aria-current")).toBe(false);
  });
});

describe("initials", () => {
  it("returns up to two capital letters", () => {
    expect(initials("ada lovelace byron")).toBe("AL");
    expect(initials("  Grace ")).toBe("G");
    expect(initials("")).toBe("");
  });
});

describe("useToast", () => {
  it("throws an error outside a ToastProvider", () => {
    function Bad() {
      useToast();
      return null;
    }
    expect(() => render(<Bad />)).toThrow(/ToastProvider/);
  });
});

describe("FormField", () => {
  it("marks a native control as invalid through aria-invalid", () => {
    renderIn(
      "light",
      <FormField label="Code" error="Wrong code.">
        <input />
      </FormField>,
    );
    const input = screen.getByRole("textbox", { name: "Code" });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.hasAttribute("invalid")).toBe(false);
  });
});

describe("Tooltip", () => {
  it("keeps the aria-describedby value of the anchor", () => {
    renderIn(
      "light",
      <Tooltip content="Help">
        <button type="button" aria-describedby="other">
          Info
        </button>
      </Tooltip>,
    );
    const tooltip = screen.getByRole("tooltip", { hidden: true });
    expect(screen.getByRole("button", { name: "Info" }).getAttribute("aria-describedby")).toBe(
      `other ${tooltip.id}`,
    );
  });
});
