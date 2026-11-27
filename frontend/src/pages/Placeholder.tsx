import { Card, Eyebrow, Heading } from "@/components/ui";

export default function Placeholder({ title }: { title: string }) {
  return (
    <>
      <Eyebrow>Coming next</Eyebrow>
      <Heading>{title}</Heading>
      <Card className="mt-8 text-bone/50">This screen is built in the next step.</Card>
    </>
  );
}
