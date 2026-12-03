import { useScenario } from "@kontextmachine/rapido";

export default function HomePage() {
  const { scenario } = useScenario();
  return <h1>Rapido scenarios fixture: {scenario.name}</h1>;
}
