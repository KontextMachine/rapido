/**
 * The sample page that shows each Rapido component. Render it inside a
 * `ThemeProvider`.
 */

import { useState, type ReactNode } from "react";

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
  ToastProvider,
  Tooltip,
  useToast,
  type FormErrors,
  type FormValues,
  type TableColumn,
} from "../components/index.js";
import { useTheme, vars } from "../theme/index.js";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
}

const users: readonly User[] = [
  { id: 1, name: "Ada Lovelace", email: "ada@example.com", role: "Admin", active: true },
  { id: 2, name: "Alan Turing", email: "alan@example.com", role: "Editor", active: true },
  { id: 3, name: "Grace Hopper", email: "grace@example.com", role: "Viewer", active: false },
];

const columns: readonly TableColumn<User>[] = [
  {
    key: "name",
    header: "Name",
    render: (user) => (
      <span style={{ display: "inline-flex", alignItems: "center", gap: vars.space.sm }}>
        <Avatar name={user.name} size={24} />
        {user.name}
      </span>
    ),
  },
  { key: "email", header: "Email" },
  { key: "role", header: "Role" },
  {
    key: "active",
    header: "Status",
    render: (user) =>
      user.active ? <Badge tone="success">Active</Badge> : <Badge>Inactive</Badge>,
  },
];

function validateSignup(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if ((values["name"] ?? "").trim() === "") {
    errors["name"] = "Enter your name.";
  }
  if (!/^\S+@\S+\.\S+$/.test(values["email"] ?? "")) {
    errors["email"] = "Enter a valid email address.";
  }
  if ((values["plan"] ?? "") === "") {
    errors["plan"] = "Choose a plan.";
  }
  return errors;
}

function Section({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <Card title={title} style={{ marginBottom: vars.space.xl }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: vars.space.md }}>
        {children}
      </div>
    </Card>
  );
}

function ShowcaseContent(): ReactNode {
  const { mode, toggleMode } = useTheme();
  const toast = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [notify, setNotify] = useState(true);

  return (
    <AppShell
      title="Rapido components"
      actions={
        <>
          <Switch
            label="Dark mode"
            checked={mode === "dark"}
            onChange={toggleMode}
          />
          <Avatar name="Ada Lovelace" />
        </>
      }
      nav={
        <SideNav
          items={[
            { label: "Components", href: "#components", active: true },
            { label: "Data", href: "#data" },
            { label: "Overlays", href: "#overlays" },
            { label: "Form", href: "#form" },
          ]}
        />
      }
    >
      <div id="components">
        <Section title="Buttons">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
          <Button disabled>Disabled</Button>
        </Section>
        <Section title="Controls">
          <div style={{ width: "14rem" }}>
            <Input aria-label="Search" placeholder="Search" />
          </div>
          <div style={{ width: "14rem" }}>
            <Select aria-label="Role" options={["Admin", "Editor", "Viewer"]} />
          </div>
          <Checkbox label="Remember me" defaultChecked />
          <Switch
            label="Notifications"
            checked={notify}
            onChange={(event) => {
              setNotify(event.currentTarget.checked);
            }}
          />
          <div style={{ width: "100%" }}>
            <Textarea aria-label="Notes" placeholder="Notes" />
          </div>
        </Section>
        <Section title="Badges and avatars">
          <Badge>Neutral</Badge>
          <Badge tone="primary">Primary</Badge>
          <Badge tone="success">Success</Badge>
          <Badge tone="warning">Warning</Badge>
          <Badge tone="danger">Danger</Badge>
          <Avatar name="Grace Hopper" />
          <Avatar name="Alan Turing" size={40} />
        </Section>
      </div>
      <div id="data" style={{ marginBottom: vars.space.xl }}>
        <Table caption="Users" columns={columns} rows={users} rowKey={(user) => user.id} />
      </div>
      <div id="overlays">
        <Section title="Overlays">
          <Button
            onClick={() => {
              setModalOpen(true);
            }}
          >
            Open modal
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              toast.show({ title: "Saved", description: "The change is saved.", tone: "success" });
            }}
          >
            Show toast
          </Button>
          <Tooltip content="A short help text">
            <Button variant="ghost">Hover me</Button>
          </Tooltip>
        </Section>
        <Modal
          open={modalOpen}
          title="Delete project"
          onClose={() => {
            setModalOpen(false);
          }}
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setModalOpen(false);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setModalOpen(false);
                }}
              >
                Delete
              </Button>
            </>
          }
        >
          This action removes the project and its data.
        </Modal>
      </div>
      <div id="form">
        <Card title="Sign up">
          <Form
            validate={validateSignup}
            onSubmit={(values) => {
              toast.show({ title: "Welcome", description: values["name"] ?? "" });
            }}
          >
            <FormField label="Name" name="name" required>
              <Input />
            </FormField>
            <FormField label="Email" name="email" hint="We do not share your email." required>
              <Input type="email" />
            </FormField>
            <FormField label="Plan" name="plan" required>
              <Select placeholder="Choose a plan" defaultValue="" options={["Free", "Pro"]} />
            </FormField>
            <FormField label="About you" name="about">
              <Textarea />
            </FormField>
            <div>
              <Button type="submit">Create account</Button>
            </div>
          </Form>
        </Card>
      </div>
    </AppShell>
  );
}

/** The page that shows each component. Render it inside a `ThemeProvider`. */
export function Showcase(): ReactNode {
  return (
    <ToastProvider>
      <ShowcaseContent />
    </ToastProvider>
  );
}
