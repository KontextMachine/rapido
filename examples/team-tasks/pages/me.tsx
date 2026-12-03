import { Badge, Card, CardContent, CardHeader, CardTitle, Link, useCurrentUser, useQuery } from "@kontextmachine/rapido";
import { Task, type UserRecord } from "../models.js";

/** The tasks of the user that is logged in. */
export default function MyTasksPage() {
  const me = useCurrentUser<UserRecord>();
  const userId = me?.persona.userId ?? "";
  const tasks = useQuery(Task, {
    where: { assigneeId: userId, done: false },
    orderBy: { field: "dueDate" },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>My open tasks</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {me?.user && (
          <p className="text-sm text-muted-foreground">
            {me.user.name} ({me.user.email}) <Badge variant="outline">{me.user.role}</Badge>
          </p>
        )}
        {tasks.isLoading && <p>Loading...</p>}
        {tasks.data?.total === 0 && <p>You have no open tasks.</p>}
        {tasks.data?.items.map((task) => (
          <Link key={task.id} to={`/projects/${task.projectId}`} className="hover:underline">
            {task.title}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
