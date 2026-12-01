import { useScenario } from "rapido";

export default function HomePage() {
  const { scenario } = useScenario();
  return <h1>Rapido scenarios fixture: {scenario.name}</h1>;
}
