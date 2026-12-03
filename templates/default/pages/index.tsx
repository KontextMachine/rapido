import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  useMutation,
  useQuery,
  useScenario,
} from "@kontextmachine/rapido";
import { Task } from "../models.js";

export default function HomePage() {
  const { scenario } = useScenario();
  const tasks = useQuery(Task, { orderBy: { field: "title" } });
  const { create, update } = useMutation(Task);

  return (
    <main className="mx-auto max-w-xl p-6">
      <Card>
        <CardHeader>
          <CardTitle>Tasks</CardTitle>
          <CardDescription>Scenario: {scenario.name}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {tasks.isLoading && <p>Loading...</p>}
          {tasks.data?.items.length === 0 && <p>You have no tasks.</p>}
          {tasks.data?.items.map((task) => (
            <div key={task.id} className="flex items-center justify-between gap-2">
              <span className={task.done ? "line-through" : ""}>{task.title}</span>
              {task.done ? (
                <Badge>Done</Badge>
              ) : (
                <Button size="sm" variant="outline" onClick={() => void update(task.id, { done: true })}>
                  Mark as done
                </Button>
              )}
            </div>
          ))}
          <Button onClick={() => void create({ title: "A new task", done: false })}>
            Add a task
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
