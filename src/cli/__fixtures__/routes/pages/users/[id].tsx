import { useParams } from "rapido";

export default function UserPage() {
  const { id } = useParams<"id">();
  return <h1>Rapido routes fixture: user {id}</h1>;
}
