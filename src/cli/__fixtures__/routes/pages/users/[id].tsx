import { useParams } from "@kontextmachine/rapido";

export default function UserPage() {
  const { id } = useParams<"id">();
  return <h1>Rapido routes fixture: user {id}</h1>;
}
