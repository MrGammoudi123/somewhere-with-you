import { notFound } from "next/navigation";
import Preview from "./preview";

export default function Page() {
  if (process.env.SWY_REVIEW_BUILD !== "true") notFound();
  return <Preview />;
}
