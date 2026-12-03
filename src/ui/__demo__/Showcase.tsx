/**
 * The sample page that shows each Rapido component. Render it inside a
 * `ThemeProvider`, and load `@kontextmachine/rapido/styles.css` for the styles.
 */

import type { ReactNode } from "react";

import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Form,
  FormControl,
  FormDescription,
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
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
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
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
  useForm,
} from "../components/index.js";
import { useTheme } from "../theme/index.js";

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

const pages = ["Components", "Data", "Overlays", "Form"] as const;

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("");
}

function Section({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <Card id={title.toLowerCase()}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">{children}</CardContent>
    </Card>
  );
}

interface SignupValues {
  name: string;
  email: string;
  plan: string;
}

function SignupForm(): ReactNode {
  const form = useForm<SignupValues>({ defaultValues: { name: "", email: "", plan: "" } });
  const onSubmit = form.handleSubmit((values) => {
    toast(`Welcome, ${values.name}.`);
  });

  return (
    <Form {...form}>
      <form
        aria-label="Sign up"
        className="grid w-full max-w-sm gap-4"
        noValidate
        onSubmit={(event) => void onSubmit(event)}
      >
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
        <FormField
          control={form.control}
          name="email"
          rules={{
            pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address." },
            required: "Enter a valid email address.",
          }}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" {...field} />
              </FormControl>
              <FormDescription>We send no email. This is a prototype.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="plan"
          rules={{ required: "Choose a plan." }}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Plan</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose a plan" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="free">Free</SelectItem>
                  <SelectItem value="team">Team</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Create account</Button>
      </form>
    </Form>
  );
}

/** The page that shows each Rapido component in an app shell with a sidebar. */
export function Showcase(): ReactNode {
  const { mode, toggleMode } = useTheme();

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="px-4 py-3 font-semibold">Rapido</SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Sections</SidebarGroupLabel>
            <SidebarGroupContent>
              <nav aria-label="Main">
                <SidebarMenu>
                  {pages.map((page) => (
                    <SidebarMenuItem key={page}>
                      <SidebarMenuButton asChild isActive={page === "Components"}>
                        <a href={`#${page.toLowerCase()}`}>{page}</a>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </nav>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
          <h1 className="text-lg font-semibold">Rapido components</h1>
          <div className="ml-auto flex items-center gap-2">
            <Label htmlFor="showcase-dark-mode">Dark mode</Label>
            <Switch
              id="showcase-dark-mode"
              checked={mode === "dark"}
              onCheckedChange={toggleMode}
            />
          </div>
        </header>
        <main className="grid gap-6 p-6">
          <Section title="Components">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
            <Button size="sm">Small</Button>
            <Button disabled>Disabled</Button>
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Warning</Badge>
            <Badge variant="outline">Outline</Badge>
            <div className="grid w-56 gap-2">
              <Label htmlFor="showcase-search">Search</Label>
              <Input id="showcase-search" placeholder="Search" />
            </div>
            <div className="grid w-56 gap-2">
              <Label htmlFor="showcase-role">Role</Label>
              <Select defaultValue="editor">
                <SelectTrigger id="showcase-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="editor">Editor</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="showcase-remember" defaultChecked />
              <Label htmlFor="showcase-remember">Remember me</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="showcase-notify" defaultChecked />
              <Label htmlFor="showcase-notify">Notifications</Label>
            </div>
            <div className="grid w-full gap-2">
              <Label htmlFor="showcase-notes">Notes</Label>
              <Textarea id="showcase-notes" placeholder="Write a note" />
            </div>
          </Section>

          <Section title="Data">
            <Table>
              <TableCaption>Users</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <Avatar size="sm">
                          <AvatarFallback>{initials(user.name)}</AvatarFallback>
                        </Avatar>
                        {user.name}
                      </span>
                    </TableCell>
                    <TableCell>{user.email}</TableCell>
                    <TableCell>{user.role}</TableCell>
                    <TableCell>
                      {user.active ? (
                        <Badge>Active</Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex w-full items-center gap-3" aria-label="Loading" role="status">
              <Skeleton className="size-10 rounded-full" />
              <Skeleton className="h-4 w-48" />
            </div>
          </Section>

          <Section title="Overlays">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="outline">Hover me</Button>
              </TooltipTrigger>
              <TooltipContent>A short help text</TooltipContent>
            </Tooltip>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Open dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete project</DialogTitle>
                  <DialogDescription>You cannot undo this action.</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancel</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant="destructive">Delete</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline">Open sheet</Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>Filters</SheetTitle>
                  <SheetDescription>A sheet slides in from the side.</SheetDescription>
                </SheetHeader>
              </SheetContent>
            </Sheet>
            <Button
              variant="outline"
              onClick={() => {
                toast("Saved", { description: "The project is saved." });
              }}
            >
              Show toast
            </Button>
          </Section>

          <Card id="form">
            <CardHeader>
              <CardTitle>Form</CardTitle>
              <CardDescription>A form with validation from react-hook-form.</CardDescription>
            </CardHeader>
            <CardContent>
              <SignupForm />
            </CardContent>
          </Card>
        </main>
      </SidebarInset>
      <Toaster />
    </SidebarProvider>
  );
}
