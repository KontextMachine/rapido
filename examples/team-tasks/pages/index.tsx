import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Link,
  Skeleton,
  toast,
  useMutation,
  useQuery,
  useScenario,
} from "@kontextmachine/rapido";
import { Project, Task } from "../models.js";

/** The home page: the list of projects. */
export default function ProjectsPage() {
  const { scenario } = useScenario();
  const projects = useQuery(Project, { orderBy: { field: "name" } });
  const openTasks = useQuery(Task, { where: { done: false } });
  const { create, isPending } = useMutation(Project);

  const openCount = (projectId: string) =>
    openTasks.data?.items.filter((task) => task.projectId === projectId).length ?? 0;

  const addProject = async () => {
    const project = await create({ name: "New project", description: "A project with no tasks." });
    if (project !== undefined) toast.success(`Rapido added "${project.name}".`);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Projects</h1>
          <p className="text-sm text-muted-foreground">Scenario: {scenario.name}</p>
        </div>
        <Button disabled={isPending} onClick={() => void addProject()}>
          New project
        </Button>
      </div>

      {projects.isLoading && <Skeleton className="h-24 w-full" />}
      {projects.data?.total === 0 && (
        <p className="text-muted-foreground">The team has no projects. Add the first project.</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {projects.data?.items.map((project) => (
          <Link key={project.id} to={`/projects/${project.id}`}>
            <Card className="h-full transition-colors hover:bg-accent">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  {project.name}
                  <Badge variant="secondary">{openCount(project.id)} open</Badge>
                </CardTitle>
                <CardDescription>{project.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
