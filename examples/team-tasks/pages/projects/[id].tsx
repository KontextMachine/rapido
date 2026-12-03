import { useState, type SyntheticEvent } from "react";
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
  useCurrentUser,
  useMutation,
  useParams,
  useQuery,
  useRecord,
} from "@kontextmachine/rapido";
import { Project, Task, User, type UserRecord } from "../../models.js";

const priorityVariant = { high: "destructive", medium: "default", low: "secondary" } as const;

/** A dialog that adds a task to the project. */
function NewTaskDialog({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const users = useQuery(User, { orderBy: { field: "name" } });
  const { create, isPending, error } = useMutation(Task);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const task = await create({
      title,
      priority: "medium",
      dueDate: new Date(),
      projectId,
      assigneeId,
    });
    if (task === undefined) return;
    toast.success(`Rapido added "${task.title}".`);
    setTitle("");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>New task</Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>New task</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              required
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Assignee</Label>
            <Select value={assigneeId} onValueChange={setAssigneeId} required>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose a user" />
              </SelectTrigger>
              <SelectContent>
                {users.data?.items.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error && <p className="text-sm text-destructive">{error.message}</p>}
          <DialogFooter>
            <Button type="submit" disabled={isPending || title === "" || assigneeId === ""}>
              Add
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The page of one project: `/projects/:id`. */
export default function ProjectPage() {
  const { id } = useParams<"id">();
  const me = useCurrentUser<UserRecord>();
  const project = useRecord(Project, id);
  const tasks = useQuery(Task, { where: { projectId: id }, orderBy: { field: "dueDate" } });
  const users = useQuery(User);
  const { update, delete: remove } = useMutation(Task);

  // Only an admin can delete a task. The role comes from the user record of the persona.
  const isAdmin = me?.user?.role === "admin";
  const userName = (userId: string) =>
    users.data?.items.find((user) => user.id === userId)?.name ?? "Unknown";

  if (project.isLoading) return <p>Loading...</p>;
  if (project.data === null || project.data === undefined) {
    return <p>No project has the id &quot;{id}&quot;.</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{project.data.name}</h1>
          <p className="text-muted-foreground">{project.data.description}</p>
        </div>
        <NewTaskDialog projectId={project.data.id} />
      </div>

      {tasks.data?.total === 0 && <p className="text-muted-foreground">This project has no tasks.</p>}
      {tasks.data !== undefined && tasks.data.total > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8" />
              <TableHead>Task</TableHead>
              <TableHead>Assignee</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Due</TableHead>
              {isAdmin && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {tasks.data.items.map((task) => (
              <TableRow key={task.id}>
                <TableCell>
                  <Checkbox
                    checked={task.done}
                    aria-label="Done"
                    onCheckedChange={(checked) => void update(task.id, { done: checked === true })}
                  />
                </TableCell>
                <TableCell className={task.done ? "text-muted-foreground line-through" : ""}>
                  {task.title}
                </TableCell>
                <TableCell>{userName(task.assigneeId)}</TableCell>
                <TableCell>
                  <Badge variant={priorityVariant[task.priority]}>{task.priority}</Badge>
                </TableCell>
                <TableCell>{task.dueDate.toLocaleDateString()}</TableCell>
                {isAdmin && (
                  <TableCell>
                    <Button variant="ghost" size="sm" onClick={() => void remove(task.id)}>
                      Delete
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
