import { Button, useNavigate } from "@kontextmachine/rapido";

export default function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">No page of Team Tasks has this URL.</p>
      <Button
        onClick={() => {
          navigate("/");
        }}
      >
        Go to the projects
      </Button>
    </div>
  );
}
